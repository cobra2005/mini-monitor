import type { Heartbeat, Monitor } from '../../generated/client.js';
import type { CreateMonitorInput, UpdateMonitorInput } from '../common/schemas/monitor.schema.js';

export interface MonitorApi {
  id: number;
  name: string;
  type: string;
  url: string | null;
  method: string;
  interval: number;
  timeout: number;
  max_retries: number;
  retry_interval: number;
  database_connection_string: string | null;
  database_query: string | null;
  active: boolean;
  alert_email: string | null;
  created_at: string;
  latest_heartbeat: HeartbeatApi | null;
  uptime_percent: number | null;
}

export interface HeartbeatApi {
  id: number;
  monitor_id: number;
  status: number;
  time: string;
  msg: string | null;
  ping: number | null;
  retries: number;
}

export function toHeartbeatApi(heartbeat: Heartbeat): HeartbeatApi {
  return {
    id: heartbeat.id,
    monitor_id: heartbeat.monitorId,
    status: heartbeat.status,
    time: heartbeat.time.toISOString(),
    msg: heartbeat.msg,
    ping: heartbeat.ping,
    retries: heartbeat.retries,
  };
}

export function toMonitorApi(
  monitor: Monitor,
  latestHeartbeat: Heartbeat | null = null,
  uptimePercent: number | null = null,
): MonitorApi {
  return {
    id: monitor.id,
    name: monitor.name,
    type: monitor.type,
    url: monitor.url,
    method: monitor.method,
    interval: monitor.interval,
    timeout: monitor.timeout,
    max_retries: monitor.maxRetries,
    retry_interval: monitor.retryInterval,
    database_connection_string: monitor.databaseConnectionString,
    database_query: monitor.databaseQuery,
    active: monitor.active,
    alert_email: monitor.alertEmail,
    created_at: monitor.createdAt.toISOString(),
    latest_heartbeat: latestHeartbeat ? toHeartbeatApi(latestHeartbeat) : null,
    uptime_percent: uptimePercent,
  };
}

export function toCreateMonitorData(input: CreateMonitorInput) {
  return {
    name: input.name,
    type: input.type,
    url: input.url ?? null,
    method: input.method ?? 'GET',
    interval: input.interval ?? 60,
    timeout: input.timeout ?? 30,
    maxRetries: input.max_retries ?? 1,
    retryInterval: input.retry_interval ?? 60,
    databaseConnectionString: input.database_connection_string ?? null,
    databaseQuery: input.database_query ?? null,
    active: input.active ?? true,
    alertEmail: input.alert_email ?? null,
  };
}

export function toUpdateMonitorData(input: UpdateMonitorInput) {
  const data: Record<string, unknown> = {};

  if (input.name !== undefined) data.name = input.name;
  if (input.type !== undefined) data.type = input.type;
  if (input.url !== undefined) data.url = input.url ?? null;
  if (input.method !== undefined) data.method = input.method;
  if (input.interval !== undefined) data.interval = input.interval;
  if (input.timeout !== undefined) data.timeout = input.timeout;
  if (input.max_retries !== undefined) data.maxRetries = input.max_retries;
  if (input.retry_interval !== undefined) data.retryInterval = input.retry_interval;
  if (input.database_connection_string !== undefined) {
    data.databaseConnectionString = input.database_connection_string ?? null;
  }
  if (input.database_query !== undefined) data.databaseQuery = input.database_query ?? null;
  if (input.active !== undefined) data.active = input.active;
  if (input.alert_email !== undefined) {
    data.alertEmail = input.alert_email ?? null;
  }

  return data;
}

export function toMonitorInputShape(monitor: Monitor) {
  return {
    name: monitor.name,
    type: monitor.type as CreateMonitorInput['type'],
    url: monitor.url ?? undefined,
    method: monitor.method,
    interval: monitor.interval,
    timeout: monitor.timeout,
    max_retries: monitor.maxRetries,
    retry_interval: monitor.retryInterval,
    database_connection_string: monitor.databaseConnectionString ?? undefined,
    database_query: monitor.databaseQuery ?? undefined,
    active: monitor.active,
    alert_email: monitor.alertEmail ?? undefined,
  };
}
