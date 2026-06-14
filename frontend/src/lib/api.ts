import type { Monitor, MonitorStats } from '../types/monitor.js';

const API_BASE = '/api';

async function parseError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { message?: string; error?: string };
    return data.message ?? data.error ?? `HTTP ${response.status}`;
  } catch {
    return `HTTP ${response.status}`;
  }
}

export async function fetchMonitors(): Promise<Monitor[]> {
  const response = await fetch(`${API_BASE}/monitors`);
  if (!response.ok) throw new Error(await parseError(response));
  return response.json() as Promise<Monitor[]>;
}

export async function fetchHeartbeats(
  monitorId: number,
  options: { limit?: number; hours?: number } = {},
): Promise<import('../types/monitor.js').Heartbeat[]> {
  const params = new URLSearchParams();
  if (options.hours != null) params.set('hours', String(options.hours));
  if (options.limit != null) params.set('limit', String(options.limit));

  const query = params.toString();
  const response = await fetch(
    `${API_BASE}/monitors/${monitorId}/heartbeats${query ? `?${query}` : ''}`,
  );
  if (!response.ok) throw new Error(await parseError(response));
  return response.json() as Promise<import('../types/monitor.js').Heartbeat[]>;
}

export async function fetchStats(
  monitorId: number,
  hours: number,
): Promise<MonitorStats> {
  const response = await fetch(
    `${API_BASE}/monitors/${monitorId}/stats?hours=${hours}`,
  );
  if (!response.ok) throw new Error(await parseError(response));
  return response.json() as Promise<MonitorStats>;
}

export async function createMonitor(
  body: Record<string, unknown>,
): Promise<Monitor> {
  const response = await fetch(`${API_BASE}/monitors`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(await parseError(response));
  return response.json() as Promise<Monitor>;
}

export async function updateMonitor(
  id: number,
  body: Record<string, unknown>,
): Promise<Monitor> {
  const response = await fetch(`${API_BASE}/monitors/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(await parseError(response));
  return response.json() as Promise<Monitor>;
}

export async function deleteMonitor(id: number): Promise<void> {
  const response = await fetch(`${API_BASE}/monitors/${id}`, {
    method: 'DELETE',
  });
  if (!response.ok) throw new Error(await parseError(response));
}

export async function pauseMonitor(id: number): Promise<Monitor> {
  const response = await fetch(`${API_BASE}/monitors/${id}/pause`, {
    method: 'POST',
  });
  if (!response.ok) throw new Error(await parseError(response));
  return response.json() as Promise<Monitor>;
}

export async function resumeMonitor(id: number): Promise<Monitor> {
  const response = await fetch(`${API_BASE}/monitors/${id}/resume`, {
    method: 'POST',
  });
  if (!response.ok) throw new Error(await parseError(response));
  return response.json() as Promise<Monitor>;
}
