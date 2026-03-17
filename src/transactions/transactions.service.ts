import { Injectable, NotFoundException } from '@nestjs/common';
import { Transaction } from './entities/transaction.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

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
