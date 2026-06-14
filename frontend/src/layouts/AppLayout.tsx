import { useCallback, useEffect, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { notifications } from '@mantine/notifications';
import { MonitorFormModal } from '../components/MonitorFormModal.js';
import { Sidebar } from '../components/Sidebar.js';
import { TopBar } from '../components/TopBar.js';
import { useMonitorContext } from '../contexts/MonitorContext.js';
import { fetchHeartbeats, createMonitor, updateMonitor } from '../lib/api.js';
import { heartbeatFromEvent, prependHeartbeat } from '../lib/heartbeats.js';
import { getSocket } from '../lib/socket.js';
import type { Heartbeat, HeartbeatEvent, Monitor, MonitorFormValues } from '../types/monitor.js';

export function AppLayout() {
  const { monitors, socketStatus } = useMonitorContext();
  const [formMonitor, setFormMonitor] = useState<Monitor | null | undefined>(
    undefined,
  );
  const [heartbeatCache, setHeartbeatCache] = useState<
    Record<number, Heartbeat[]>
  >({});
  const navigate = useNavigate();

  useEffect(() => {
    for (const m of monitors) {
      if (heartbeatCache[m.id]) continue;
      fetchHeartbeats(m.id, { hours: 48 })
        .then((hb) =>
          setHeartbeatCache((prev) => ({ ...prev, [m.id]: hb })),
        )
        .catch(() => {});
    }
  }, [monitors]);

  useEffect(() => {
    const socket = getSocket();
    const onHeartbeat = (event: HeartbeatEvent) => {
      const incoming = heartbeatFromEvent(event);
      setHeartbeatCache((prev) => ({
        ...prev,
        [event.monitorID]: prependHeartbeat(
          prev[event.monitorID] ?? [],
          incoming,
        ),
      }));
    };

    socket.on('heartbeat', onHeartbeat);
    return () => {
      socket.off('heartbeat', onHeartbeat);
    };
  }, []);

  const notifyError = (error: unknown) => {
    const message = error instanceof Error ? error.message : 'Lỗi';
    notifications.show({ title: 'Lỗi', message, color: 'red' });
  };

  const handleFormSubmit = useCallback(
    async (values: MonitorFormValues, id?: number) => {
      const body: Record<string, unknown> = {
        name: values.name,
        type: values.type,
        interval: values.interval,
        timeout: values.timeout,
        alert_email: values.alert_email.trim() || null,
      };

      if (values.type === 'web' || values.type === 'app') {
        body.url = values.url;
        body.method = values.method;
      } else {
        body.database_connection_string = values.database_connection_string;
        if (values.database_query.trim()) {
          body.database_query = values.database_query;
        }
      }

      try {
        if (id) {
          await updateMonitor(id, body);
          notifications.show({
            title: 'Đã cập nhật',
            message: values.name,
            color: 'green',
          });
        } else {
          const created = await createMonitor(body);
          notifications.show({
            title: 'Đã tạo monitor',
            message: values.name,
            color: 'green',
          });
          navigate(`/dashboard/${created.id}`);
        }
      } catch (error) {
        notifyError(error);
        throw error;
      }
    },
    [navigate],
  );

  return (
    <div className="flex h-screen flex-col bg-[#0d1117]">
      <TopBar socketStatus={socketStatus} />
      <div className="flex min-h-0 flex-1">
        <Sidebar
          monitors={monitors}
          onAddMonitor={() => setFormMonitor(null)}
          heartbeatCache={heartbeatCache}
        />
        <main className="flex-1 overflow-y-auto">
          <Outlet context={{ onEdit: setFormMonitor }} />
        </main>
      </div>

      <MonitorFormModal
        opened={formMonitor !== undefined}
        monitor={formMonitor ?? null}
        onClose={() => setFormMonitor(undefined)}
        onSubmit={handleFormSubmit}
      />
    </div>
  );
}
