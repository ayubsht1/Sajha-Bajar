import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  FRONTEND_ORIGIN: z
    .string()
    .url()
    .refine((value) => /^https?:\/\//i.test(value), 'Must be an HTTP(S) origin')
    .default('http://localhost:3000'),
  DATABASE_URL: z
    .string()
    .url()
    .refine((value) => /^postgres(?:ql)?:\/\//i.test(value), 'Must be a PostgreSQL connection URL'),
});

export const env = envSchema.parse(process.env);
