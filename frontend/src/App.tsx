import { useEffect, useState } from 'react';
import { Badge, Button, Card, Group, Stack, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { fetchHealth } from './lib/api';
import { getSocket } from './lib/socket';

type SocketStatus = 'connecting' | 'connected' | 'disconnected';

export default function App() {
  const [socketStatus, setSocketStatus] = useState<SocketStatus>('connecting');
  const [healthStatus, setHealthStatus] = useState<string | null>(null);
  const [lastHeartbeat, setLastHeartbeat] = useState<string | null>(null);

  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => setSocketStatus('connected');
    const onDisconnect = () => setSocketStatus('disconnected');
    const onHeartbeat = (payload: { msg?: string }) => {
      setLastHeartbeat(payload.msg ?? 'Nhận heartbeat');
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('heartbeat', onHeartbeat);

    if (socket.connected) {
      onConnect();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('heartbeat', onHeartbeat);
    };
  }, []);

  const handleHealthCheck = async () => {
    try {
      const result = await fetchHealth();
      setHealthStatus(result.status);
      notifications.show({
        title: 'API Health',
        message: `Backend trả về: ${result.status}`,
        color: 'green',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      setHealthStatus('error');
      notifications.show({
        title: 'API Health',
        message,
        color: 'red',
      });
    }
  };

  const socketColor =
    socketStatus === 'connected'
      ? 'green'
      : socketStatus === 'connecting'
        ? 'yellow'
        : 'red';

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6">
      <Card shadow="sm" padding="xl" radius="md" withBorder className="w-full max-w-xl">
        <Stack gap="md">
          <Title order={2}>Mini Monitor</Title>
          <Text size="sm" c="dimmed">
            Khung frontend React 19 + Mantine v9 + Tailwind v4
          </Text>

          <Group gap="sm" className="flex flex-wrap gap-4 text-sm">
            <Badge color={socketColor} variant="light">
              Socket.IO: {socketStatus}
            </Badge>
            {healthStatus && (
              <Badge color={healthStatus === 'ok' ? 'green' : 'red'} variant="light">
                API: {healthStatus}
              </Badge>
            )}
          </Group>

          {lastHeartbeat && (
            <Text size="sm" className="text-slate-400">
              Heartbeat gần nhất: {lastHeartbeat}
            </Text>
          )}

          <Button onClick={handleHealthCheck}>Kiểm tra GET /api/health</Button>
        </Stack>
      </Card>
    </div>
  );
}
