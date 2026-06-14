export const STATUS = {
  DOWN: 0,
  UP: 1,
  PENDING: 2,
} as const;

export const MONITOR_TYPES = ['web', 'app', 'postgres'] as const;

export type MonitorType = (typeof MONITOR_TYPES)[number];
