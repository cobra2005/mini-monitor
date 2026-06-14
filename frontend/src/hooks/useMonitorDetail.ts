import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchHeartbeats, fetchStats } from '../lib/api.js';
import { heartbeatFromEvent, prependHeartbeat } from '../lib/heartbeats.js';
import { getSocket } from '../lib/socket.js';
import {
  avgPingInWindow,
  calculateUptimeStats,
} from '../lib/uptime.js';
import type { Heartbeat, HeartbeatEvent, UptimeStatsResponse } from '../types/monitor.js';

const STATS_REFETCH_DEBOUNCE_MS = 400;

export function useMonitorDetail(monitorId: number) {
  const [heartbeats, setHeartbeats] = useState<Heartbeat[]>([]);
  const [longTermStats, setLongTermStats] = useState<
    Pick<UptimeStatsResponse, '30d' | '1y'>
  >({
    '30d': null,
    '1y': null,
  });
  const [loading, setLoading] = useState(true);
  const statsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refetchLongTermStats = useCallback(async () => {
    try {
      const [s30d, s1y] = await Promise.all([
        fetchStats(monitorId, 24 * 30),
        fetchStats(monitorId, 24 * 365),
      ]);
      setLongTermStats({ '30d': s30d, '1y': s1y });
    } catch (error) {
      console.error(error);
    }
  }, [monitorId]);

  const scheduleLongTermStatsRefetch = useCallback(() => {
    if (statsTimerRef.current) clearTimeout(statsTimerRef.current);
    statsTimerRef.current = setTimeout(() => {
      void refetchLongTermStats();
    }, STATS_REFETCH_DEBOUNCE_MS);
  }, [refetchLongTermStats]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    Promise.all([
      fetchHeartbeats(monitorId, { hours: 48 }),
      fetchStats(monitorId, 24 * 30),
      fetchStats(monitorId, 24 * 365),
    ])
      .then(([hb, s30d, s1y]) => {
        if (!cancelled) {
          setHeartbeats(hb);
          setLongTermStats({ '30d': s30d, '1y': s1y });
        }
      })
      .catch(console.error)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [monitorId]);

  useEffect(() => {
    const socket = getSocket();
    const onHeartbeat = (event: HeartbeatEvent) => {
      if (event.monitorID !== monitorId) return;
      setHeartbeats((prev) =>
        prependHeartbeat(prev, heartbeatFromEvent(event)),
      );
      scheduleLongTermStatsRefetch();
    };

    socket.on('heartbeat', onHeartbeat);
    return () => {
      socket.off('heartbeat', onHeartbeat);
      if (statsTimerRef.current) clearTimeout(statsTimerRef.current);
    };
  }, [monitorId, scheduleLongTermStatsRefetch]);

  const stats = useMemo<UptimeStatsResponse>(
    () => ({
      '24h': calculateUptimeStats(heartbeats, 24),
      '30d': longTermStats['30d'],
      '1y': longTermStats['1y'],
    }),
    [heartbeats, longTermStats],
  );

  const avgResponse24h = useMemo(
    () => avgPingInWindow(heartbeats, 24),
    [heartbeats],
  );

  return { heartbeats, stats, avgResponse24h, loading };
}
