# BigBros Security Platform - Bootstrap Plan

## Overview

Enterprise-grade NestJS backend for a security company booking platform with multi-role support (companies, security guards, admins, users), real-time chat, notifications, and file management.

## Tech Stack

| Category | Technology |
|----------|------------|
| Framework | NestJS v10 |
| Database | PostgreSQL (Supabase) |
| ORM | Prisma |
| Auth | Supabase JWT |
| Validation | class-validator + class-transformer |
| Documentation | Swagger/OpenAPI |
| Caching | Cloudflare Cache |
| Real-time | WebSocket Gateway |
| Logging | Winston |

## Project Structure

```
bigbros-backend/
├── src/
│   ├── common/
│   │   ├── decorators/           # @CurrentUser, @Roles, @Public
│   │   ├── filters/              # HttpExceptionFilter, PrismaExceptionFilter
│   │   ├── guards/               # JwtAuthGuard, RolesGuard
│   │   ├── interceptors/         # Logging, ResponseTransform
│   │   ├── pipes/                # ValidationPipe
│   │   └── interfaces/           # Shared interfaces
│   ├── config/
│   │   ├── index.ts
│   │   ├── database.config.ts
│   │   ├── supabase.config.ts
│   │   ├── cache.config.ts
│   │   └── swagger.config.ts
│   ├── modules/
│   │   ├── auth/                 # v1/auth/
│   │   ├── users/                # v1/users/
│   │   ├── companies/            # v1/companies/
│   │   ├── guards/               # v1/guards/
│   │   ├── bookings/             # v1/bookings/
│   │   ├── chat/                 # v1/chat/
│   │   ├── notifications/        # v1/notifications/
│   │   └── wallet/               # v1/wallet/
│   └── main.ts
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
├── docs/
├── nest-cli.json
├── package.json
└── .env.example
```

## Prisma Schema

### Enums

```prisma
enum UserRole {
  USER
  COMPANY_ADMIN
  ADMIN
}

enum BookingStatus {
  PENDING
  ACCEPTED
  ON_WAY      // "Searching Your Location" / "Arriving"
  IN_PROGRESS
  COMPLETED
  CANCELLED
}
```

### Models

- **User**: Core profile with wallet balance and roles
- **SavedAddress**: User-saved locations (Home, Work, etc.)
- **PaymentMethod**: Stored payment tokens
- **WalletTransaction**: History of deposits and payments
- **Company**: Registered security business profile
- **GuardTier**: Pricing tiers (Standard, Armed, etc.)
- **Guard**: Security personnel details and availability
- **Vehicle**: Fleet management for escorts
- **Booking**: Core booking with location, schedule, and cost snapshots
- **Payment**: Transaction records linked to bookings
- **Review**: Ratings and feedback
- **Message**: Direct communication (TEXT, IMAGE)
- **Notification**: In-app alerts

## Configuration

### Supabase Config (`src/config/supabase.config.ts`)

```typescript
import { registerAs } from '@nestjs/config';

export default registerAs('supabase', () => ({
  url: process.env.SUPABASE_URL,
  anonKey: process.env.SUPABASE_ANON_KEY,
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  jwtSecret: process.env.SUPABASE_JWT_SECRET,
}));
```

### Database Config (`src/config/database.config.ts`)

```typescript
import { registerAs } from '@nestjs/config';

export default registerAs('database', () => ({
  url: process.env.DATABASE_URL,
  poolSize: parseInt(process.env.DB_POOL_SIZE || '10'),
  ssl: process.env.NODE_ENV === 'production',
}));
```

### Cache Config (`src/config/cache.config.ts`)

```typescript
import { registerAs } from '@nestjs/config';

export default registerAs('cache', () => ({
  provider: 'cloudflare',
  cacheId: process.env.CLOUDFLARE_CACHE_ID,
  apiToken: process.env.CLOUDFLARE_API_TOKEN,
  zoneId: process.env.CLOUDFLARE_ZONE_ID,
  ttl: parseInt(process.env.CACHE_TTL || '300'),
}));
```

## Authentication Strategy

### Supabase JWT Strategy (`src/modules/auth/strategies/supabase-jwt.strategy.ts`)

```typescript
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UserContext } from '../../common/decorators/current-user.decorator';

@Injectable()
export class SupabaseJwtStrategy extends PassportStrategy(Strategy, 'supabase-jwt') {
  constructor(private configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('supabase.jwtSecret')!,
      algorithms: ['HS256'],
    });
  }

  async validate(payload: any): Promise<UserContext> {
    if (!payload.sub) {
      throw new UnauthorizedException('Invalid token payload');
    }

    return {
      userId: payload.sub,
      email: payload.email || '',
      supabaseUid: payload.sub,
      roles: payload.app_metadata?.roles || [],
    };
  }
}
```

## API Endpoints

### Auth Module (`v1/auth/`)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/v1/auth/login` | POST | Login with Supabase JWT |
| `/v1/auth/refresh` | POST | Refresh access token |
| `/v1/auth/logout` | POST | Logout and blacklist token |
| `/v1/auth/me` | GET | Get current user profile |

### Users Module (`v1/users/`)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/v1/users/profile` | GET | Get current user profile |
| `/v1/users/profile` | PATCH | Update profile |
| `/v1/users/:id` | GET | Get user by ID (admin only) |
| `/v1/users` | GET | List users (paginated) |

### Companies Module (`v1/companies/`)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/v1/companies` | POST | Register new company |
| `/v1/companies` | GET | List companies |
| `/v1/companies/:id` | GET | Get company details |
| `/v1/companies/:id` | PATCH | Update company |
| `/v1/companies/:id/admins` | POST | Add company admin |
| `/v1/companies/:id/guards` | GET | List company's guards |

### Guards Module (`v1/guards/`)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/v1/guards` | GET | List available guards |
| `/v1/guards/:id` | GET | Get guard profile |
| `/v1/guards/tiers` | GET | List available guard tiers |

### Bookings Module (`v1/bookings/`)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/v1/bookings` | POST | Create booking request |
| `/v1/bookings` | GET | List bookings (filtered) |
| `/v1/bookings/:id` | GET | Get booking details |
| `/v1/bookings/:id` | PATCH | Update booking |
| `/v1/bookings/:id/status` | PATCH | Update status |
| `/v1/bookings/:id/assign-guards` | POST | Assign guards |
| `/v1/bookings/:id/evidence` | POST | Upload evidence files |

### Chat Module (`v1/chat/`)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/v1/chat/messages` | GET | Get messages (filtered by booking or user) |
| `/v1/chat/messages` | POST | Send message (TEXT, IMAGE) |
| `/v1/chat/messages/:id/read` | PATCH | Mark message as read |

### Notifications Module (`v1/notifications/`)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/v1/notifications` | GET | List notifications |
| `/v1/notifications/:id/read` | POST | Mark as read |
| `/v1/notifications/read-all` | POST | Mark all as read |
| `/v1/notifications/unread-count` | GET | Get unread count |

### Wallet Module (`v1/wallet/`)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/v1/wallet/balance` | GET | Get current wallet balance |
| `/v1/wallet/transactions` | GET | List wallet transactions |
| `/v1/wallet/deposit` | POST | Add funds to wallet |
| `/v1/wallet/payment-methods` | GET | List saved payment methods |
| `/v1/wallet/payment-methods` | POST | Add new payment method |

## File Upload Flow

```
Frontend (Direct to Supabase Storage):
1. Upload file to Supabase Storage
2. Get public URL
3. Send to backend: POST /v1/files
   Body: { url, filename, mimeType, size, entityType, entityId }
4. Backend validates and saves file metadata
5. Return file ID for reference
```

## Database Seeding

The seed script creates:
- Super Admin user (admin@bigbros.com)
- Demo Company with owner
- 3 Security Guards with profiles
- Sample User
- Sample Booking

Run with: `npx prisma db seed`

## Execution Plan

### Phase 1: Foundation
- [ ] Initialize NestJS project
- [ ] Setup Prisma with schema
- [ ] Create config system (supabase, database, cache)
- [ ] Setup Swagger documentation
- [ ] Implement base auth module with Supabase JWT strategy

### Phase 2: Core Modules
- [ ] Users module with CRUD
- [ ] Companies module with relationships
- [ ] Security Guards module with availability
- [ ] Bookings module with status workflow

### Phase 3: Chat & Notifications
- [ ] Chat groups and messages
- [ ] Real-time WebSocket gateway
- [ ] Notification system with in-app center

### Phase 4: Files & Polish
- [ ] Files module for URL storage
- [ ] Database seeding script
- [ ] Global error handling (Winston)
- [ ] Unit and integration tests
- [ ] Final documentation

## Environment Variables

```env
# Database
DATABASE_URL="postgresql://user:password@host:5432/db"

# Supabase
SUPABASE_URL="https://xxx.supabase.co"
SUPABASE_ANON_KEY="xxx"
SUPABASE_SERVICE_ROLE_KEY="xxx"
SUPABASE_JWT_SECRET="xxx"

# Cloudflare Cache
CLOUDFLARE_CACHE_ID="xxx"
CLOUDFLARE_API_TOKEN="xxx"
CLOUDFLARE_ZONE_ID="xxx"
CACHE_TTL="300"

# App
NODE_ENV="development"
PORT="3000"
```

## User Roles

| Role | Description |
|------|-------------|
| ADMIN | Full system access and platform administration |
| COMPANY_ADMIN | Administration for a specific security company |
| USER | Regular end users booking services |

## Booking Status Workflow

```
PENDING -> ACCEPTED -> ON_WAY -> IN_PROGRESS -> COMPLETED
                           -> CANCELLED
```

## Package.json Key Dependencies

```json
{
  "dependencies": {
    "@nestjs/common": "^10.0.0",
    "@nestjs/core": "^10.0.0",
    "@nestjs/config": "^3.0.0",
    "@nestjs/passport": "^10.0.0",
    "@nestjs/swagger": "^7.0.0",
    "@nestjs/platform-express": "^10.0.0",
    "@nestjs/platform-socket.io": "^10.0.0",
    "@nestjs/websockets": "^10.0.0",
    "@prisma/client": "^5.0.0",
    "passport": "^0.7.0",
    "passport-jwt": "^4.0.1",
    "class-validator": "^0.14.0",
    "class-transformer": "^0.5.1",
    "winston": "^3.11.0"
  },
  "devDependencies": {
    "@nestjs/cli": "^10.0.0",
    "@nestjs/testing": "^10.0.0",
    "@types/node": "^20.0.0",
    "@types/passport-jwt": "^4.0.0",
    "prisma": "^5.0.0",
    "typescript": "^5.0.0"
  }
}
```

## Conventions

- Modularize by feature (microservices approach)
- Separate modules and services into different files
- Use dependency injection via constructors
- Define service interfaces for all modules
- Use DTOs for request/response validation
- Centralize error handling with Winston
- Protect routes with guards based on roles
- Validate incoming data with validation pipes
- Follow SOLID principles throughout

## Testing Strategy

- Unit tests for services and controllers
- Integration tests for API endpoints
- E2E tests for critical user journeys
- Target 80%+ code coverage

## Deployment Considerations

- Cloudflare for HTTP caching
- Supabase for database and auth
- WebSocket support for real-time features
- Horizontal scaling ready
- Environment-based configuration
