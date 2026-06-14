import { z } from 'zod';

export const monitorTypeSchema = z.enum(['web', 'app', 'postgres']);

export const createMonitorSchema = z
  .object({
    name: z.string().min(1, 'Tên monitor là bắt buộc'),
    type: monitorTypeSchema,
    url: z.string().optional(),
    method: z.string().default('GET'),
    interval: z.number().int().positive().default(60),
    timeout: z.number().int().positive().default(30),
    max_retries: z.number().int().min(0).default(1),
    retry_interval: z.number().int().positive().default(60),
    database_connection_string: z.string().optional(),
    database_query: z.string().optional(),
    active: z.boolean().default(true),
    alert_email: z
      .string()
      .trim()
      .email('Email không hợp lệ')
      .optional()
      .or(z.literal('')),
  })
  .superRefine((data, ctx) => {
    if ((data.type === 'web' || data.type === 'app') && !data.url) {
      ctx.addIssue({
        code: 'custom',
        message: 'URL là bắt buộc cho monitor web/app',
        path: ['url'],
      });
    }

    if (data.type === 'postgres' && !data.database_connection_string) {
      ctx.addIssue({
        code: 'custom',
        message: 'Connection string là bắt buộc cho monitor postgres',
        path: ['database_connection_string'],
      });
    }
  });

export type CreateMonitorInput = z.infer<typeof createMonitorSchema>;
