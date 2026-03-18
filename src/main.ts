import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from '@nestjs/common';

async function bootstrap() {

  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('FX Trading App')
      .setDescription(
        'Backend API for trading currencies including NGN, USD, EUR, GBP and more.',
      )
      .setVersion('1.0')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        'JWT',
      )
      .addTag('Auth', 'User registration and email verification')
      .addTag('Wallet', 'Wallet funding, balances and currency conversion')
      .addTag('Rates', 'Real-time foreign exchange rates')
      .addTag('Trading', 'Currency trading operations and rate previews')
      .addTag('Transactions', 'Transaction history and details')
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    });
    logger.log(
      `📚 Swagger docs: http://localhost:${process.env.PORT ?? 3000}/api/docs`,
    );
  }

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
