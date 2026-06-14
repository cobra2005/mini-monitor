import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import axios from 'axios';
import { HttpChecker } from '../checkers/http.checker.js';
import { PostgresChecker } from '../checkers/postgres.checker.js';
import { STATUS } from '../common/constants.js';
import { EventsGateway } from '../events/events.gateway.js';
import { EmailService } from '../notifications/email.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UptimeService } from './uptime.service.js';

interface RunnerState {
  timer: NodeJS.Timeout | null;
  retries: number;
  stopped: boolean;
}

@Injectable()
export class MonitorRunnerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MonitorRunnerService.name);
  private readonly runners = new Map<number, RunnerState>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly uptimeService: UptimeService,
    private readonly eventsGateway: EventsGateway,
    private readonly emailService: EmailService,
    private readonly httpChecker: HttpChecker,
    private readonly postgresChecker: PostgresChecker,
  ) {}

  async onModuleInit() {
    await this.startAll();
  }

  onModuleDestroy() {
    for (const monitorId of this.runners.keys()) {
      this.stop(monitorId);
    }
  }

  async startAll() {
    const monitors = await this.prisma.monitor.findMany({
      where: { active: true },
      orderBy: { id: 'asc' },
    });

    for (const monitor of monitors) {
      this.start(monitor.id);
    }
  }

  start(monitorId: number) {
    this.stop(monitorId);

    void this.prisma.monitor
      .findUnique({ where: { id: monitorId } })
      .then((monitor) => {
        if (!monitor?.active) return;

        return this.prisma.heartbeat
          .findFirst({
            where: { monitorId },
            orderBy: { time: 'desc' },
          })
          .then((latest) => {
            this.runners.set(monitorId, {
              timer: null,
              retries: latest?.retries ?? 0,
              stopped: false,
            });

            this.scheduleBeat(monitorId, 0);
          });
      })
      .catch((error: Error) => {
        this.logger.error(
          `[monitor ${monitorId}] failed to start: ${error.message}`,
        );
      });
  }

  stop(monitorId: number) {
    const state = this.runners.get(monitorId);
    if (state?.timer) {
      clearTimeout(state.timer);
    }
    if (state) {
      state.stopped = true;
    }
    this.runners.delete(monitorId);
  }

  restart(monitorId: number) {
    this.stop(monitorId);
    this.start(monitorId);
  }

  private scheduleBeat(monitorId: number, delayMs: number) {
    const state = this.runners.get(monitorId);
    if (!state || state.stopped) return;

    if (state.timer) {
      clearTimeout(state.timer);
    }

    state.timer = setTimeout(() => {
      this.beat(monitorId).catch((error: Error) => {
        this.logger.error(
          `[monitor ${monitorId}] beat error: ${error.message}`,
        );
      });
    }, Math.max(0, delayMs));
  }

  private async beat(monitorId: number) {
    const state = this.runners.get(monitorId);
    if (!state || state.stopped) return;

    const monitor = await this.prisma.monitor.findUnique({
      where: { id: monitorId },
    });

    if (!monitor?.active) {
      this.stop(monitorId);
      return;
    }

    let beatInterval = monitor.interval || 60;
    let retries = state.retries;
    const beatTime = new Date();

    const heartbeat = {
      monitorId,
      status: STATUS.DOWN as number,
      time: beatTime,
      msg: '',
      ping: null as number | null,
      retries: 0,
    };

    try {
      const result = await this.runCheck(monitor);
      heartbeat.status = result.status;
      heartbeat.msg = result.msg;
      heartbeat.ping = result.ping;
      retries = 0;
    } catch (error) {
      heartbeat.msg = this.formatCheckError(error, monitor.timeout);

      if (monitor.maxRetries > 0 && retries < monitor.maxRetries) {
        retries++;
        heartbeat.status = STATUS.PENDING;
      } else {
        retries++;
        heartbeat.status = STATUS.DOWN;
      }
    }

    heartbeat.retries = retries;
    state.retries = retries;

    const previousHeartbeat = await this.prisma.heartbeat.findFirst({
      where: { monitorId },
      orderBy: { time: 'desc' },
    });

    const saved = await this.prisma.heartbeat.create({
      data: heartbeat,
    });

    if (
      this.emailService.shouldNotifyDown(
        previousHeartbeat?.status,
        saved.status,
      )
    ) {
      void this.emailService.sendDownAlert(monitor, saved).catch((error: Error) => {
        this.logger.error(
          `[monitor ${monitorId}] gửi email cảnh báo thất bại: ${error.message}`,
        );
      });
    }

    const stats = await this.uptimeService.calculateUptime(monitorId);

    this.eventsGateway.emitHeartbeat({
      monitorID: monitorId,
      status: saved.status,
      time: saved.time.toISOString(),
      msg: saved.msg,
      ping: saved.ping,
      retries: saved.retries,
      uptime_percent: stats.uptime_percent,
    });

    if (heartbeat.status === STATUS.PENDING && monitor.retryInterval > 0) {
      beatInterval = monitor.retryInterval;
    }

    const elapsed = Date.now() - saved.time.getTime();
    const remaining = Math.max(1, beatInterval * 1000 - elapsed);
    this.scheduleBeat(monitorId, remaining);
  }

  private async runCheck(monitor: {
    type: string;
    url: string | null;
    method: string;
    timeout: number;
    databaseConnectionString: string | null;
    databaseQuery: string | null;
  }) {
    if (monitor.type === 'web' || monitor.type === 'app') {
      return this.httpChecker.check({
        url: monitor.url!,
        method: monitor.method,
        timeout: monitor.timeout,
      });
    }

    if (monitor.type === 'postgres') {
      return this.postgresChecker.check({
        database_connection_string: monitor.databaseConnectionString!,
        database_query: monitor.databaseQuery,
        timeout: monitor.timeout,
      });
    }

    throw new Error(`Unknown monitor type: ${monitor.type}`);
  }

  private formatCheckError(error: unknown, timeout: number): string {
    if (axios.isAxiosError(error)) {
      if (
        error.code === 'ECONNABORTED' ||
        error.code === 'ERR_CANCELED' ||
        error.name === 'CanceledError'
      ) {
        return `timeout (${timeout}s)`;
      }
      return error.message;
    }

    if (error instanceof Error) {
      return error.message || 'Check failed';
    }

    return 'Unknown error';
  }
}
