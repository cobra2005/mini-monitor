import { Module } from '@nestjs/common';
import { CheckersModule } from '../checkers/checkers.module.js';
import { EventsModule } from '../events/events.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { MonitorRunnerService } from './monitor-runner.service.js';
import { UptimeService } from './uptime.service.js';

@Module({
  imports: [CheckersModule, EventsModule, NotificationsModule],
  providers: [MonitorRunnerService, UptimeService],
  exports: [MonitorRunnerService, UptimeService],
})
export class EngineModule {}
