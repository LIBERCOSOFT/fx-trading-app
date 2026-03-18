import { Test, TestingModule } from '@nestjs/testing';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { ConfigService } from '@nestjs/config';
import { ServiceUnavailableException } from '@nestjs/common';
import axios from 'axios';
import { RatesService } from './rates.service';
import { Currency } from 'src/common/currency.enums';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

const mockApiResponse = {
  data: {
    result: 'success',
    base_code: 'NGN',
    conversion_rates: {
      NGN: 1,
      USD: 0.00065,
      EUR: 0.0006,
      GBP: 0.00051,
      CAD: 0.00088,
    },
    time_last_update_unix: 1700000000,
  },
};

describe('RatesService', () => {
  let service: RatesService;
  let cacheManager: any;

  beforeEach(async () => {
    cacheManager = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RatesService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, def?: any) => {
              const map: Record<string, any> = {
                'fx.apiKey': 'test-api-key',
                'fx.baseUrl': 'https://v6.exchangerate-api.com/v6',
                'fx.cacheTtl': 300,
              };
              return map[key] ?? def;
            }),
          },
        },
        { provide: CACHE_MANAGER, useValue: cacheManager },
      ],
    }).compile();

    service = module.get<RatesService>(RatesService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('getRates()', () => {
    it('should return live rates on a cache miss and populate cache', async () => {
      cacheManager.get.mockResolvedValue(null);
      mockedAxios.get.mockResolvedValue(mockApiResponse);

      const result = await service.getRates(Currency.NGN);

      expect(result.source).toBe('live');
      expect(result.base).toBe(Currency.NGN);
      expect(result.rates['USD']).toBe(0.00065);
      expect(cacheManager.set).toHaveBeenCalledTimes(2); // main + fallback
    });

    it('should return cached rates on a cache hit', async () => {
      const cached = {
        base: Currency.NGN,
        rates: { USD: 0.00065 },
        cachedAt: new Date().toISOString(),
        source: 'live' as const,
      };
      cacheManager.get.mockResolvedValue(cached);

      const result = await service.getRates(Currency.NGN);

      expect(result.source).toBe('cache');
      expect(mockedAxios.get).not.toHaveBeenCalled();
    });

    it('should use fallback rates when API fails and cache is cold', async () => {
      cacheManager.get
        .mockResolvedValueOnce(null)       // main cache miss
        .mockResolvedValueOnce({           // fallback hit
          base: Currency.NGN,
          rates: { USD: 0.00060 },
          cachedAt: new Date().toISOString(),
          source: 'live' as const,
        });
      mockedAxios.get.mockRejectedValue(new Error('Network error'));

      const result = await service.getRates(Currency.NGN);

      expect(result.source).toBe('fallback');
      expect(result.rates['USD']).toBe(0.0006);
    });

    it('should throw ServiceUnavailableException when API fails and no fallback exists', async () => {
      cacheManager.get.mockResolvedValue(null); // both cache miss and fallback miss
      mockedAxios.get.mockRejectedValue(new Error('Network error'));

      await expect(service.getRates(Currency.NGN)).rejects.toThrow(
        ServiceUnavailableException,
      );
    });
  });


  describe('getRate()', () => {
    it('should return 1 for same-currency pair', async () => {
      expect(await service.getRate(Currency.NGN, Currency.NGN)).toBe(1);
    });

    it('should return correct rate for NGN → USD', async () => {
      cacheManager.get.mockResolvedValue(null);
      mockedAxios.get.mockResolvedValue(mockApiResponse);

      const rate = await service.getRate(Currency.NGN, Currency.USD);
      expect(rate).toBe(0.00065);
    });

    it('should throw ServiceUnavailableException for unsupported pair', async () => {
      const responseWithoutGBP = {
        data: {
          ...mockApiResponse.data,
          conversion_rates: { NGN: 1, USD: 0.00065 }, // GBP missing
        },
      };
      cacheManager.get.mockResolvedValue(null);
      mockedAxios.get.mockResolvedValue(responseWithoutGBP);

      await expect(
        service.getRate(Currency.NGN, Currency.GBP),
      ).rejects.toThrow(ServiceUnavailableException);
    });
  });
});
