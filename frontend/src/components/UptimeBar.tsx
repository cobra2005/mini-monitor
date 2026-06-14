import type { UptimeSegment } from '../lib/uptime.js';
import { segmentColor } from '../lib/uptime.js';

interface UptimeBarProps {
  segments: UptimeSegment[];
  height?: number;
  showLabels?: boolean;
  hoursLabel?: string;
}

const STATUS_LABELS: Record<UptimeSegment['status'], string> = {
  up: 'Up',
  down: 'Down',
  pending: 'Pending',
  paused: 'Paused',
  empty: 'Không có dữ liệu',
};

function formatSegmentTime(ms: number) {
  return new Date(ms).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function segmentTitle(seg: UptimeSegment) {
  const status = STATUS_LABELS[seg.status];
  const ping =
    seg.ping != null && seg.status === 'up' ? ` — ${Math.round(seg.ping)} ms` : '';
  return `${formatSegmentTime(seg.startMs)} → ${formatSegmentTime(seg.endMs)}: ${status}${ping}`;
}

export function UptimeBar({
  segments,
  height = 8,
  showLabels = false,
  hoursLabel = '48h',
}: UptimeBarProps) {
  if (segments.length === 0) {
    return (
      <div
        className="w-full rounded-sm bg-[#2d333b]"
        style={{ height }}
        title="Chưa có heartbeat"
      />
    );
  }

  const lastIndex = segments.length - 1;

  return (
    <div className="w-full">
      <div
        className="flex w-full gap-px overflow-hidden rounded-sm"
        style={{ height }}
      >
        {segments.map((seg, i) => (
          <div
            key={`${seg.startMs}-${i}`}
            className={`min-w-0 shrink-0 transition-[width,background-color] duration-300 ${
              i === lastIndex ? 'opacity-100' : ''
            }`}
            style={{
              backgroundColor: segmentColor(seg.status),
              width: `${seg.widthPercent}%`,
            }}
            title={segmentTitle(seg)}
          />
        ))}
      </div>
      {showLabels && (
        <div className="mt-1 flex justify-between text-xs text-gray-500">
          <span>{hoursLabel}</span>
          <span>now</span>
        </div>
      )}
    </div>
  );
}
