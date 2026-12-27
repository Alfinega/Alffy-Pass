import { readFileSync } from 'node:fs'
import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { Config } from './config.ts'
import { connect } from './db.ts'

// Secrets come from a file outside every web folder. CONFIG_FILE says where.
if (process.env.CONFIG_FILE)
  for (const line of readFileSync(process.env.CONFIG_FILE, 'utf8').split('\n')) {
    const at = line.indexOf('=')
    if (at > 0) process.env[line.slice(0, at)] ??= line.slice(at + 1)
  }

const parsed = Config.safeParse(process.env)
if (!parsed.success) {
  // Names only: a value could be a secret.
  console.error('Settings missing or wrong:', parsed.error.issues.map((i) => i.path.join('.')).join(', '))
  process.exit(1)
}
const config = parsed.data
const db = await connect(config.DATABASE_URL, config.MIGRATIONS)
serve({ fetch: createApp(db, config).fetch, port: config.PORT, hostname: '127.0.0.1' }, () => console.error('alffy-pass-api is up'))
