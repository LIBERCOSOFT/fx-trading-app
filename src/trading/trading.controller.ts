import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  UseGuards,
  Version,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { TradingService } from './trading.service';
import { ConvertDto } from './dto/convert.dto';
import { TradeDto } from './dto/trade.dto';
import { JwtAuthGuard } from 'src/common/guards/jwt.guard';
import { Currency } from 'src/common/currency.enums';
import { CurrentUser } from 'src/common/decorators/currentUser.decorator';
import { User } from 'src/auth/entities/user.entity';


@ApiTags('Trading')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('trading')
export class TradingController {
  constructor(private readonly tradingService: TradingService) { }

  @Get('preview')
  @Version('1')
  @ApiOperation({
    summary: 'Preview conversion rate without executing a trade',
    description: 'Returns the estimated amount received for a given conversion. Rate is indicative.',
  })
  @ApiQuery({ name: 'from', enum: Currency, required: true })
  @ApiQuery({ name: 'to', enum: Currency, required: true })
  @ApiQuery({ name: 'amount', type: Number, required: true })
  previewRate(
    @Query('from') from: Currency,
    @Query('to') to: Currency,
    @Query('amount') amount: number,
  ) {
    return this.tradingService.previewRate(from, to, Number(amount));
  }

  @Post('convert')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Convert between any two supported currencies',
    description:
      'Atomically debits source currency and credits target currency using live FX rates. Supports idempotency via optional reference field.',
  })
  @ApiResponse({ status: 200, description: 'Conversion successful' })
  @ApiResponse({ status: 400, description: 'Insufficient balance or invalid currencies' })
  @ApiResponse({ status: 409, description: 'Duplicate transaction reference' })
  @ApiResponse({ status: 503, description: 'FX rate service unavailable' })
  convert(@CurrentUser() user: User, @Body() dto: ConvertDto) {
    return this.tradingService.convert(user, dto);
  }

  @Post('trade')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Trade currencies (NGN ↔ USD/EUR/GBP etc.)',
    description:
      'Same atomic exchange logic as /convert but recorded as a TRADE transaction type. Ideal for NGN ↔ foreign currency pairs.',
  })
  @ApiResponse({ status: 200, description: 'Trade successful' })
  @ApiResponse({ status: 400, description: 'Insufficient balance or invalid currencies' })
  @ApiResponse({ status: 409, description: 'Duplicate transaction reference' })
  @ApiResponse({ status: 503, description: 'FX rate service unavailable' })
  trade(@CurrentUser() user: User, @Body() dto: TradeDto) {
    return this.tradingService.trade(user, dto);
  }
}
