import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { User } from '../../auth/entities/user.entity';
import { Currency } from 'src/common/currency.enums';

export enum TransactionType {
  FUNDING = 'funding',
  CONVERSION = 'conversion',
  TRADE = 'trade',
  TRANSFER = 'transfer',
}

export enum TransactionStatus {
  PENDING = 'pending',
  SUCCESS = 'success',
  FAILED = 'failed',
  REVERSED = 'reversed',
}

@Entity('transactions')
export class Transaction {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'enum', enum: TransactionType })
  type: TransactionType;

  @Column({ type: 'enum', enum: TransactionStatus, default: TransactionStatus.PENDING })
  status: TransactionStatus;

  // Source side
  @Column({ type: 'enum', enum: Currency })
  currency: Currency;

  @Column({ type: 'decimal', precision: 20, scale: 8 })
  amount: string;

  // For conversions/trades — target side
  @Column({ type: 'enum', enum: Currency, nullable: true })
  toCurrency: Currency | null;

  @Column({ type: 'decimal', precision: 20, scale: 8, nullable: true })
  toAmount: string | null;

  // FX rate snapshot at time of trade
  @Column({ type: 'decimal', precision: 20, scale: 8, nullable: true })
  rate: string | null;

  // Balance snapshots for auditability
  @Column({ type: 'decimal', precision: 20, scale: 8 })
  balanceBefore: string;

  @Column({ type: 'decimal', precision: 20, scale: 8 })
  balanceAfter: string;

  @Column({ nullable: true, type: 'varchar', unique: false })
  reference: string | null;

  @Column({ nullable: true, type: 'text' })
  description: string | null;

  @Column({ nullable: true, type: 'text' })
  failureReason: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
