import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  NotEquals,
} from 'class-validator';
import { Currency } from 'src/common/currency.enums';

export class ConvertDto {
  @ApiProperty({ enum: Currency, example: Currency.NGN, description: 'Currency to sell' })
  @IsEnum(Currency)
  from: Currency;

  @ApiProperty({ enum: Currency, example: Currency.USD, description: 'Currency to buy' })
  @IsEnum(Currency)
  to: Currency;

  @ApiProperty({ example: 1000, description: 'Amount of the source currency to convert' })
  @IsNumber({ maxDecimalPlaces: 8 })
  @Min(0.00000001)
  amount: number;

  @ApiPropertyOptional({
    example: 'TXN-REF-001',
    description: 'Optional idempotency key to prevent duplicate conversions',
  })
  @IsString()
  @IsOptional()
  reference?: string;
}
