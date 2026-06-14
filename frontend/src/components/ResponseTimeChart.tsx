import { Select, Text } from '@mantine/core';
import { useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  buildResponseTimeChartData,
  buildStatusBands,
  chartTimeDomain,
  CHART_STATUS_COLORS,
  type ChartPoint,
  type StatusBand,
} from '../lib/chart.js';
import type { Heartbeat } from '../types/monitor.js';
import type { SegmentStatus } from '../lib/uptime.js';

const BAND_RENDER_ORDER: SegmentStatus[] = [
  'paused',
  'up',
  'pending',
  'down',
];

const BAND_LABELS: Record<SegmentStatus, string> = {
  up: 'Up',
  down: 'Down',
  pending: 'Pending',
  paused: 'Paused',
  empty: '',
};

type ChartBandStatus = Exclude<SegmentStatus, 'empty'>;

function isChartBandStatus(status: SegmentStatus): status is ChartBandStatus {
  return status !== 'empty';
}

function bandColors(status: ChartBandStatus) {
  return CHART_STATUS_COLORS[status];
}

interface ResponseTimeChartProps {
  heartbeats: Heartbeat[];
  interval?: number;
  retryInterval?: number;
  active?: boolean;
  now?: number;
}

function formatAxisTime(ms: number) {
  return new Date(ms).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatTooltipTime(ms: number) {
  return new Date(ms).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ResponseTimeChart({
  heartbeats,
  interval = 60,
  retryInterval = interval,
  active = true,
  now = Date.now(),
}: ResponseTimeChartProps) {
  const [range, setRange] = useState('24');
  const hours = Number(range);

  const chartData = useMemo(
    () =>
      buildResponseTimeChartData(
        heartbeats,
        hours,
        interval,
        active,
        retryInterval,
        now,
      ),
    [heartbeats, hours, interval, active, retryInterval, now],
  );

  const statusBands = useMemo(
    () =>
      buildStatusBands(
        heartbeats,
        hours,
        interval,
        active,
        retryInterval,
        now,
      ),
    [heartbeats, hours, interval, active, retryInterval, now],
  );

  const timeDomain = useMemo(
    () => chartTimeDomain(heartbeats, hours, now),
    [heartbeats, hours, now],
  );

  const sortedBands = useMemo(
    () =>
      [...statusBands].sort(
        (a, b) =>
          BAND_RENDER_ORDER.indexOf(a.status) -
          BAND_RENDER_ORDER.indexOf(b.status),
      ),
    [statusBands],
  );

  const maxPing = useMemo(() => {
    const pings = chartData
      .map((d) => d.ping)
      .filter((p): p is number => p != null);
    return pings.length > 0 ? Math.ceil(Math.max(...pings) * 1.15) : 100;
  }, [chartData]);

  if (chartData.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        Chưa đủ dữ liệu response time
      </Text>
    );
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <Text fw={600}>Response time</Text>
        <Select
          size="xs"
          w={80}
          value={range}
          onChange={(v) => setRange(v ?? '24')}
          data={[
            { value: '1', label: '1h' },
            { value: '6', label: '6h' },
            { value: '24', label: '24h' },
          ]}
        />
      </div>

      <ResponsiveContainer width="100%" height={220}>
        <ComposedChart
          data={chartData}
          margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
        >
          <CartesianGrid stroke="#2d333b" strokeDasharray="3 3" />
          <XAxis
            dataKey="timeMs"
            type="number"
            domain={timeDomain}
            tickFormatter={formatAxisTime}
            stroke="#8b949e"
            tick={{ fill: '#8b949e', fontSize: 11 }}
          />
          <YAxis
            domain={[0, maxPing]}
            stroke="#8b949e"
            tick={{ fill: '#8b949e', fontSize: 11 }}
            width={48}
            tickFormatter={(v) => `${v}`}
            label={{
              value: 'ms',
              position: 'insideTopLeft',
              offset: 0,
              fill: '#8b949e',
              fontSize: 11,
            }}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const point = payload[0].payload as ChartPoint;
              const band = sortedBands.findLast(
                (b) =>
                  point.timeMs >= b.startMs && point.timeMs < b.endMs,
              );

              return (
                <div className="rounded border border-[#373e47] bg-[#161b22] px-3 py-2 text-xs shadow-md">
                  <div className="text-[#8b949e]">
                    {formatTooltipTime(point.timeMs)}
                  </div>
                  {band && band.status !== 'up' && isChartBandStatus(band.status) ? (
                    <div
                      style={{
                        color: bandColors(band.status).fill,
                      }}
                    >
                      {BAND_LABELS[band.status]}
                    </div>
                  ) : point.ping != null ? (
                    <div style={{ color: CHART_STATUS_COLORS.upLine }}>
                      {point.ping} ms
                    </div>
                  ) : band?.status === 'up' ? (
                    <div style={{ color: CHART_STATUS_COLORS.upLine }}>Up</div>
                  ) : null}
                </div>
              );
            }}
          />

          {sortedBands
            .filter((band): band is StatusBand & { status: ChartBandStatus } =>
              isChartBandStatus(band.status),
            )
            .map((band, index) => {
            const colors = bandColors(band.status);
            return (
              <ReferenceArea
                key={`${band.status}-${band.startMs}-${index}`}
                x1={band.startMs}
                x2={band.endMs}
                y1={0}
                y2={maxPing}
                fill={colors.fill}
                fillOpacity={colors.opacity}
                strokeOpacity={0}
                ifOverflow="extendDomain"
              />
            );
          })}

          <Area
            type="monotone"
            dataKey="ping"
            stroke={CHART_STATUS_COLORS.upLine}
            fill={CHART_STATUS_COLORS.upLine}
            fillOpacity={0.35}
            strokeWidth={2}
            connectNulls={false}
            dot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>

      <div className="mt-2 flex flex-wrap gap-4 text-xs text-[#8b949e]">
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block h-2 w-3 rounded-sm"
            style={{ backgroundColor: CHART_STATUS_COLORS.upLine }}
          />
          Up
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block h-2 w-3 rounded-sm"
            style={{ backgroundColor: CHART_STATUS_COLORS.pending.fill }}
          />
          Pending
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block h-2 w-3 rounded-sm"
            style={{ backgroundColor: CHART_STATUS_COLORS.down.fill }}
          />
          Down
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block h-2 w-3 rounded-sm"
            style={{ backgroundColor: CHART_STATUS_COLORS.paused.fill }}
          />
          Paused
        </span>
      </div>
    </div>
  );
}
