export const STATUS_LABELS: Record<number, string> = {
  0: 'DOWN',
  1: 'UP',
  2: 'PENDING',
};

export const TYPE_LABELS: Record<string, string> = {
  web: 'Web',
  app: 'App',
  postgres: 'PostgreSQL',
};

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('vi-VN');
}

export function maskConnectionString(conn: string | null): string {
  if (!conn) return '—';
  return conn.replace(/:[^:@]+@/, ':****@');
}

export function getMonitorTarget(monitor: {
  type: string;
  url: string | null;
  database_connection_string: string | null;
}): string {
  if (monitor.type === 'postgres') {
    return maskConnectionString(monitor.database_connection_string);
  }
  return monitor.url ?? '—';
}

export function statusColor(status: number | null | undefined): string {
  if (status === 1) return 'green';
  if (status === 0) return 'red';
  if (status === 2) return 'yellow';
  return 'gray';
}
