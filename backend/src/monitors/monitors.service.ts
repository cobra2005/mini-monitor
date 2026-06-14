import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Monitor } from '../../generated/client.js';
import {
  mergedMonitorSchema,
  type CreateMonitorInput,
  type HeartbeatsQuery,
  type StatsQuery,
  type UpdateMonitorInput,
} from '../common/schemas/monitor.schema.js';
import { MonitorRunnerService } from '../engine/monitor-runner.service.js';
import { UptimeService } from '../engine/uptime.service.js';
import { EventsGateway } from '../events/events.gateway.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  toCreateMonitorData,
  toHeartbeatApi,
  toMonitorApi,
  toMonitorInputShape,
  toUpdateMonitorData,
  type HeartbeatApi,
  type MonitorApi,
} from './monitor.mapper.js';

@Injectable()
export class MonitorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uptimeService: UptimeService,
    private readonly eventsGateway: EventsGateway,
    private readonly monitorRunner: MonitorRunnerService,
  ) {}

  async findAllEnriched(): Promise<MonitorApi[]> {
    const monitors = await this.prisma.monitor.findMany({
      orderBy: { id: 'asc' },
    });

    return Promise.all(monitors.map((monitor) => this.enrichMonitor(monitor)));
  }

  async findOneEnriched(id: number): Promise<MonitorApi> {
    const monitor = await this.findByIdOrThrow(id);
    return this.enrichMonitor(monitor);
  }

  async create(input: CreateMonitorInput): Promise<MonitorApi> {
    const monitor = await this.prisma.monitor.create({
      data: toCreateMonitorData(input),
    });

    if (monitor.active) {
      this.monitorRunner.start(monitor.id);
    }

    const enriched = await this.enrichMonitor(monitor);
    await this.broadcastMonitorList();
    return enriched;
  }

  async update(id: number, input: UpdateMonitorInput): Promise<MonitorApi> {
    const existing = await this.findByIdOrThrow(id);
    const merged = { ...toMonitorInputShape(existing), ...input };

    const validation = mergedMonitorSchema.safeParse(merged);
    if (!validation.success) {
      const message = validation.error.issues
        .map((issue) => issue.message)
        .join('; ');
      throw new BadRequestException(message);
    }

    const monitor = await this.prisma.monitor.update({
      where: { id },
      data: toUpdateMonitorData(input),
    });

    this.monitorRunner.stop(id);
    if (monitor.active) {
      this.monitorRunner.start(id);
    }

    const enriched = await this.enrichMonitor(monitor);
    await this.broadcastMonitorList();
    return enriched;
  }

  async remove(id: number): Promise<{ ok: true }> {
    await this.findByIdOrThrow(id);
    this.monitorRunner.stop(id);
    await this.prisma.monitor.delete({ where: { id } });
    await this.broadcastMonitorList();
    return { ok: true };
  }

  async pause(id: number): Promise<MonitorApi> {
    await this.findByIdOrThrow(id);
    this.monitorRunner.stop(id);

    const monitor = await this.prisma.monitor.update({
      where: { id },
      data: { active: false },
    });

    const enriched = await this.enrichMonitor(monitor);
    await this.broadcastMonitorList();
    return enriched;
  }

  async resume(id: number): Promise<MonitorApi> {
    await this.findByIdOrThrow(id);

    const monitor = await this.prisma.monitor.update({
      where: { id },
      data: { active: true },
    });

    this.monitorRunner.start(id);

    const enriched = await this.enrichMonitor(monitor);
    await this.broadcastMonitorList();
    return enriched;
  }

  async getHeartbeats(
    id: number,
    query: HeartbeatsQuery,
  ): Promise<HeartbeatApi[]> {
    await this.findByIdOrThrow(id);

    const where: { monitorId: number; time?: { gte: Date } } = {
      monitorId: id,
    };

    if (query.hours != null) {
      where.time = {
        gte: new Date(Date.now() - query.hours * 60 * 60 * 1000),
      };
    }

    const heartbeats = await this.prisma.heartbeat.findMany({
      where,
      orderBy: { time: 'desc' },
      ...(query.hours == null
        ? { take: query.limit ?? 100, skip: query.offset }
        : query.limit != null
          ? { take: query.limit, skip: query.offset }
          : { skip: query.offset }),
    });

    return heartbeats.map(toHeartbeatApi);
  }

  async getStats(id: number, query: StatsQuery) {
    await this.findByIdOrThrow(id);
    return this.uptimeService.calculateUptime(id, query.hours);
  }

  private async findByIdOrThrow(id: number): Promise<Monitor> {
    const monitor = await this.prisma.monitor.findUnique({ where: { id } });
    if (!monitor) {
      throw new NotFoundException('Monitor not found');
    }
    return monitor;
  }

  private async enrichMonitor(monitor: Monitor): Promise<MonitorApi> {
    const latestHeartbeat = await this.prisma.heartbeat.findFirst({
      where: { monitorId: monitor.id },
      orderBy: { time: 'desc' },
    });

    const stats = await this.uptimeService.calculateUptime(monitor.id);

    return toMonitorApi(monitor, latestHeartbeat, stats.uptime_percent);
  }

  private async broadcastMonitorList() {
    const monitors = await this.findAllEnriched();
    this.eventsGateway.emitMonitorList(monitors);
  }
}
