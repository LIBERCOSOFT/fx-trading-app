import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Currency } from 'src/common/currency.enums';

export class FundWalletDto {
  @ApiProperty({
    example: 50000,
    description: 'Amount to credit. Must be greater than 0.',
  })
  @IsNumber({ maxDecimalPlaces: 8 })
  @Min(0.00000001)
  amount: number;

  @ApiPropertyOptional({
    enum: Currency,
    default: Currency.NGN,
    description: 'Currency to fund in (defaults to NGN)',
  })
  @IsEnum(Currency)
  @IsOptional()
  currency?: Currency;

  @ApiPropertyOptional({
    example: 'PAYSTACK-REF-001',
    description: 'Optional external payment reference for idempotency',
  })
  @IsString()
  @IsOptional()
  reference?: string;
}
