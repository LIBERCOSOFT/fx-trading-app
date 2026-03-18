import { Controller, Get, Query, Version } from '@nestjs/common';
import { RatesService } from './rates.service';
import { ApiOperation, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { Currency } from 'src/common/currency.enums';

@Controller('rates')
export class RatesController {
  constructor(private readonly ratesService: RatesService) { }

  @Get('allrates')
  @Version('1')
  @ApiOperation({
    summary: 'Get current FX rates for all supported currency pairs',
    description:
      'Returns live rates from ExchangeRate API, cached for 5 minutes. Falls back to last known rates on API failure.',
  })
  @ApiQuery({
    name: 'base',
    required: false,
    enum: Currency,
    description: 'Base currency (defaults to NGN). Returns rates against all other currencies.',
  })
  @ApiResponse({ status: 200, description: 'FX rates returned' })
  @ApiResponse({ status: 503, description: 'FX rate service unavailable' })
  async getRates(@Query('base') base?: Currency) {
    if (base) {
      return this.ratesService.getRates(base);
    }
    return this.ratesService.getAllRates();
  }

  @Get('rate')
  @Version('1')
  @ApiOperation({ summary: 'Get a single exchange rate between two currencies' })
  @ApiQuery({ name: 'from', enum: Currency, required: true })
  @ApiQuery({ name: 'to', enum: Currency, required: true })
  @ApiResponse({ status: 200, description: 'Exchange rate returned' })
  async getSingleRate(
    @Query('from') from: Currency.NGN,
    @Query('to') to: Currency.CAD,
  ) {
    const rate = await this.ratesService.getRate(from, to);
    return {
      from,
      to,
      rate,
      timestamp: new Date().toISOString(),
    };
  }
}
