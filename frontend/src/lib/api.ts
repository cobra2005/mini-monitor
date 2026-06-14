const API_BASE = '/api';

export async function fetchHealth(): Promise<{ status: string }> {
  const response = await fetch(`${API_BASE}/health`);

  if (!response.ok) {
    throw new Error(`Health check failed: ${response.status}`);
  }

  return response.json() as Promise<{ status: string }>;
}

export async function fetchMonitors(): Promise<unknown[]> {
  const response = await fetch(`${API_BASE}/monitors`);

  if (!response.ok) {
    throw new Error(`Failed to fetch monitors: ${response.status}`);
  }

  return response.json() as Promise<unknown[]>;
}
