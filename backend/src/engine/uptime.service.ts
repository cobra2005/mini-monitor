import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { STATUS } from '../common/constants.js';

export interface UptimeStats {
  total: number;
  up_count: number;
  uptime_percent: number | null;
  hours: number;
}

@Injectable()
export class UptimeService {
  constructor(private readonly prisma: PrismaService) {}

  async calculateUptime(monitorId: number, hours = 24): Promise<UptimeStats> {
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);

    const heartbeats = await this.prisma.heartbeat.findMany({
      where: {
        monitorId,
        time: { gte: since },
      },
      select: { status: true },
    });

    const total = heartbeats.length;
    const upCount = heartbeats.filter((h) => h.status === STATUS.UP).length;
    const uptimePercent =
      total === 0 ? null : Math.round((upCount / total) * 10000) / 100;

    return {
      total,
      up_count: upCount,
      uptime_percent: uptimePercent,
      hours,
    };
  }
}
