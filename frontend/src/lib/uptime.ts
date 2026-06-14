import type { Heartbeat, MonitorStats } from '../types/monitor.js';

export const STATUS = {
  DOWN: 0,
  UP: 1,
  PENDING: 2,
} as const;

export type SegmentStatus = 'up' | 'down' | 'pending' | 'paused' | 'empty';

export interface UptimeSegment {
  status: SegmentStatus;
  time: Date;
  startMs: number;
  endMs: number;
  widthPercent: number;
  ping: number | null;
}

export const SEGMENT_COLORS: Record<SegmentStatus, string> = {
  up: '#5cdd8b',
  down: '#e74c3c',
  pending: '#f39c12',
  paused: '#66d9e8',
  empty: '#2d333b',
};

export function statusToSegment(status: number | null | undefined): SegmentStatus {
  if (status === STATUS.UP) return 'up';
  if (status === STATUS.DOWN) return 'down';
  if (status === STATUS.PENDING) return 'pending';
  return 'empty';
}

const PAUSE_GAP_MULTIPLIER = 1.5;

export interface PausePeriod {
  startMs: number;
  endMs: number;
}

function isPauseGapBetween(
  before: Heartbeat,
  after: Heartbeat,
  gapMs: number,
  intervalMs: number,
  retryIntervalMs: number,
): boolean {
  // Đang retry / báo lỗi — monitor vẫn chạy, không phải tạm dừng thủ công
  if (
    before.status === STATUS.PENDING ||
    after.status === STATUS.PENDING ||
    before.status === STATUS.DOWN ||
    after.status === STATUS.DOWN
  ) {
    return false;
  }

  const maxBeatMs = Math.max(intervalMs, retryIntervalMs);
  return gapMs > maxBeatMs * PAUSE_GAP_MULTIPLIER;
}

export function buildPausePeriods(
  heartbeats: Heartbeat[],
  windowStartMs: number,
  endMs: number,
  intervalSeconds: number,
  active: boolean,
  retryIntervalSeconds = intervalSeconds,
): PausePeriod[] {
  const intervalMs = intervalSeconds * 1000;
  const retryIntervalMs = retryIntervalSeconds * 1000;

  const sorted = [...heartbeats]
    .filter((hb) => {
      const t = new Date(hb.time).getTime();
      return t >= windowStartMs && t <= endMs;
    })
    .sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());

  const periods: PausePeriod[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const hbMs = new Date(sorted[i].time).getTime();

    if (i < sorted.length - 1) {
      const nextMs = new Date(sorted[i + 1].time).getTime();
      if (
        isPauseGapBetween(
          sorted[i],
          sorted[i + 1],
          nextMs - hbMs,
          intervalMs,
          retryIntervalMs,
        )
      ) {
        periods.push({ startMs: hbMs, endMs: nextMs });
      }
    } else if (!active && hbMs < endMs) {
      periods.push({ startMs: hbMs, endMs });
    }
  }

  return periods;
}

function pushSegment(
  segments: UptimeSegment[],
  status: SegmentStatus,
  time: Date,
  startMs: number,
  endMs: number,
  domainMs: number,
  ping: number | null,
) {
  const durationMs = endMs - startMs;
  if (durationMs <= 0) return;

  const last = segments[segments.length - 1];
  if (last && last.status === status && last.endMs === startMs) {
    last.endMs = endMs;
    last.widthPercent += (durationMs / domainMs) * 100;
    return;
  }

  segments.push({
    status,
    time,
    startMs,
    endMs,
    widthPercent: (durationMs / domainMs) * 100,
    ping,
  });
}

export function buildHeartbeatSegments(
  heartbeats: Heartbeat[],
  hoursBack = 48,
  intervalSeconds = 60,
  now = Date.now(),
  active = true,
  retryIntervalSeconds = intervalSeconds,
): UptimeSegment[] {
  const windowStart = now - hoursBack * 60 * 60 * 1000;
  const intervalMs = intervalSeconds * 1000;
  const retryIntervalMs = retryIntervalSeconds * 1000;

  const sorted = [...heartbeats]
    .filter((hb) => new Date(hb.time).getTime() >= windowStart)
    .sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());

  if (sorted.length === 0) return [];

  const earliestMs = new Date(sorted[0].time).getTime();
  const domainStart = earliestMs > windowStart ? earliestMs : windowStart;
  const domainEnd = now;
  const domainMs = domainEnd - domainStart;
  if (domainMs <= 0) return [];

  const segments: UptimeSegment[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const hb = sorted[i];
    const hbMs = new Date(hb.time).getTime();
    const startMs = Math.max(hbMs, domainStart);
    const status = statusToSegment(hb.status);

    if (i < sorted.length - 1) {
      const nextMs = new Date(sorted[i + 1].time).getTime();

      if (
        isPauseGapBetween(
          hb,
          sorted[i + 1],
          nextMs - hbMs,
          intervalMs,
          retryIntervalMs,
        )
      ) {
        const statusEnd = Math.min(hbMs + intervalMs, nextMs);
        pushSegment(
          segments,
          status,
          new Date(hb.time),
          startMs,
          statusEnd,
          domainMs,
          hb.ping,
        );
        pushSegment(
          segments,
          'paused',
          new Date(hb.time),
          hbMs,
          nextMs,
          domainMs,
          null,
        );
      } else {
        pushSegment(
          segments,
          status,
          new Date(hb.time),
          startMs,
          nextMs,
          domainMs,
          hb.ping,
        );
      }
      continue;
    }

    if (!active) {
      const statusEnd = Math.min(hbMs + intervalMs, domainEnd);
      pushSegment(
        segments,
        status,
        new Date(hb.time),
        startMs,
        statusEnd,
        domainMs,
        hb.ping,
      );
      pushSegment(
        segments,
        'paused',
        new Date(hb.time),
        hbMs,
        domainEnd,
        domainMs,
        null,
      );
    } else {
      pushSegment(
        segments,
        status,
        new Date(hb.time),
        startMs,
        domainEnd,
        domainMs,
        hb.ping,
      );
    }
  }

  return segments;
}

export function segmentColor(status: SegmentStatus): string {
  return SEGMENT_COLORS[status];
}

export function heartbeatsInWindow(
  heartbeats: Heartbeat[],
  hours: number,
  now = Date.now(),
): Heartbeat[] {
  const since = now - hours * 60 * 60 * 1000;
  return heartbeats.filter((hb) => new Date(hb.time).getTime() >= since);
}

export function calculateUptimeStats(
  heartbeats: Heartbeat[],
  hours: number,
  now = Date.now(),
): MonitorStats {
  const inWindow = heartbeatsInWindow(heartbeats, hours, now);
  const total = inWindow.length;
  const up_count = inWindow.filter((hb) => hb.status === STATUS.UP).length;
  const uptime_percent =
    total === 0 ? null : Math.round((up_count / total) * 10000) / 100;

  return { total, up_count, uptime_percent, hours };
}

export function avgPingInWindow(
  heartbeats: Heartbeat[],
  hours: number,
  now = Date.now(),
): number | null {
  const pings = heartbeatsInWindow(heartbeats, hours, now)
    .map((h) => h.ping)
    .filter((p): p is number => p != null);
  if (pings.length === 0) return null;
  return Math.round(pings.reduce((a, b) => a + b, 0) / pings.length);
}

export function avgPing(heartbeats: Heartbeat[]): number | null {
  return avgPingInWindow(heartbeats, 24);
}
