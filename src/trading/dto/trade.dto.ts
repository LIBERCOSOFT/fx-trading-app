import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Currency } from 'src/common/currency.enums';

export class TradeDto {
  @ApiProperty({
    enum: Currency,
    example: Currency.NGN,
    description: 'Source currency (what you are selling)',
  })
  @IsEnum(Currency)
  from: Currency;

  @ApiProperty({
    enum: Currency,
    example: Currency.USD,
    description: 'Target currency (what you are buying)',
  })
  @IsEnum(Currency)
  to: Currency;

  @ApiProperty({
    example: 50000,
    description: 'Amount of source currency to trade',
  })
  @IsNumber({ maxDecimalPlaces: 8 })
  @Min(0.00000001)
  amount: number;

  @ApiPropertyOptional({
    example: 'TRADE-REF-001',
    description: 'Optional idempotency key to prevent duplicate trades',
  })
  @IsString()
  @IsOptional()
  reference?: string;
}
