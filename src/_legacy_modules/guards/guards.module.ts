import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { GuardsController } from './guards.controller';
import { GuardsService } from './guards.service';
import { PrismaService } from '../users/prisma.service';

@Module({
  imports: [ConfigModule],
  controllers: [GuardsController],
  providers: [GuardsService, PrismaService],
  exports: [GuardsService],
})
export class GuardsModule {}
