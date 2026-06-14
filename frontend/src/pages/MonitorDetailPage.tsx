import { useCallback, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Group, Loader, Paper, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { EventLogTable } from '../components/EventLogTable.js';
import { ResponseTimeChart } from '../components/ResponseTimeChart.js';
import { StatusBadge } from '../components/StatusBadge.js';
import { UptimeBar } from '../components/UptimeBar.js';
import { useMonitorContext } from '../contexts/MonitorContext.js';
import { useMonitorDetail } from '../hooks/useMonitorDetail.js';
import { useNow } from '../hooks/useNow.js';
import {
  deleteMonitor,
  pauseMonitor,
  resumeMonitor,
} from '../lib/api.js';
import { getMonitorTarget } from '../lib/format.js';
import { buildHeartbeatSegments } from '../lib/uptime.js';

interface MonitorDetailPageProps {
  onEdit: (monitor: import('../types/monitor.js').Monitor) => void;
}

export function MonitorDetailPage({ onEdit }: MonitorDetailPageProps) {
  const { id } = useParams();
  const navigate = useNavigate();
  const monitorId = Number(id);
  const { monitors, events } = useMonitorContext();
  const monitor = monitors.find((m) => m.id === monitorId);
  const liveNow = useNow(1000, monitor?.active ?? true);
  const { heartbeats, stats, avgResponse24h, loading } = useMonitorDetail(monitorId);

  const timelineNow = useMemo(() => {
    if (monitor?.active) return liveNow;
    const latest = heartbeats[0] ?? monitor?.latest_heartbeat;
    return latest ? new Date(latest.time).getTime() : liveNow;
  }, [monitor?.active, monitor?.latest_heartbeat, heartbeats, liveNow]);

  const notifyError = (error: unknown) => {
    const message = error instanceof Error ? error.message : 'Lỗi';
    notifications.show({ title: 'Lỗi', message, color: 'red' });
  };

  const handlePauseResume = useCallback(async () => {
    if (!monitor) return;
    try {
      if (monitor.active) {
        await pauseMonitor(monitor.id);
      } else {
        await resumeMonitor(monitor.id);
      }
    } catch (e) {
      notifyError(e);
    }
  }, [monitor]);

  const handleDelete = useCallback(async () => {
    if (!monitor || !confirm('Xóa monitor này?')) return;
    try {
      await deleteMonitor(monitor.id);
      navigate('/dashboard');
    } catch (e) {
      notifyError(e);
    }
  }, [monitor, navigate]);

  if (!monitor) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        Không tìm thấy monitor
      </Text>
    );
  }

  const hb = monitor.latest_heartbeat;
  const segments = buildHeartbeatSegments(
    heartbeats,
    48,
    monitor.interval,
    timelineNow,
    monitor.active,
    monitor.retry_interval,
  );
  const target = getMonitorTarget(monitor);

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Title order={2}>{monitor.name}</Title>
          <Text size="sm" c="green.4" mt={4} className="font-mono">
            {target}
          </Text>
        </div>
        <Group gap="xs">
          <Button variant="default" size="sm" onClick={handlePauseResume}>
            {monitor.active ? 'Tạm dừng' : 'Tiếp tục'}
          </Button>
          <Button variant="default" size="sm" onClick={() => onEdit(monitor)}>
            Sửa
          </Button>
          <Button variant="outline" color="red" size="sm" onClick={handleDelete}>
            Xóa
          </Button>
        </Group>
      </div>

      {/* Uptime bar + status circle */}
      <Paper p="lg" radius="md" className="bg-[#1a1d21]">
        <div className="flex flex-wrap items-center gap-8">
          <div className="min-w-0 flex-1">
            <UptimeBar segments={segments} height={32} showLabels hoursLabel="48h" />
            <Text size="sm" c="dimmed" mt="md">
              Kiểm tra mỗi {monitor.interval} giây
              {monitor.interval >= 60
                ? ` (${Math.round(monitor.interval / 60)} phút)`
                : ''}
            </Text>
          </div>
          <StatusBadge status={hb?.status} size="lg" />
        </div>
      </Paper>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {[
          {
            label: 'Response (hiện tại)',
            value: hb?.ping != null ? `${Math.round(hb.ping)} ms` : '—',
          },
          {
            label: 'Avg. Response (24h)',
            value: avgResponse24h != null ? `${avgResponse24h} ms` : '—',
          },
          {
            label: 'Uptime (24h)',
            value:
              stats['24h']?.uptime_percent != null
                ? `${stats['24h'].uptime_percent}%`
                : '—',
          },
          {
            label: 'Uptime (30 ngày)',
            value:
              stats['30d']?.uptime_percent != null
                ? `${stats['30d'].uptime_percent}%`
                : '—',
          },
          {
            label: 'Uptime (1 năm)',
            value:
              stats['1y']?.uptime_percent != null
                ? `${stats['1y'].uptime_percent}%`
                : '—',
          },
        ].map((s) => (
          <Paper key={s.label} p="md" radius="md" className="bg-[#1a1d21] text-center">
            <Text size="xs" c="dimmed" mb={4}>
              {s.label}
            </Text>
            <Text fw={700} size="lg">
              {loading ? '...' : s.value}
            </Text>
          </Paper>
        ))}
      </div>

      {/* Response chart */}
      <Paper p="lg" radius="md" className="bg-[#1a1d21]">
        {loading ? (
          <Group justify="center" py="xl">
            <Loader size="sm" />
          </Group>
        ) : (
          <ResponseTimeChart
            heartbeats={heartbeats}
            interval={monitor?.interval}
            retryInterval={monitor?.retry_interval}
            active={monitor.active}
            now={timelineNow}
          />
        )}
      </Paper>

      {/* Event log for this monitor */}
      <div>
        <Text fw={700} size="lg" mb="md">
          Nhật ký sự kiện
        </Text>
        <EventLogTable events={events} filterMonitorId={monitorId} />
      </div>
    </div>
  );
}
