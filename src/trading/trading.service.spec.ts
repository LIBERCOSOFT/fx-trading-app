import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { TradingService } from './trading.service';
import { Transaction } from '../transactions/entities/transaction.entity';
import { User, UserRole } from '../auth/entities/user.entity';
import { Currency } from 'src/common/currency.enums';
import { Wallet } from 'src/wallet/entities/wallet.entity';
import { RatesService } from 'src/rates/rates.service';

const mockUser = (): User =>
  ({ id: 'user-uuid-1', email: 'trader@example.com', isVerified: true, role: UserRole.USER }) as User;

const mockBalance = (currency: Currency, balance: string): Wallet =>
  ({ id: 'bal-1', userId: 'user-uuid-1', currency, balance }) as Wallet;

const buildManager = (fromBal: Wallet | null, toBal: Wallet | null = null) => {
  let calls = 0;
  const makeQb = (row: any) => ({
    setLock: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getOne: jest.fn().mockResolvedValue(row),
  });
  return {
    getRepository: jest.fn().mockReturnValue({
      createQueryBuilder: jest.fn().mockImplementation(() =>
        calls++ === 0 ? makeQb(fromBal) : makeQb(toBal),
      ),
      create: jest.fn().mockImplementation((v) => ({ ...v, id: 'tx-uuid-1', createdAt: new Date() })),
      save: jest.fn().mockImplementation((v) => Promise.resolve(v)),
    }),
  };
};

describe('TradingService', () => {
  let service: TradingService;
  let txRepo: any;
  let fxRatesService: any;
  let dataSource: any;

  beforeEach(async () => {
    txRepo = { findOne: jest.fn().mockResolvedValue(null) };
    fxRatesService = { getRate: jest.fn().mockResolvedValue(0.00065) };
    dataSource = { transaction: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TradingService,
        { provide: getRepositoryToken(Transaction), useValue: txRepo },
        { provide: getRepositoryToken(Wallet), useValue: {} },
        { provide: RatesService, useValue: fxRatesService },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();

    service = module.get<TradingService>(TradingService);
  });

  describe('convert()', () => {
    it('should reject same-currency conversions', async () => {
      await expect(
        service.convert(mockUser(), { from: Currency.NGN, to: Currency.NGN, amount: 1000 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should atomically debit NGN and credit USD', async () => {
      const manager = buildManager(mockBalance(Currency.NGN, '100000.00000000'), null);
      dataSource.transaction.mockImplementation((cb: any) => cb(manager));

      const result = await service.convert(mockUser(), { from: Currency.NGN, to: Currency.USD, amount: 1000 });

      expect(result.from.currency).toBe(Currency.NGN);
      expect(result.from.amountSold).toBe(1000);
      expect(result.from.balanceBefore).toBe(100000);
      expect(result.from.balanceAfter).toBe(99000);
      expect(result.to.currency).toBe(Currency.USD);
      expect(result.to.amountReceived).toBeCloseTo(0.65, 5);
      expect(result.rate).toBe(0.00065);
    });

    it('should throw BadRequestException on insufficient balance', async () => {
      const manager = buildManager(mockBalance(Currency.NGN, '500.00000000'));
      dataSource.transaction.mockImplementation((cb: any) => cb(manager));
      await expect(
        service.convert(mockUser(), { from: Currency.NGN, to: Currency.USD, amount: 1000 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException on duplicate reference', async () => {
      txRepo.findOne.mockResolvedValue({ id: 'existing' });
      await expect(
        service.convert(mockUser(), { from: Currency.NGN, to: Currency.USD, amount: 1000, reference: 'DUPE' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw BadRequestException when no balance row exists', async () => {
      const manager = buildManager(null);
      dataSource.transaction.mockImplementation((cb: any) => cb(manager));
      await expect(
        service.convert(mockUser(), { from: Currency.NGN, to: Currency.USD, amount: 100 }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('trade()', () => {
    it('should correctly apply rate for USD → NGN', async () => {
      fxRatesService.getRate.mockResolvedValue(1540);
      const manager = buildManager(mockBalance(Currency.USD, '100.00000000'), null);
      dataSource.transaction.mockImplementation((cb: any) => cb(manager));

      const result = await service.trade(mockUser(), { from: Currency.USD, to: Currency.NGN, amount: 10 });

      expect(result.to.currency).toBe(Currency.NGN);
      expect(result.to.amountReceived).toBe(15400);
      expect(result.rate).toBe(1540);
    });

    it('should reject same-currency trades', async () => {
      await expect(
        service.trade(mockUser(), { from: Currency.USD, to: Currency.USD, amount: 10 }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('previewRate()', () => {
    it('should return estimated amount without touching the database', async () => {
      fxRatesService.getRate.mockResolvedValue(0.00065);
      const result = await service.previewRate('NGN', 'USD', 1000);
      expect(result.rate).toBe(0.00065);
      expect(result.estimatedReceived).toBeCloseTo(0.65, 5);
      expect(dataSource.transaction).not.toHaveBeenCalled();
    });
  });
});
