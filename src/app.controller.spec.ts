import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return "Welcome to the FX Trading App API! Please refer to the Swagger documentation for available endpoints and usage details."', () => {
      expect(appController.getHello()).toBe('Welcome to the FX Trading App API! Please refer to the Swagger documentation for available endpoints and usage details.');
    });
  });
});
