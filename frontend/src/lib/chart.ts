import type { Heartbeat } from '../types/monitor.js';
import {
  buildHeartbeatSegments,
  buildPausePeriods,
  SEGMENT_COLORS,
  STATUS,
  type SegmentStatus,
} from './uptime.js';

export interface ChartPoint {
  timeMs: number;
  ping: number | null;
}

export interface StatusBand {
  status: SegmentStatus;
  startMs: number;
  endMs: number;
}

export const CHART_STATUS_COLORS = {
  down: { fill: SEGMENT_COLORS.down, opacity: 0.4 },
  pending: { fill: SEGMENT_COLORS.pending, opacity: 0.45 },
  paused: { fill: SEGMENT_COLORS.paused, opacity: 0.45 },
  up: { fill: SEGMENT_COLORS.up, opacity: 0.2 },
  upLine: SEGMENT_COLORS.up,
} as const;

export function getChartWindow(
  hours: number,
  now = Date.now(),
): {
  windowStartMs: number;
  endMs: number;
} {
  return { windowStartMs: now - hours * 60 * 60 * 1000, endMs: now };
}

/** Tối đa `hours` gần nhất; nếu dữ liệu ngắn hơn thì bắt đầu từ heartbeat đầu tiên. */
export function chartTimeDomain(
  heartbeats: Heartbeat[],
  hours: number,
  now = Date.now(),
): [number, number] {
  const { windowStartMs, endMs } = getChartWindow(hours, now);

  let earliestMs: number | null = null;
  for (const hb of heartbeats) {
    const t = new Date(hb.time).getTime();
    if (t >= windowStartMs && t <= endMs) {
      if (earliestMs == null || t < earliestMs) earliestMs = t;
    }
  }

  return [earliestMs ?? windowStartMs, endMs];
}

export function buildStatusBands(
  heartbeats: Heartbeat[],
  hours: number,
  intervalSeconds: number,
  active = true,
  retryIntervalSeconds = intervalSeconds,
  now = Date.now(),
): StatusBand[] {
  return buildHeartbeatSegments(
    heartbeats,
    hours,
    intervalSeconds,
    now,
    active,
    retryIntervalSeconds,
  )
    .filter((seg) => seg.status !== 'empty')
    .map((seg) => ({
      status: seg.status,
      startMs: seg.startMs,
      endMs: seg.endMs,
    }));
}

export function buildResponseTimeChartData(
  heartbeats: Heartbeat[],
  hours: number,
  intervalSeconds = 60,
  active = true,
  retryIntervalSeconds = intervalSeconds,
  now = Date.now(),
): ChartPoint[] {
  const { windowStartMs, endMs } = getChartWindow(hours, now);

  const pausePeriods = buildPausePeriods(
    heartbeats,
    windowStartMs,
    endMs,
    intervalSeconds,
    active,
    retryIntervalSeconds,
  );

  const isInPause = (timeMs: number) =>
    pausePeriods.some((p) => timeMs >= p.startMs && timeMs < p.endMs);

  const points: ChartPoint[] = [...heartbeats]
    .filter((hb) => new Date(hb.time).getTime() >= windowStartMs)
    .sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime())
    .map((hb) => {
      const timeMs = new Date(hb.time).getTime();
      const ping =
        !isInPause(timeMs) &&
        hb.status === STATUS.UP &&
        hb.ping != null
          ? Math.round(hb.ping)
          : null;
      return { timeMs, ping };
    });

  for (const period of pausePeriods) {
    points.push({ timeMs: period.startMs, ping: null });
    points.push({ timeMs: period.endMs, ping: null });
  }

  return points.sort((a, b) => a.timeMs - b.timeMs);
}
