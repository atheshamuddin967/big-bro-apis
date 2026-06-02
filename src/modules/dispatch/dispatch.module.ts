import { Module } from '@nestjs/common';
import { PrismaModule } from '../../common/prisma/prisma.module';
import { RealtimeModule } from '../../common/realtime/realtime.module';
import { PaymentsModule } from '../payments/payments.module';
import { CustomRequestController } from './custom-request.controller';
import { DispatchController } from './dispatch.controller';
import { DispatchTimerRegistry } from './dispatch-timer.registry';
import { DispatchService } from './dispatch.service';
import { ScheduledDispatchService } from './scheduled-dispatch.service';

@Module({
  imports: [PrismaModule, RealtimeModule, PaymentsModule],
  controllers: [DispatchController, CustomRequestController],
  providers: [DispatchService, DispatchTimerRegistry, ScheduledDispatchService],
  exports: [DispatchService, DispatchTimerRegistry, ScheduledDispatchService],
})
export class DispatchModule {}
