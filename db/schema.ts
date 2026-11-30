import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';

export const orders = sqliteTable('orders', {
  requestId: text('request_id').primaryKey(),
  orderId: text('order_id').notNull().unique(),
  payload: text('payload').notNull(),
  fingerprint: text('fingerprint').notNull(),
  clientHash: text('client_hash').notNull(),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
  notificationStatus: text('notification_status').notNull(),
  notificationAttempts: integer('notification_attempts').notNull().default(0),
  notificationResult: text('notification_result'),
  orderStatus: text('order_status').notNull().default('new'),
  retryAfter: integer('retry_after').notNull().default(0),
}, (table) => [index('orders_client_created_idx').on(table.clientHash, table.createdAt)]);

export const settings = sqliteTable('app_settings', { key: text('key').primaryKey(), value: text('value').notNull() });
export const limits = sqliteTable('rate_limits', { key: text('key').primaryKey(), hits: integer('hits').notNull(), expires: integer('expires').notNull() });
