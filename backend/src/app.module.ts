import { Module } from '@nestjs/common';
import { EngineModule } from './engine/engine.module.js';
import { EventsModule } from './events/events.module.js';
import { MonitorsModule } from './monitors/monitors.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [PrismaModule, EngineModule, EventsModule, MonitorsModule],
})
export class AppModule {}
