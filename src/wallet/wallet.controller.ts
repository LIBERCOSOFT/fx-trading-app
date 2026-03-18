import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, HttpCode, HttpStatus, Version } from '@nestjs/common';
import { WalletService } from './wallet.service';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from 'src/common/guards/jwt.guard';
import { FundWalletDto } from './dto/fund-wallet.dto';
import { CurrentUser } from 'src/common/decorators/currentUser.decorator';
import { User } from 'src/auth/entities/user.entity';
import { Currency } from 'src/common/currency.enums';

@ApiTags('Wallet')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('wallet')
export class WalletController {
  constructor(private readonly walletService: WalletService) { }

  @Get()
  @Version('1')
  @ApiOperation({ summary: 'Get all wallet balances for authenticated user' })
  @ApiResponse({ status: 200, description: 'Balances returned for all supported currencies' })
  getBalances(@CurrentUser() user: User) {
    return this.walletService.getBalances(user.id);
  }

  @Get(':currency')
  @Version('1')
  @ApiOperation({ summary: 'Get wallet balance for a specific currency' })
  @ApiResponse({ status: 200, description: 'Balance returned for the specified currency' })
  @ApiResponse({ status: 400, description: 'Invalid currency code' })
  getBalance(@CurrentUser() user: User, @Param('currency') currency: Currency) {
    return this.walletService.getBalance(user.id, currency);
  }

  @Post('fund')
  @Version('1')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Fund wallet in any supported currency (defaults to NGN)' })
  @ApiResponse({ status: 200, description: 'Wallet funded successfully' })
  @ApiResponse({ status: 400, description: 'Invalid amount or currency' })
  @ApiResponse({ status: 409, description: 'Duplicate transaction reference' })
  fundWallet(@CurrentUser() user: User, @Body() dto: FundWalletDto) {
    return this.walletService.fundWallet(user, dto);
  }
}
