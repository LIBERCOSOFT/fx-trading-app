import { Injectable, NotFoundException } from '@nestjs/common';
import { Transaction } from './entities/transaction.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TransactionQueryDto } from './dto/transactionQuery.dto';

@Injectable()
export class TransactionsService {

  constructor(
    @InjectRepository(Transaction)
    private txRepo: Repository<Transaction>,
  ) { }

  async getTransaction(userId: string, id: string) {
    const tx = await this.txRepo.findOne({ where: { id, userId } });
    if (!tx) throw new NotFoundException('Transaction not found');
    return this.formatTx(tx);
  }

  async getHistory(userId: string, query: TransactionQueryDto) {
    const { type, status, currency, from, to, page = 1, limit = 20 } = query;

    const qb = this.txRepo
      .createQueryBuilder('tx')
      .where('tx.userId = :userId', { userId })
      .orderBy('tx.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (type) qb.andWhere('tx.type = :type', { type });
    if (status) qb.andWhere('tx.status = :status', { status });
    if (currency) qb.andWhere('tx.currency = :currency', { currency });
    if (from) qb.andWhere('tx.createdAt >= :from', { from: new Date(from) });
    if (to) qb.andWhere('tx.createdAt <= :to', { to: new Date(to) });

    const [transactions, total] = await qb.getManyAndCount();

    return {
      data: transactions.map(this.formatTx),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPrevPage: page > 1,
      },
    };
  }

  async getSummary(userId: string) {
    const stats = await this.txRepo
      .createQueryBuilder('tx')
      .select('tx.type', 'type')
      .addSelect('tx.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('tx.userId = :userId', { userId })
      .groupBy('tx.type')
      .addGroupBy('tx.status')
      .getRawMany();

    const total = await this.txRepo.count({ where: { userId } });

    return { total, breakdown: stats };
  }

  // Helper functions

  private formatTx(tx: Transaction) {
    return {
      id: tx.id,
      type: tx.type,
      status: tx.status,
      balanceBefore: parseFloat(tx.balanceBefore),
      balanceAfter: parseFloat(tx.balanceAfter),
      reference: tx.reference,
      description: tx.description,
      createdAt: tx.createdAt,
    };
  }
}
