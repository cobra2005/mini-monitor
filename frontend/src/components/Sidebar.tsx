import { Button, Group, Select, Text, TextInput } from '@mantine/core';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useNow } from '../hooks/useNow.js';
import { buildHeartbeatSegments } from '../lib/uptime.js';
import type { Monitor } from '../types/monitor.js';
import { UptimeBar } from './UptimeBar.js';

type StatusFilter = 'all' | 'up' | 'down' | 'pending' | 'pause';

interface SidebarProps {
  monitors: Monitor[];
  onAddMonitor: () => void;
  heartbeatCache: Record<number, import('../types/monitor.js').Heartbeat[]>;
}

export function Sidebar({
  monitors,
  onAddMonitor,
  heartbeatCache,
}: SidebarProps) {
  const { id } = useParams();
  const selectedId = id ? Number(id) : null;
  const now = useNow();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const filtered = useMemo(() => {
    return monitors.filter((m) => {
      if (search && !m.name.toLowerCase().includes(search.toLowerCase())) {
        return false;
      }
      const status = m.latest_heartbeat?.status;
      if (statusFilter === 'up' && status !== 1) return false;
      if (statusFilter === 'down' && status !== 0) return false;
      if (statusFilter === 'pending' && status !== 2) return false;
      if (statusFilter === 'pause' && m.active) return false;
      return true;
    });
  }, [monitors, search, statusFilter]);

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-gray-800 bg-[#1a1d21]">
      <div className="p-4">
        <Button fullWidth color="green" onClick={onAddMonitor}>
          + Thêm monitor
        </Button>
      </div>

      <div className="space-y-2 px-4 pb-3">
        <Group grow>
          <Select
            size="xs"
            value={statusFilter}
            onChange={(v) => setStatusFilter((v as StatusFilter) ?? 'all')}
            data={[
              { value: 'all', label: 'Tất cả' },
              { value: 'up', label: 'Up' },
              { value: 'down', label: 'Down' },
              { value: 'pending', label: 'Pending' },
              { value: 'pause', label: 'Pause' },
            ]}
          />
        </Group>
        <TextInput
          size="xs"
          placeholder="Tìm kiếm..."
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
        />
      </div>

      <div className="flex-1 overflow-y-auto">
        {filtered.map((monitor) => {
          const hb = monitor.latest_heartbeat;
          const uptime =
            monitor.uptime_percent != null
              ? `${monitor.uptime_percent}%`
              : '—';
          const cache = heartbeatCache[monitor.id] ?? (hb ? [hb] : []);
          const segments = buildHeartbeatSegments(
            cache,
            48,
            monitor.interval,
            now,
            monitor.active,
            monitor.retry_interval,
          );
          const isSelected = selectedId === monitor.id;

          return (
            <Link
              key={monitor.id}
              to={`/dashboard/${monitor.id}`}
              className={`block border-b border-gray-800/60 px-4 py-3 transition-colors hover:bg-[#252830] ${
                isSelected ? 'bg-[#2d333b] border-l-2 border-l-green-500' : ''
              } ${!monitor.active ? 'opacity-60' : ''}`}
            >
              <Group gap="xs" wrap="nowrap" mb={6}>
                <Text
                  size="xs"
                  fw={600}
                  className="shrink-0 rounded bg-emerald-600/20 px-1.5 py-0.5 text-emerald-400"
                >
                  {uptime}
                </Text>
                <Text size="sm" fw={500} lineClamp={1} className="flex-1">
                  {monitor.name}
                </Text>
              </Group>
              <UptimeBar segments={segments} height={6} />
            </Link>
          );
        })}
      </div>
    </aside>
  );
}
