import { Badge, Group, Text } from '@mantine/core';
import { Link, useLocation } from 'react-router-dom';

interface TopBarProps {
  socketStatus: string;
}

export function TopBar({ socketStatus }: TopBarProps) {
  const location = useLocation();
  const onDashboard = location.pathname.startsWith('/dashboard');

  const socketColor =
    socketStatus === 'connected'
      ? 'green'
      : socketStatus === 'disconnected'
        ? 'red'
        : 'yellow';

  return (
    <header className="flex h-14 items-center justify-between border-b border-gray-800 bg-[#161b22] px-4">
      <Group gap="sm">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-sm font-bold text-white">
          M
        </div>
        <Text fw={700} size="lg">
          Mini Monitor
        </Text>
      </Group>

      <Group gap="md">
        <Badge color={socketColor} variant="dot" size="sm">
          {socketStatus}
        </Badge>
        <Link
          to="/dashboard"
          className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
            onDashboard
              ? 'bg-emerald-600 text-white'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          Dashboard
        </Link>
      </Group>
    </header>
  );
}
