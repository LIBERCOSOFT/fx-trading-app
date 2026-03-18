import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ConflictException } from '@nestjs/common';
import { WalletService } from './wallet.service';
import { Transaction } from '../transactions/entities/transaction.entity';
import { User, UserRole } from '../auth/entities/user.entity';
import { Currency } from 'src/common/currency.enums';
import { Wallet } from './entities/wallet.entity';

const mockUser = (): User =>
  ({ id: 'user-uuid-1', email: 'test@example.com', isVerified: true, role: UserRole.USER }) as User;

const mockBalance = (currency: Currency, balance: string): Wallet =>
  ({ id: 'bal-uuid-1', userId: 'user-uuid-1', currency, balance, isActive: true }) as Wallet;

const buildManagerMock = (balanceRow: Wallet | null = null) => {
  const qb = {
    setLock: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getOne: jest.fn().mockResolvedValue(balanceRow),
  };
  return {
    getRepository: jest.fn().mockReturnValue({
      createQueryBuilder: jest.fn().mockReturnValue(qb),
      create: jest.fn().mockImplementation((v) => v),
      save: jest.fn().mockImplementation((v) => Promise.resolve({ ...v, id: 'new-uuid' })),
      findOne: jest.fn().mockResolvedValue(null),
    }),
  };
};

describe('WalletService', () => {
  let service: WalletService;
  let balanceRepo: any;
  let txRepo: any;
  let dataSource: any;

  beforeEach(async () => {
    balanceRepo = { find: jest.fn(), findOne: jest.fn() };
    txRepo = { findOne: jest.fn() };
    dataSource = { transaction: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WalletService,
        { provide: getRepositoryToken(Wallet), useValue: balanceRepo },
        { provide: getRepositoryToken(Transaction), useValue: txRepo },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();

    service = module.get<WalletService>(WalletService);
  });

  describe('getBalances()', () => {
    it('should return zero balances when wallet is empty', async () => {
      balanceRepo.find.mockResolvedValue([]);
      const result = await service.getBalances('user-uuid-1');
      expect(result.userId).toBe('user-uuid-1');
      expect(result.balances['NGN']).toBe('0');
      expect(result.balances['USD']).toBe('0');
    });

    it('should return actual balances for funded currencies', async () => {
      balanceRepo.find.mockResolvedValue([
        mockBalance(Currency.NGN, '50000.00000000'),
        mockBalance(Currency.USD, '25.50000000'),
      ]);
      const result = await service.getBalances('user-uuid-1');
      expect(result.balances['NGN']).toBe('50000.00000000');
      expect(result.balances['USD']).toBe('25.50000000');
      expect(result.balances['EUR']).toBe('0');
    });
  });

  describe('getBalance()', () => {
    it('should return 0 for a currency with no row', async () => {
      balanceRepo.findOne.mockResolvedValue(null);
      expect(await service.getBalance('user-uuid-1', Currency.USD)).toBe(0);
    });

    it('should return parsed float from balance row', async () => {
      balanceRepo.findOne.mockResolvedValue(mockBalance(Currency.NGN, '100000.00000000'));
      expect(await service.getBalance('user-uuid-1', Currency.NGN)).toBe(100000);
    });
  });

  describe('fundWallet()', () => {
    it('should credit NGN when no existing balance row', async () => {
      txRepo.findOne.mockResolvedValue(null);
      const manager = buildManagerMock(null);
      dataSource.transaction.mockImplementation((cb: any) => cb(manager));

      const result = await service.fundWallet(mockUser(), { amount: 50000, currency: Currency.NGN, reference: 'REF-123' });

      expect(result.amountCredited).toBe(50000);
      expect(result.newBalance).toBe(50000);
      expect(result.currency).toBe(Currency.NGN);
    });

    it('should add to an existing balance', async () => {
      txRepo.findOne.mockResolvedValue(null);
      const existing = mockBalance(Currency.NGN, '10000.00000000');
      const manager = buildManagerMock(existing);
      dataSource.transaction.mockImplementation((cb: any) => cb(manager));

      const result = await service.fundWallet(mockUser(), { amount: 5000, currency: Currency.NGN, reference: 'REF-456' });
      expect(result.newBalance).toBe(15000);
    });

    it('should throw ConflictException on duplicate reference', async () => {
      txRepo.findOne.mockResolvedValue({ id: 'existing-tx' });
      await expect(
        service.fundWallet(mockUser(), { amount: 1000, reference: 'DUPE-REF' }),
      ).rejects.toThrow(ConflictException);
    });
  });
});
