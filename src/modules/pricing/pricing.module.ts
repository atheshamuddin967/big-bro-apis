import { Module } from '@nestjs/common';
import { PricingService } from './pricing.service';
import { SurgeConfigService } from './surge-config.service';

@Module({
  providers: [PricingService, SurgeConfigService],
  exports: [PricingService, SurgeConfigService],
})
export class PricingModule {}
