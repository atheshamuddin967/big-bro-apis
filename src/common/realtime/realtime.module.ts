import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../prisma/prisma.module';
import { ChatModule } from '../../modules/chat/chat.module';
import { RealtimeGateway } from './realtime.gateway';
import { RealtimeService } from './realtime.service';
import { RealtimeDocsController } from './realtime-docs.controller';

@Global()
@Module({
  imports: [ConfigModule, JwtModule.register({}), PrismaModule, ChatModule],
  controllers: [RealtimeDocsController],
  providers: [RealtimeGateway, RealtimeService],
  exports: [RealtimeService],
})
export class RealtimeModule {}
