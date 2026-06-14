import { Module } from '@nestjs/common';
import { EventsModule } from './events/events.module.js';
import { MonitorsModule } from './monitors/monitors.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [PrismaModule, MonitorsModule, EventsModule],
})
export class AppModule {}
