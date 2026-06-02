import { Module } from '@nestjs/common';
import {
  EmailAdapter,
  ExpoPushAdapter,
  TwilioAdapter,
} from './notification-adapters';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    ExpoPushAdapter,
    TwilioAdapter,
    EmailAdapter,
  ],
  exports: [NotificationsService, TwilioAdapter, EmailAdapter],
})
export class NotificationsModule {}
