import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Currency, SUPPORTED_CURRENCIES } from 'src/common/currency.enums';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import axios from 'axios';

interface ExchangeRateApiResponse {
  result: string;
  base_code: string;
  conversion_rates: Record<string, number>;
  time_last_update_unix: number;
}

export interface RatesResult {
  base: string;
  rates: Record<string, number>;
  cachedAt: string;
  source: 'live' | 'cache' | 'fallback';
}

@Injectable()
export class RatesService {
  private readonly logger = new Logger(RatesService.name);
  private readonly CACHE_KEY_PREFIX = 'fx:rates:';
  private readonly FALLBACK_KEY = 'fx:fallback';
  private readonly RATES_TTL = 5 * 60 * 1000;        // 5 minutes in ms
  private readonly FALLBACK_TTL = 24 * 60 * 60 * 1000; // 24 hours in ms

  constructor(
    private config: ConfigService,
    @Inject(CACHE_MANAGER) private cache: Cache,
  ) { }

  async getRates(base: Currency = Currency.NGN): Promise<RatesResult> {
    const cacheKey = `${this.CACHE_KEY_PREFIX}${base}`;

    // 1. Try cache first
    const cached = await this.cache.get<RatesResult>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit for ${base} rates`);
      return { ...cached, source: 'cache' };
    }

    // 2. Fetch from API
    try {
      const result = await this.fetchFromApi(base);
      await this.cache.set(cacheKey, result, this.RATES_TTL);
      // Also store as fallback (longer TTL backed by in-memory)
      await this.cache.set(`${this.FALLBACK_KEY}:${base}`, result, this.FALLBACK_TTL);
      return result;
    } catch (err) {
      this.logger.error(`FX API fetch failed for ${base}`, err);
      // 3. Fallback to last known good rates
      const fallback = await this.cache.get<RatesResult>(
        `${this.FALLBACK_KEY}:${base}`,
      );
      if (fallback) {
        this.logger.warn(`Using fallback rates for ${base}`);
        return { ...fallback, source: 'fallback' };
      }
      throw new ServiceUnavailableException(
        'FX rate service is temporarily unavailable. Please try again shortly.',
      );
    }
  }

  async getRate(from: Currency, to: Currency): Promise<number> {
    if (from === to) return 1;

    const { rates } = await this.getRates(from);
    const rate = rates[to];
    if (!rate) {
      throw new ServiceUnavailableException(
        `Exchange rate for ${from} → ${to} is not available`,
      );
    }
    return rate;
  }

  async getAllRates(): Promise<{ pairs: Record<string, Record<string, number>>; cachedAt: string; source: string; }> {
    const results = await Promise.allSettled(
      SUPPORTED_CURRENCIES.map((c) => this.getRates(c as Currency)),
    );

    const pairs: Record<string, Record<string, number>> = {};
    let cachedAt = new Date().toISOString();
    let source = 'live';

    for (let i = 0; i < SUPPORTED_CURRENCIES.length; i++) {
      const result = results[i];
      if (result.status === 'fulfilled') {
        pairs[SUPPORTED_CURRENCIES[i]] = result.value.rates;
        cachedAt = result.value.cachedAt;
        source = result.value.source;
      }
    }

    return { pairs, cachedAt, source };
  }


  // Helper function
  private async fetchFromApi(base: Currency): Promise<RatesResult> {
    const apiKey = this.config.get<string>('rates.apiKey');
    const baseUrl = this.config.get<string>('rates.baseUrl');
    const url = `${baseUrl}/${apiKey}/latest/${base}`;

    const response = await axios.get<ExchangeRateApiResponse>(url, {
      timeout: 8000,
    });

    if (response.data.result !== 'success') {
      throw new Error(`FX API returned non-success result: ${response.data.result}`);
    }

    // Filter to only supported currencies
    const filteredRates: Record<string, number> = {};
    for (const currency of SUPPORTED_CURRENCIES) {
      if (response.data.conversion_rates[currency] !== undefined) {
        filteredRates[currency] = response.data.conversion_rates[currency];
      }
    }

    return {
      base,
      rates: filteredRates,
      cachedAt: new Date().toISOString(),
      source: 'live',
    };
  }
}
