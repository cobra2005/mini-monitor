import type { HeartbeatEvent, Monitor, MonitorEvent } from '../types/monitor.js';

export function heartbeatToEvent(
  monitor: Monitor,
  hb: { status: number; time: string; msg: string | null },
): MonitorEvent {
  return {
    id: `${monitor.id}-${hb.time}`,
    monitorId: monitor.id,
    monitorName: monitor.name,
    status: hb.status,
    time: hb.time,
    msg: hb.msg,
  };
}

export function buildInitialEvents(monitors: Monitor[]): MonitorEvent[] {
  return monitors
    .filter((m) => m.latest_heartbeat)
    .map((m) => heartbeatToEvent(m, m.latest_heartbeat!))
    .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
}

export function eventFromSocket(
  monitors: Monitor[],
  event: HeartbeatEvent,
): MonitorEvent | null {
  const monitor = monitors.find((m) => m.id === event.monitorID);
  if (!monitor) return null;
  return {
    id: `${event.monitorID}-${event.time}`,
    monitorId: event.monitorID,
    monitorName: monitor.name,
    status: event.status,
    time: event.time,
    msg: event.msg,
  };
}
