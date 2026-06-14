import { Badge, Text } from '@mantine/core';
import { STATUS_LABELS, statusColor } from '../lib/format.js';

interface StatusBadgeProps {
  status: number | null | undefined;
  size?: 'sm' | 'md' | 'lg';
}

export function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const label = status != null ? (STATUS_LABELS[status] ?? '—') : '—';

  if (size === 'lg') {
    const color = statusColor(status);
    const bg =
      color === 'green'
        ? 'bg-emerald-500'
        : color === 'red'
          ? 'bg-red-500'
          : color === 'yellow'
            ? 'bg-amber-500'
            : 'bg-gray-600';

    return (
      <div
        className={`flex h-28 w-28 items-center justify-center rounded-full ${bg} shadow-lg`}
      >
        <Text fw={700} size="xl" c="white">
          {label}
        </Text>
      </div>
    );
  }

  return (
    <Badge color={statusColor(status)} variant="light" size={size}>
      {label}
    </Badge>
  );
}
