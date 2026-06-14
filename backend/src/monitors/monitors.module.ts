import { Module } from '@nestjs/common';
import { UptimeService } from '../engine/uptime.service.js';
import { EventsModule } from '../events/events.module.js';
import { MonitorsController } from './monitors.controller.js';
import { MonitorsService } from './monitors.service.js';

@Module({
  imports: [EventsModule],
  controllers: [MonitorsController],
  providers: [MonitorsService, UptimeService],
  exports: [MonitorsService],
})
export class MonitorsModule {}
