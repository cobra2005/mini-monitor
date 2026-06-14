import { useEffect } from 'react';
import {
  Button,
  Group,
  Modal,
  NumberInput,
  Select,
  Stack,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { createMonitorSchema } from '../schemas/index.js';
import type { Monitor, MonitorFormValues } from '../types/monitor.js';

interface MonitorFormModalProps {
  opened: boolean;
  monitor: Monitor | null;
  onClose: () => void;
  onSubmit: (values: MonitorFormValues, id?: number) => Promise<void>;
}

const defaultValues: MonitorFormValues = {
  name: '',
  type: 'web',
  url: '',
  method: 'GET',
  database_connection_string: '',
  database_query: '',
  interval: 60,
  timeout: 30,
  alert_email: '',
};

export function MonitorFormModal({
  opened,
  monitor,
  onClose,
  onSubmit,
}: MonitorFormModalProps) {
  const form = useForm<MonitorFormValues>({
    initialValues: defaultValues,
    validate: {
      name: (value) => (value.trim() ? null : 'Tên là bắt buộc'),
      interval: (value) => (value >= 10 ? null : 'Tối thiểu 10 giây'),
      timeout: (value) => (value >= 5 ? null : 'Tối thiểu 5 giây'),
      alert_email: (value) => {
        const trimmed = value.trim();
        if (!trimmed) return null;
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)
          ? null
          : 'Email không hợp lệ';
      },
    },
  });

  useEffect(() => {
    if (!opened) return;

    if (monitor) {
      form.setValues({
        name: monitor.name,
        type: monitor.type,
        url: monitor.url ?? '',
        method: monitor.method ?? 'GET',
        database_connection_string: monitor.database_connection_string ?? '',
        database_query: monitor.database_query ?? '',
        interval: monitor.interval,
        timeout: monitor.timeout,
        alert_email: monitor.alert_email ?? '',
      });
    } else {
      form.setValues(defaultValues);
    }
    form.clearErrors();
  }, [opened, monitor]);

  const isPostgres = form.values.type === 'postgres';

  const handleSubmit = form.onSubmit(async (values) => {
    const body: Record<string, unknown> = {
      name: values.name,
      type: values.type,
      interval: values.interval,
      timeout: values.timeout,
      alert_email: values.alert_email.trim() || null,
    };

    if (values.type === 'web' || values.type === 'app') {
      body.url = values.url;
      body.method = values.method;
    } else {
      body.database_connection_string = values.database_connection_string;
      if (values.database_query.trim()) {
        body.database_query = values.database_query;
      }
    }

    const result = createMonitorSchema.safeParse(body);
    if (!result.success) {
      const message = result.error.issues.map((i) => i.message).join('; ');
      form.setErrors({ name: message });
      return;
    }

    await onSubmit(values, monitor?.id);
    onClose();
  });

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={monitor ? 'Sửa monitor' : 'Thêm monitor'}
      size="md"
    >
      <form onSubmit={handleSubmit}>
        <Stack gap="md">
          <TextInput label="Tên" required {...form.getInputProps('name')} />

          <Select
            label="Loại"
            required
            data={[
              { value: 'web', label: 'Web' },
              { value: 'app', label: 'App (Health endpoint)' },
              { value: 'postgres', label: 'PostgreSQL' },
            ]}
            {...form.getInputProps('type')}
          />

          {!isPostgres && (
            <>
              <TextInput
                label="URL"
                required
                placeholder={
                  form.values.type === 'app'
                    ? 'https://api.example.com/health'
                    : 'https://example.com'
                }
                {...form.getInputProps('url')}
              />
              <Select
                label="Method"
                data={[
                  { value: 'GET', label: 'GET' },
                  { value: 'HEAD', label: 'HEAD' },
                ]}
                {...form.getInputProps('method')}
              />
            </>
          )}

          {isPostgres && (
            <>
              <TextInput
                label="Connection string"
                required
                placeholder="postgres://user:pass@host:5432/db"
                {...form.getInputProps('database_connection_string')}
              />
              <TextInput
                label="Query (tùy chọn)"
                placeholder="SELECT 1"
                {...form.getInputProps('database_query')}
              />
            </>
          )}

          <NumberInput
            label="Interval (giây)"
            required
            min={10}
            {...form.getInputProps('interval')}
          />

          <NumberInput
            label="Timeout (giây)"
            required
            min={5}
            {...form.getInputProps('timeout')}
          />

          <TextInput
            label="Email nhận cảnh báo"
            placeholder="admin@example.com"
            description="Gửi email khi monitor chuyển sang trạng thái DOWN (để trống nếu không cần)"
            {...form.getInputProps('alert_email')}
          />

          <Group justify="flex-end" mt="md">
            <Button variant="subtle" onClick={onClose} type="button">
              Hủy
            </Button>
            <Button type="submit">Lưu</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
