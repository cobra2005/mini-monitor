import { useCallback, useEffect, useState } from 'react';
import { fetchMonitors } from '../lib/api.js';
import { buildInitialEvents, eventFromSocket } from '../lib/events.js';
import { getSocket } from '../lib/socket.js';
import type { HeartbeatEvent, Monitor, MonitorEvent } from '../types/monitor.js';

export type SocketStatus = 'connecting' | 'connected' | 'disconnected';

const MAX_EVENTS = 100;

export function useMonitors() {
  const [monitors, setMonitors] = useState<Monitor[]>([]);
  const [events, setEvents] = useState<MonitorEvent[]>([]);
  const [socketStatus, setSocketStatus] = useState<SocketStatus>('connecting');
  const [loading, setLoading] = useState(true);

  const applyHeartbeat = useCallback((event: HeartbeatEvent) => {
    setMonitors((prev) => {
      const updated = prev.map((monitor) => {
        if (monitor.id !== event.monitorID) return monitor;

        return {
          ...monitor,
          latest_heartbeat: {
            monitor_id: event.monitorID,
            status: event.status,
            time: event.time,
            msg: event.msg,
            ping: event.ping,
            retries: event.retries,
          },
          uptime_percent: event.uptime_percent,
        };
      });

      const newEvent = eventFromSocket(updated, event);
      if (newEvent) {
        setEvents((evts) =>
          [newEvent, ...evts.filter((e) => e.id !== newEvent.id)].slice(
            0,
            MAX_EVENTS,
          ),
        );
      }

      return updated;
    });
  }, []);

  const clearEvents = useCallback(() => setEvents([]), []);

  useEffect(() => {
    let cancelled = false;

    fetchMonitors()
      .then((list) => {
        if (!cancelled) {
          setMonitors(list);
          setEvents(buildInitialEvents(list));
        }
      })
      .catch(console.error)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => setSocketStatus('connected');
    const onDisconnect = () => setSocketStatus('disconnected');
    const onMonitorList = (list: Monitor[]) => {
      setMonitors(list);
      setEvents((prev) => {
        const initial = buildInitialEvents(list);
        const merged = [...prev];
        for (const evt of initial) {
          if (!merged.some((e) => e.id === evt.id)) merged.push(evt);
        }
        return merged
          .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
          .slice(0, MAX_EVENTS);
      });
    };
    const onHeartbeat = (event: HeartbeatEvent) => applyHeartbeat(event);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('monitorList', onMonitorList);
    socket.on('heartbeat', onHeartbeat);

    if (socket.connected) onConnect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('monitorList', onMonitorList);
      socket.off('heartbeat', onHeartbeat);
    };
  }, [applyHeartbeat]);

  return { monitors, events, clearEvents, socketStatus, loading };
}
