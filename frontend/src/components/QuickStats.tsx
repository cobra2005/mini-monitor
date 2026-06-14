import { Text } from '@mantine/core';
import { STATUS } from '../lib/uptime.js';
import type { Monitor } from '../types/monitor.js';

interface QuickStatsProps {
  monitors: Monitor[];
}

export function QuickStats({ monitors }: QuickStatsProps) {
  let up = 0;
  let down = 0;
  let pending = 0;
  let paused = 0;

  for (const m of monitors) {
    if (!m.active) {
      paused++;
      continue;
    }
    const s = m.latest_heartbeat?.status;
    if (s === STATUS.UP) up++;
    else if (s === STATUS.DOWN) down++;
    else if (s === STATUS.PENDING) pending++;
  }

  const stats = [
    { label: 'Up', value: up, color: 'text-emerald-400' },
    { label: 'Down', value: down, color: 'text-red-400' },
    { label: 'Pending', value: pending, color: 'text-amber-400' },
    { label: 'Unknown', value: 0, color: 'text-gray-400' },
    { label: 'Pause', value: paused, color: 'text-gray-400' },
  ];

  return (
    <div>
      <Text fw={700} size="xl" mb="lg">
        Thống kê nhanh
      </Text>
      <div className="grid grid-cols-5 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="text-center">
            <Text className={`text-4xl font-bold ${s.color}`}>{s.value}</Text>
            <Text size="sm" c="dimmed" mt={4}>
              {s.label}
            </Text>
          </div>
        ))}
      </div>
    </div>
  );
}
