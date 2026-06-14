import { Text } from '@mantine/core';
import { useOutletContext } from 'react-router-dom';
import { EventLogTable } from '../components/EventLogTable.js';
import { QuickStats } from '../components/QuickStats.js';
import { useMonitorContext } from '../contexts/MonitorContext.js';
import { MonitorDetailPage } from './MonitorDetailPage.js';
import type { Monitor } from '../types/monitor.js';

export function DashboardPage() {
  const { monitors, events, clearEvents, loading } = useMonitorContext();

  if (loading) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        Đang tải...
      </Text>
    );
  }

  return (
    <div className="space-y-8 p-6">
      <QuickStats monitors={monitors} />
      <div>
        <Text fw={700} size="xl" mb="md">
          Nhật ký sự kiện
        </Text>
        <EventLogTable events={events} onClear={clearEvents} />
      </div>
    </div>
  );
}

export function MonitorDetailRoute() {
  const { onEdit } = useOutletContext<{ onEdit: (m: Monitor) => void }>();
  return <MonitorDetailPage onEdit={onEdit} />;
}
