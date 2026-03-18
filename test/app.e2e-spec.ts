import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { ResponseInterceptor } from '../src/common/interceptors/response.interceptor';
import { LoggingInterceptor } from '../src/common/interceptors/logging.interceptor';

describe('FX Trading App E2E Tests', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    // Enable versioning
    app.enableVersioning({
      type: VersioningType.URI,
      prefix: 'api/v',
    });

    // Apply global filters and interceptors
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalInterceptors(
      new ResponseInterceptor(),
      new LoggingInterceptor(),
    );

    // Apply global validation pipe
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Health Check (GET /api/v1/health)', () => {
    it('should return health status', () => {
      return request(app.getHttpServer())
        .get('/api/v1/health')
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('statusCode', 200);
          expect(res.body).toHaveProperty('message');
          expect(res.body).toHaveProperty('data');
          expect(res.body.data).toHaveProperty('status', 'ok');
          expect(res.body.data).toHaveProperty('timestamp');
          expect(res.body.data).toHaveProperty('uptime');
          expect(res.body.data).toHaveProperty('environment');
        });
    });
  });

  describe('Authentication Module', () => {
    const testUser = {
      email: `test-${Date.now()}@example.com`,
      password: 'TestPassword123',
      firstName: 'Test',
      lastName: 'User',
    };

    let jwt_token: string;
    let otpCode: string;

    describe('POST /api/v1/auth/register', () => {
      it('should successfully register a new user', () => {
        return request(app.getHttpServer())
          .post('/api/v1/auth/register')
          .send(testUser)
          .expect(201)
          .expect((res) => {
            expect(res.body).toHaveProperty('statusCode', 201);
            expect(res.body).toHaveProperty('message');
            expect(res.body).toHaveProperty('data');
            expect(res.body.data).toHaveProperty('email', testUser.email);
          });
      });

      it('should reject duplicate email registration', () => {
        return request(app.getHttpServer())
          .post('/api/v1/auth/register')
          .send(testUser)
          .expect(409);
      });

      it('should reject invalid email format', () => {
        return request(app.getHttpServer())
          .post('/api/v1/auth/register')
          .send({
            ...testUser,
            email: 'invalid-email',
          })
          .expect(400);
      });

      it('should reject weak password', () => {
        return request(app.getHttpServer())
          .post('/api/v1/auth/register')
          .send({
            ...testUser,
            email: `weak-password-${Date.now()}@example.com`,
            password: 'weak',
          })
          .expect(400);
      });
    });

    describe('POST /api/v1/auth/verify', () => {
      it('should reject invalid OTP', () => {
        return request(app.getHttpServer())
          .post('/api/v1/auth/verify')
          .send({
            email: testUser.email,
            otpCode: '000000',
          })
          .expect(400);
      });
    });

    describe('POST /api/v1/auth/login', () => {
      it('should reject login for unverified account', () => {
        return request(app.getHttpServer())
          .post('/api/v1/auth/login')
          .send({
            email: testUser.email,
            password: testUser.password,
          })
          .expect(401);
      });

      it('should reject invalid credentials', () => {
        return request(app.getHttpServer())
          .post('/api/v1/auth/login')
          .send({
            email: testUser.email,
            password: 'WrongPassword123',
          })
          .expect(401);
      });
    });
  });

  describe('API Response Format', () => {
    it('should return standardized response format on success', () => {
      return request(app.getHttpServer())
        .get('/api/v1/health')
        .expect((res) => {
          expect(res.body).toHaveProperty('statusCode');
          expect(res.body).toHaveProperty('message');
          expect(res.body).toHaveProperty('data');
          expect(res.body).toHaveProperty('timestamp');
          expect(res.body).toHaveProperty('path');
        });
    });

    it('should return error with proper format on 404', () => {
      return request(app.getHttpServer())
        .get('/api/v1/nonexistent')
        .expect((res) => {
          expect(res.body).toHaveProperty('statusCode');
          expect(res.body).toHaveProperty('message');
          expect(res.body).toHaveProperty('timestamp');
          expect(res.body).toHaveProperty('path');
          expect(res.body).toHaveProperty('method');
        });
    });
  });

  describe('Input Validation', () => {
    it('should reject requests with extra non-whitelisted fields', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123',
          firstName: 'Test',
          lastName: 'User',
          extraField: 'should be rejected',
        })
        .expect(400);
    });

    it('should transform and validate request body', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123',
          firstName: 'Test',
          lastName: 'User',
        })
        .expect((res) => {
          expect(res.body).toBeDefined();
        });
    });
  });

  describe('Rate Limiting', () => {
    it('should allow requests within rate limit', async () => {
      for (let i = 0; i < 5; i++) {
        await request(app.getHttpServer())
          .get('/api/v1/health')
          .expect(200);
      }
    });
  });

  describe('API Versioning', () => {
    it('should correctly route versioned endpoints', () => {
      return request(app.getHttpServer())
        .get('/api/v1/health')
        .expect(200);
    });

    it('should handle missing version gracefully', () => {
      return request(app.getHttpServer())
        .get('/health')
        .expect(404);
    });
  });

  describe('Error Handling', () => {
    it('should return 400 for bad request', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: 'invalid',
          password: 'weak',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body).toHaveProperty('statusCode', 400);
          expect(res.body).toHaveProperty('message');
        });
    });

    it('should return 404 for not found', () => {
      return request(app.getHttpServer())
        .get('/api/v1/nonexistent-endpoint')
        .expect(404);
    });
  });
});
