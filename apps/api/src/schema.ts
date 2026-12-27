/** Everything the server stores. No column here can hold a readable secret. */
import type { VaultHeader } from '@alffy-pass/core'
import { bigint, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core'

const when = (name: string) => timestamp(name, { withTimezone: true })

export const accounts = pgTable('accounts', {
  id: uuid('id').primaryKey(),
  email: text('email').notNull().unique(),
  /** HMAC of the sign-in key. A copied database cannot be used to sign in. */
  signInHash: text('sign_in_hash').notNull(),
  /** Salt, settings and the sealed vault key. */
  header: jsonb('header').$type<VaultHeader>().notNull(),
  /** Goes up by one with every save, so devices can ask for what is new. */
  counter: bigint('counter', { mode: 'number' }).notNull().default(0),
  createdAt: when('created_at').notNull().defaultNow(),
})

export const items = pgTable(
  'items',
  {
    accountId: uuid('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
    id: text('id').notNull(),
    rev: integer('rev').notNull(),
    counter: bigint('counter', { mode: 'number' }).notNull(),
    /** Both null once deleted for good. */
    nonce: text('nonce'),
    ct: text('ct'),
  },
  (t) => [primaryKey({ columns: [t.accountId, t.id] }), index('items_by_counter').on(t.accountId, t.counter)],
)

export const sessions = pgTable('sessions', {
  tokenHash: text('token_hash').primaryKey(),
  accountId: uuid('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
  expiresAt: when('expires_at').notNull(),
})

export const attempts = pgTable('attempts', {
  key: text('key').primaryKey(),
  count: integer('count').notNull(),
  resetsAt: when('resets_at').notNull(),
})
