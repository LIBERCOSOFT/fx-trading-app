import { BadRequestException, ConflictException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { User } from 'src/auth/entities/user.entity';
import { RatesService } from 'src/rates/rates.service';
import { Transaction, TransactionStatus, TransactionType } from 'src/transactions/entities/transaction.entity';
import { Wallet } from 'src/wallet/entities/wallet.entity';
import { DataSource, Repository } from 'typeorm';
import { ConvertDto } from './dto/convert.dto';
import { TradeDto } from './dto/trade.dto';

@Injectable()
export class TradingService {
  private readonly logger = new Logger(TradingService.name);

  constructor(
    @InjectRepository(Transaction)
    private txRepo: Repository<Transaction>,
    @InjectRepository(Wallet)
    private balanceRepo: Repository<Wallet>,
    private fxRatesService: RatesService,
    private dataSource: DataSource,
  ) { }

  async previewRate(from: string, to: string, amount: number) {
    const fromCurrency = from as import('src/common/currency.enums').Currency;
    const toCurrency = to as import('src/common/currency.enums').Currency;
    const rate = await this.fxRatesService.getRate(fromCurrency, toCurrency);
    const toAmount = parseFloat((amount * rate).toFixed(8));

    return {
      from,
      to,
      amount,
      rate,
      estimatedReceived: toAmount,
      timestamp: new Date().toISOString(),
      note: 'Rate is indicative and may differ slightly at execution time',
    };
  }

  async convert(user: User, dto: ConvertDto) {
    if (dto.from === dto.to) {
      throw new BadRequestException('Source and target currencies must differ');
    }
    return this.executeExchange(user, dto, TransactionType.CONVERSION);
  }

  async trade(user: User, dto: TradeDto) {
    if (dto.from === dto.to) {
      throw new BadRequestException('Source and target currencies must differ');
    }
    return this.executeExchange(user, dto, TransactionType.TRADE);
  }

  // Helper methods
  private async executeExchange(
    user: User,
    dto: ConvertDto | TradeDto,
    type: TransactionType,
  ) {
    // 1. Idempotency check outside transaction (fast path)
    if (dto.reference) {
      const dupe = await this.txRepo.findOne({
        where: { reference: dto.reference, userId: user.id },
      });
      if (dupe) {
        throw new ConflictException(
          `Transaction with reference '${dto.reference}' already processed`,
        );
      }
    }

    // 2. Fetch live FX rate BEFORE opening DB transaction to keep tx short
    const rate = await this.fxRatesService.getRate(dto.from, dto.to);
    const toAmount = parseFloat((dto.amount * rate).toFixed(8));

    // 3. Open atomic DB transaction with pessimistic locking
    return await this.dataSource.transaction(async (manager) => {
      // ── Lock and debit source balance
      const fromBalance = await manager
        .getRepository(Wallet)
        .createQueryBuilder('wb')
        .setLock('pessimistic_write')
        .where('wb.userId = :userId AND wb.currency = :currency', {
          userId: user.id,
          currency: dto.from,
        })
        .getOne();

      const fromCurrent = fromBalance ? parseFloat(fromBalance.balance) : 0;

      if (fromCurrent < dto.amount) {
        throw new BadRequestException(
          `Insufficient ${dto.from} balance. Available: ${fromCurrent.toFixed(8)}, Required: ${dto.amount}`,
        );
      }

      const fromAfter = fromCurrent - dto.amount;

      if (fromBalance) {
        fromBalance.balance = fromAfter.toFixed(8);
        await manager.getRepository(Wallet).save(fromBalance);
      }

      // ── Lock and credit target balance ────────────────────────────────
      let toBalance = await manager
        .getRepository(Wallet)
        .createQueryBuilder('wb')
        .setLock('pessimistic_write')
        .where('wb.userId = :userId AND wb.currency = :currency', {
          userId: user.id,
          currency: dto.to,
        })
        .getOne();

      const toCurrent = toBalance ? parseFloat(toBalance.balance) : 0;
      const toAfter = toCurrent + toAmount;

      if (toBalance) {
        toBalance.balance = toAfter.toFixed(8);
        await manager.getRepository(Wallet).save(toBalance);
      } else {
        toBalance = manager.getRepository(Wallet).create({
          userId: user.id,
          currency: dto.to,
          balance: toAfter.toFixed(8),
        });
        await manager.getRepository(Wallet).save(toBalance);
      }

      // ── Record transaction ─────────────────────────────────────────────
      const tx = manager.getRepository(Transaction).create({
        userId: user.id,
        type,
        status: TransactionStatus.SUCCESS,
        currency: dto.from,
        amount: dto.amount.toFixed(8),
        toCurrency: dto.to,
        toAmount: toAmount.toFixed(8),
        rate: rate.toFixed(8),
        balanceBefore: fromCurrent.toFixed(8),
        balanceAfter: fromAfter.toFixed(8),
        reference: dto.reference ?? null,
        description: `${type === TransactionType.TRADE ? 'Trade' : 'Convert'}: ${dto.amount} ${dto.from} → ${toAmount} ${dto.to} @ rate ${rate}`,
      });

      await manager.getRepository(Transaction).save(tx);

      return {
        message: `${type === TransactionType.TRADE ? 'Trade' : 'Conversion'} successful`,
        from: {
          currency: dto.from,
          amountSold: dto.amount,
          balanceBefore: fromCurrent,
          balanceAfter: fromAfter,
        },
        to: {
          currency: dto.to,
          amountReceived: toAmount,
          balanceBefore: toCurrent,
          balanceAfter: toAfter,
        },
        rate,
        transactionId: tx.id,
        timestamp: tx.createdAt,
      };
    });
  }
}
