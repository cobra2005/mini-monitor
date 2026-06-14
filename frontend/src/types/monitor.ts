export interface Heartbeat {
  id?: number;
  monitor_id: number;
  status: number;
  time: string;
  msg: string | null;
  ping: number | null;
  retries: number;
}

export interface Monitor {
  id: number;
  name: string;
  type: 'web' | 'app' | 'postgres';
  url: string | null;
  method: string;
  interval: number;
  timeout: number;
  max_retries: number;
  retry_interval: number;
  database_connection_string: string | null;
  database_query: string | null;
  active: boolean;
  alert_email?: string | null;
  created_at: string;
  latest_heartbeat: Heartbeat | null;
  uptime_percent: number | null;
}

export interface HeartbeatEvent {
  monitorID: number;
  status: number;
  time: string;
  msg: string | null;
  ping: number | null;
  retries: number;
  uptime_percent: number | null;
}

export type MonitorFormValues = {
  name: string;
  type: 'web' | 'app' | 'postgres';
  url: string;
  method: string;
  database_connection_string: string;
  database_query: string;
  interval: number;
  timeout: number;
  alert_email: string;
};

export interface MonitorEvent {
  id: string;
  monitorId: number;
  monitorName: string;
  status: number;
  time: string;
  msg: string | null;
}

export interface MonitorStats {
  total: number;
  up_count: number;
  uptime_percent: number | null;
  hours: number;
}

export interface UptimeStatsResponse {
  '24h': MonitorStats | null;
  '30d': MonitorStats | null;
  '1y': MonitorStats | null;
}
