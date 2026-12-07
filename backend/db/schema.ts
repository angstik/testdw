import { sqliteTable, text } from 'drizzle-orm/sqlite-core';
export const entries = sqliteTable('entries', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  creatorFirstName: text('creator_first_name'),
  createdAt: text('created_at'),
});
