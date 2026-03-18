# FX Trading App - Backend API

A professional, enterprise-grade Foreign Exchange (FX) trading application backend built with NestJS, TypeORM, and PostgreSQL.

## 🚀 Features

- **Authentication & Authorization**: JWT-based authentication with email verification via OTP
- **Wallet Management**: Multi-currency wallet support with real-time balance tracking
- **Currency Trading**: Trade between supported currencies (NGN, USD, EUR, GBP, CAD)
- **Real-time Exchange Rates**: Integration with ExchangeRate API for live currency rates
- **Transaction History**: Complete audit trail of all transactions with detailed filtering
- **API Documentation**: Interactive Swagger/OpenAPI documentation
- **Security**: Rate limiting, input validation, and comprehensive error handling
- **Monitoring**: Request/response logging and health check endpoints

## 📋 Tech Stack

- **Runtime**: Node.js
- **Framework**: NestJS 11.x
- **Language**: TypeScript
- **Database**: PostgreSQL with TypeORM
- **Authentication**: JWT + Passport
- **API Documentation**: Swagger/OpenAPI
- **Testing**: Jest
- **Code Quality**: ESLint, Prettier

## 🏗️ Project Architecture

```
src/
├── auth/                 # Authentication module (login, register, OTP verification)
├── wallet/              # Wallet management (balance tracking, currency operations)
├── trading/             # Trading operations (currency conversion, rate previews)
├── rates/               # Exchange rate service and caching
├── transactions/        # Transaction history and audit logging
├── health/              # Health check endpoint for monitoring
├── common/              # Shared utilities
│   ├── filters/         # Global exception filter
│   ├── interceptors/    # Request/response interceptors
│   ├── middleware/      # Rate limiting middleware
│   ├── decorators/      # Custom decorators
│   └── guards/          # JWT authentication guard
├── config/              # Configuration management
└── mail/                # Email service integration
```

## 🔐 Security Features

- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: bcrypt with 12 rounds
- **Rate Limiting**: 100 requests per minute per IP
- **Input Validation**: Class validators with data transformation
- **Exception Handling**: Comprehensive error responses with standardized format
- **HTTPS Support**: SSL database connections in production
- **CORS**: Configurable cross-origin request handling

## 📦 Installation

### Prerequisites
- Node.js v18+ and pnpm
- PostgreSQL 12+

### Setup

1. **Clone and install dependencies**
```bash
   git clone https://github.com/your-username/fx-trading-app.git
   cd fx-trading-app
   pnpm install
```

2. **Configure environment variables**
```bash
   cp .env.example .env
   # Edit .env with your configuration
```

3. **Create a PostgreSQL database**

   Create an empty database locally and add the credentials to your `.env` file:
```env
   DB_HOST=localhost
   DB_PORT=5433
   DB_USERNAME=postgres
   DB_PASSWORD=your_secure_password_here
   DB_NAME=fx_trading_app
   DB_SSL=false
```
   > TypeORM will automatically create all tables on first run via `synchronize: true`.

> ⚠️ **Note:** This project uses TypeORM's `synchronize: true` for local development,
> which auto-creates and updates tables based on entities. 
> **Never use `synchronize: true` in production** — use migrations instead.

4. **Start the application**
```bash
   pnpm run start:dev
```

5. **Access the API**

   Swagger docs available at: `http://localhost:3000/api/docs`

## 🚢 Deployment

### Production Build
```bash
pnpm run build
pnpm run start:prod
```

### Environment Configuration
Ensure the following environment variables are set in production:
- `NODE_ENV=production`
- `DB_SSL=true`
- `JWT_SECRET` (strong 32+ character secret)
- All mail and API credentials

## 📚 API Documentation

Interactive API documentation is available at `/api/docs` in development mode.

### API Versioning
All endpoints use URI versioning: `/api/v1/endpoint`

### Response Format
All responses follow a standard format:
```json
{
  "statusCode": 200,
  "message": "Success",
  "data": {},
  "timestamp": "2026-03-18T12:00:00.000Z",
  "path": "/api/v1/endpoint"
}
```

### Error Format
```json
{
  "statusCode": 400,
  "timestamp": "2026-03-18T12:00:00.000Z",
  "path": "/api/v1/endpoint",
  "method": "POST",
  "message": "Email already exists",
  "error": "Conflict"
}
```

## 🧪 Testing

### Unit Tests
```bash
pnpm run test                # Run all tests
pnpm run test:watch         # Watch mode
pnpm run test:cov           # Coverage report
```

### E2E Tests
```bash
pnpm run test:e2e           # Run end-to-end tests
```

## 📊 Database Schema

### Users Table
- `id`: UUID primary key
- `email`: Unique email address
- `password`: Hashed password
- `firstName/lastName`: User profile
- `isVerified`: Email verification status
- `otpCode`: One-time password for verification
- `otpExpiresAt`: OTP expiration timestamp
- `role`: User role (USER)
- `createdAt/updatedAt`: Timestamps

### Wallets Table
- `id`: UUID primary key
- `userId`: Reference to user
- `currency`: Currency code (NGN, USD, EUR, GBP, CAD)
- `balance`: Current balance as decimal
- `createdAt/updatedAt`: Timestamps

### Transactions Table
- `id`: UUID primary key
- `userId`: Reference to user
- `type`: Transaction type (DEPOSIT, WITHDRAWAL, TRADE)
- `status`: Transaction status (PENDING, COMPLETED, FAILED)
- `currency`: Transaction currency
- `amount`: Transaction amount
- `balanceBefore/balanceAfter`: Balance tracking
- `reference`: External reference for idempotency
- `description`: Transaction description
- `createdAt`: Transaction timestamp

## 🔄 Core Workflows

### User Registration
1. User submits email and password
2. OTP sent to email
3. User verifies OTP to activate account
4. Wallet initialized with default currency (NGN)

### Wallet Funding
1. User initiates fund request with amount and reference
2. Idempotency check on reference
3. Balance updated with pessimistic lock
4. Transaction recorded with before/after balances

### Currency Trading
1. User requests conversion between currencies
2. Real-time exchange rate fetched (cached for 5 minutes)
3. Balance updated in both currencies atomically
4. Trade recorded in transaction history

## 🛠️ Development

### Code Quality
```bash
pnpm run lint            # Run ESLint
pnpm run format          # Format code with Prettier
```

### Available Scripts
- `pnpm run start` - Start application
- `pnpm run start:dev` - Start in watch mode
- `pnpm run start:debug` - Start with debugging
- `pnpm run start:prod` - Production build and start
- `pnpm run build` - Compile TypeScript
- `pnpm run test:watch` - Run tests in watch mode
- `pnpm run test:debug` - Debug tests

## 📝 API Endpoints

### Authentication
- `POST /api/v1/auth/register` - Register new user
- `POST /api/v1/auth/verify` - Verify OTP
- `POST /api/v1/auth/otp/resend` - Resend OTP
- `POST /api/v1/auth/login` - Login with credentials

### Wallet
- `GET /api/v1/wallet/balances` - Get all balances (JWT required)
- `POST /api/v1/wallet/fund` - Fund wallet (JWT required)

### Trading
- `POST /api/v1/trading/preview` - Preview currency conversion
- `POST /api/v1/trading/trade` - Execute trade (JWT required)

### Rates
- `GET /api/v1/rates` - Get all exchange rates
- `GET /api/v1/rates/:base` - Get rates for specific base currency

### Transactions
- `GET /api/v1/transactions` - Get transaction history (JWT required)
- `GET /api/v1/transactions/:id` - Get transaction details (JWT required)
- `GET /api/v1/transactions/summary` - Get transaction summary (JWT required)

### Health
- `GET /api/v1/health` - Health check endpoint

## 🐛 Debugging

### Enable Debug Logging
```bash
pnpm run start:debug
```

### View Database Logs
Set `DB_LOGGING=true` in `.env` for development

## 📞 Support

For issues and questions, please create an issue or contact support@fxtrading.app

## 📄 License

UNLICENSED

# test coverage
$ pnpm run test:cov

## Stay in touch

- Author - [Kolapo Akinrinlola](https://www.linkedin.com/in/kolapo-akinrinlola)
- GitHub - [https://nestjs.com](https://github.com/LIBERCOSOFT)