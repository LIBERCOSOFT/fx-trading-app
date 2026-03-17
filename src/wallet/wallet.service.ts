import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { Wallet } from './entities/wallet.entity';
import { DataSource, Repository } from 'typeorm';
import { Currency, SUPPORTED_CURRENCIES } from 'src/common/currency.enums';
import { InjectRepository } from '@nestjs/typeorm';
import { FundWalletDto } from './dto/fund-wallet.dto';
import { User } from 'src/auth/entities/user.entity';
import { Transaction, TransactionStatus, TransactionType } from 'src/transactions/entities/transaction.entity';

@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);

  constructor(
    @InjectRepository(Wallet)
    private balanceRepo: Repository<Wallet>,
    @InjectRepository(Transaction)
    private txRepo: Repository<Transaction>,
    private dataSource: DataSource,
  ) { }

  async initializeWallet(userId: string): Promise<void> {
    const existing = await this.balanceRepo.findOne({
      where: { userId, currency: Currency.NGN },
    });
    if (existing) return;

    const row = this.balanceRepo.create({
      userId,
      currency: Currency.NGN,
      balance: '0.00000000',
    });
    await this.balanceRepo.save(row);
    this.logger.log(`Wallet initialised for user ${userId}`);
  }

  async getBalances(userId: string) {
    const balances = await this.balanceRepo.find({ where: { userId } });

    // Return a map of currency → balance including zero-balance currencies
    const map: Record<string, string> = {};
    for (const c of SUPPORTED_CURRENCIES) map[c] = '0';
    for (const b of balances) map[b.currency] = b.balance;

    return { userId, balances: map };
  }

  async getBalance(userId: string, currency: Currency): Promise<number> {
    const row = await this.balanceRepo.findOne({ where: { userId, currency } });
    return row ? parseFloat(row.balance) : 0;
  }

  async fundWallet(user: User, dto: FundWalletDto) {
    const currency = dto.currency ?? Currency.NGN;

    // Idempotency: if a reference is provided, ensure it hasn't been used
    if (dto.reference) {
      const existing = await this.txRepo.findOne({
        where: { reference: dto.reference, userId: user.id },
      });
      if (existing) {
        throw new ConflictException(
          `Transaction with reference '${dto.reference}' already processed`,
        );
      }
    }

    return await this.dataSource.transaction(async (manager) => {
      // Lock the balance row for this user+currency (pessimistic write lock)
      let balance = await manager
        .getRepository(Wallet)
        .createQueryBuilder('wb')
        .setLock('pessimistic_write')
        .where('wb.userId = :userId AND wb.currency = :currency', {
          userId: user.id,
          currency,
        })
        .getOne();

      const previousBalance = balance ? parseFloat(balance.balance) : 0;
      const newBalance = previousBalance + dto.amount;

      if (balance) {
        balance.balance = newBalance.toFixed(8);
        await manager.getRepository(Wallet).save(balance);
      } else {
        balance = manager.getRepository(Wallet).create({
          userId: user.id,
          currency,
          balance: newBalance.toFixed(8),
        });
        await manager.getRepository(Wallet).save(balance);
      }

      // Record transaction
      const tx = manager.getRepository(Transaction).create({
        userId: user.id,
        type: TransactionType.FUNDING,
        status: TransactionStatus.SUCCESS,
        currency,
        amount: dto.amount.toFixed(8),
        balanceBefore: previousBalance.toFixed(8),
        balanceAfter: newBalance.toFixed(8),
        reference: dto.reference ?? null,
        description: `Wallet funded with ${dto.amount} ${currency}`,
      });
      await manager.getRepository(Transaction).save(tx);

      return {
        message: `Wallet funded successfully`,
        currency,
        amountCredited: dto.amount,
        newBalance,
        transactionId: tx.id,
      };
    });
  }

}
