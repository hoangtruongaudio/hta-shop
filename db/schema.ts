import { sqliteTable, text, integer, index, primaryKey, unique } from 'drizzle-orm/sqlite-core';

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

export const chatSessions = sqliteTable('chat_sessions', {
  id: text('id').primaryKey().notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  updatedAt: integer('updated_at').notNull(),
  mode: text('mode').notNull().default('bot'),
  topic: text('topic'),
  lease: text('lease'),
  leaseUntil: integer('lease_until').notNull().default(0),
  notice: text('notice').notNull().default('none'),
  noticeAttempts: integer('notice_attempts').notNull().default(0),
  noticeAfter: integer('notice_after').notNull().default(0),
  noticeChat: text('notice_chat'),
  noticeMessage: integer('notice_message'),
}, (table) => [
  index('chat_sessions_updated').on(table.updatedAt),
  index('chat_sessions_notice').on(table.notice, table.noticeAfter),
]);

export const chatMessages = sqliteTable('chat_messages', {
  seq: integer('seq').primaryKey({ autoIncrement: true }).notNull(),
  sessionId: text('session_id').notNull().references(() => chatSessions.id, { onDelete: 'cascade' }),
  role: text('role').notNull(),
  message: text('message').notNull(),
  details: text('details').notNull().default('{}'),
  clientId: text('client_id'),
}, (table) => [unique().on(table.sessionId, table.clientId)]);

export const chatDaily = sqliteTable('chat_daily', {
  day: text('day').notNull(),
  metric: text('metric').notNull(),
  count: integer('count').notNull().default(0),
}, (table) => [primaryKey({ columns: [table.day, table.metric] })]);

export const chatAssistedOrders = sqliteTable('chat_assisted_orders', {
  orderId: text('order_id').primaryKey().notNull(),
  createdAt: integer('created_at').notNull(),
});

export const chatTelegramUpdates = sqliteTable('chat_telegram_updates', {
  updateId: integer('update_id').primaryKey().notNull(),
  createdAt: integer('created_at').notNull(),
});
