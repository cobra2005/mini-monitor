import type { Heartbeat, HeartbeatEvent } from '../types/monitor.js';

export function heartbeatFromEvent(event: HeartbeatEvent): Heartbeat {
  return {
    monitor_id: event.monitorID,
    status: event.status,
    time: event.time,
    msg: event.msg,
    ping: event.ping,
    retries: event.retries,
  };
}

export function prependHeartbeat(
  list: Heartbeat[],
  incoming: Heartbeat,
): Heartbeat[] {
  if (list.some((hb) => hb.time === incoming.time)) return list;
  return [incoming, ...list];
}
