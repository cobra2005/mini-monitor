import { z } from 'zod';
import { MONITOR_TYPES } from '../constants.js';

const monitorTypeSchema = z.enum(MONITOR_TYPES);

const monitorBaseSchema = z.object({
  name: z.string().min(1, 'name is required'),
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
});

export const createMonitorSchema = monitorBaseSchema.superRefine((data, ctx) => {
  if (data.type === 'web' || data.type === 'app') {
    if (!data.url) {
      ctx.addIssue({
        code: 'custom',
        message: 'url is required for web/app monitors',
        path: ['url'],
      });
    }
  }

  if (data.type === 'postgres' && !data.database_connection_string) {
    ctx.addIssue({
      code: 'custom',
      message: 'database_connection_string is required for postgres monitors',
      path: ['database_connection_string'],
    });
  }
});

export const updateMonitorSchema = monitorBaseSchema.partial().superRefine((data, ctx) => {
  if (data.type === 'web' || data.type === 'app') {
    if (data.url === '') {
      ctx.addIssue({
        code: 'custom',
        message: 'url is required for web/app monitors',
        path: ['url'],
      });
    }
  }
});

export type CreateMonitorInput = z.infer<typeof createMonitorSchema>;
export type UpdateMonitorInput = z.infer<typeof updateMonitorSchema>;
