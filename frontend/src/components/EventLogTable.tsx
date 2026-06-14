import { Button, Table, Text } from '@mantine/core';
import { Link } from 'react-router-dom';
import { formatTime } from '../lib/format.js';
import type { MonitorEvent } from '../types/monitor.js';
import { StatusBadge } from './StatusBadge.js';

interface EventLogTableProps {
  events: MonitorEvent[];
  onClear?: () => void;
  filterMonitorId?: number;
}

export function EventLogTable({
  events,
  onClear,
  filterMonitorId,
}: EventLogTableProps) {
  const rows = filterMonitorId
    ? events.filter((e) => e.monitorId === filterMonitorId)
    : events;

  return (
    <div>
      {onClear && (
        <div className="mb-3 flex justify-end">
          <Button variant="outline" color="red" size="xs" onClick={onClear}>
            Xóa tất cả sự kiện
          </Button>
        </div>
      )}

      {rows.length === 0 ? (
        <Text c="dimmed" ta="center" py="xl">
          Chưa có sự kiện
        </Text>
      ) : (
        <Table striped highlightOnHover withTableBorder={false}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Tên</Table.Th>
              <Table.Th>Trạng thái</Table.Th>
              <Table.Th>Thời gian</Table.Th>
              <Table.Th>Thông báo</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.map((evt) => (
              <Table.Tr key={evt.id}>
                <Table.Td>
                  <Link
                    to={`/dashboard/${evt.monitorId}`}
                    className="text-emerald-400 hover:underline"
                  >
                    {evt.monitorName}
                  </Link>
                </Table.Td>
                <Table.Td>
                  <StatusBadge status={evt.status} />
                </Table.Td>
                <Table.Td>
                  <Text size="sm" c="dimmed">
                    {formatTime(evt.time)}
                  </Text>
                </Table.Td>
                <Table.Td>
                  <Text size="sm" lineClamp={1}>
                    {evt.msg || '—'}
                  </Text>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </div>
  );
}
