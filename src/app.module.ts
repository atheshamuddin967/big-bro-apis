import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import {
  supabaseConfig,
  databaseConfig,
  cacheConfig,
  swaggerConfig,
  corsConfig,
} from './config';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { SupabaseJwtStrategy } from './common/guards/supabase-jwt.strategy';
import { PrismaModule } from './common/prisma/prisma.module';
import { RealtimeModule } from './common/realtime/realtime.module';
import { AuthModule } from './modules/auth/auth.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { BranchesModule } from './modules/branches/branches.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { ChatModule } from './modules/chat/chat.module';
import { CompaniesModule } from './modules/companies/companies.module';
import { DispatchModule } from './modules/dispatch/dispatch.module';
import { GuardsModule } from './modules/guards/guards.module';
import { MeModule } from './modules/me/me.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PlatformAdminModule } from './modules/platform-admin/platform-admin.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { PricingModule } from './modules/pricing/pricing.module';
import { RatingsModule } from './modules/ratings/ratings.module';
import { RegionsModule } from './modules/regions/regions.module';
import { SosModule } from './modules/sos/sos.module';
import { VehiclesModule } from './modules/vehicles/vehicles.module';

// All feature modules (auth, users, companies, guards, bookings, chat,
// notifications, wallet, reviews, reports, vehicles) have been moved to
// src/_legacy_modules/ pending rewrite against the new schema. Each subsequent
// epic (E2–E18) brings its successor back into this AppModule.

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [
        supabaseConfig,
        databaseConfig,
        cacheConfig,
        swaggerConfig,
        corsConfig,
      ],
    }),
    PrismaModule,
    RealtimeModule,
    AuthModule,
    BookingsModule,
    BranchesModule,
    CatalogModule,
    ChatModule,
    CompaniesModule,
    DispatchModule,
    GuardsModule,
    MeModule,
    NotificationsModule,
    PlatformAdminModule,
    PaymentsModule,
    PricingModule,
    RatingsModule,
    RegionsModule,
    SosModule,
    VehiclesModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    SupabaseJwtStrategy,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {}
