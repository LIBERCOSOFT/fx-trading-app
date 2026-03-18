import { Module } from '@nestjs/common';
import { TradingService } from './trading.service';
import { TradingController } from './trading.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Wallet } from 'src/wallet/entities/wallet.entity';
import { Transaction } from 'src/transactions/entities/transaction.entity';
import { RatesModule } from 'src/rates/rates.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Wallet, Transaction]),
    RatesModule,
  ],
  controllers: [TradingController],
  providers: [TradingService],
  exports: [TradingService],
})
export class TradingModule { }
