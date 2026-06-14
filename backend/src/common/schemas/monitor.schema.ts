import { z } from 'zod';
import { MONITOR_TYPES } from '../constants.js';

const monitorTypeSchema = z.enum(MONITOR_TYPES);

const alertEmailSchema = z.preprocess(
  (value) => {
    if (value === '' || value === null || value === undefined) return null;
    return value;
  },
  z.string().email('alert_email must be a valid email').nullable().optional(),
);

const monitorBaseSchema = z.object({
  name: z.string().min(1, 'name is required'),
  type: monitorTypeSchema,
  url: z.string().optional(),
  method: z.string().default('GET'),
  interval: z.coerce.number().int().positive().default(60),
  timeout: z.coerce.number().int().positive().default(30),
  max_retries: z.coerce.number().int().min(0).default(1),
  retry_interval: z.coerce.number().int().positive().default(60),
  database_connection_string: z.string().optional(),
  database_query: z.string().optional(),
  active: z.coerce.boolean().default(true),
  alert_email: alertEmailSchema,
});

function validateMonitorTypeFields(
  data: {
    type?: string;
    url?: string;
    database_connection_string?: string;
  },
  ctx: z.RefinementCtx,
  requireFields: boolean,
) {
  if (data.type === 'web' || data.type === 'app') {
    if (requireFields && !data.url) {
      ctx.addIssue({
        code: 'custom',
        message: 'url is required for web/app monitors',
        path: ['url'],
      });
    }
  }

  if (data.type === 'postgres' && requireFields && !data.database_connection_string) {
    ctx.addIssue({
      code: 'custom',
      message: 'database_connection_string is required for postgres monitors',
      path: ['database_connection_string'],
    });
  }
}

export const createMonitorSchema = monitorBaseSchema.superRefine((data, ctx) => {
  validateMonitorTypeFields(data, ctx, true);
});

export const updateMonitorSchema = monitorBaseSchema.partial();

export const mergedMonitorSchema = monitorBaseSchema.superRefine((data, ctx) => {
  validateMonitorTypeFields(data, ctx, true);
});

export const heartbeatsQuerySchema = z.object({
  limit: z.coerce.number().int().positive().max(5000).optional(),
  offset: z.coerce.number().int().min(0).default(0),
  hours: z.coerce.number().positive().max(48).optional(),
});

export const statsQuerySchema = z.object({
  hours: z.coerce.number().positive().default(24),
});

export type CreateMonitorInput = z.infer<typeof createMonitorSchema>;
export type UpdateMonitorInput = z.infer<typeof updateMonitorSchema>;
export type HeartbeatsQuery = z.infer<typeof heartbeatsQuerySchema>;
export type StatsQuery = z.infer<typeof statsQuerySchema>;
