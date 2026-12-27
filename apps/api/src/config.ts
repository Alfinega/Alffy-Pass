import { z } from 'zod'

export const Config = z.object({
  /** postgres://… , or pglite:<folder> for a database inside the process. */
  DATABASE_URL: z.string().regex(/^(postgres(ql)?:\/\/|pglite:)/),
  SERVER_SECRET: z.string().min(32),
  SIGNUP_CODE: z.string().min(12),
  /** Where the API is mounted, such as /pass. */
  BASE_PATH: z.string().regex(/^(\/[\w-]+)*$/).default(''),
  PORT: z.coerce.number().default(8787),
  MIGRATIONS: z.string().default('migrations'),
})
export type Config = z.infer<typeof Config>
