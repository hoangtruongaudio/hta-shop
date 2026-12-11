import { hash } from './admin-auth.mjs';

export const retentionMs = 30 * 86400000;
export const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const sessionCookie = (request, token, age = retentionMs / 1000) =>
  `hta_chat=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`;

export async function findChat(db, request) {
  const token = request.headers.get('cookie')?.match(/(?:^|;\s*)hta_chat=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (!token) return null;
  return db.prepare('SELECT * FROM chat_sessions WHERE token_hash=? AND updated_at>?')
    .bind(await hash(token), Date.now() - retentionMs).first();
}

export async function createChat(db) {
  const token = crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '');
  const id = crypto.randomUUID();
  await db.prepare('INSERT INTO chat_sessions(id,token_hash,updated_at) VALUES(?,?,?)')
    .bind(id, await hash(token), Date.now()).run();
  return { id, token, mode: 'bot', notice: 'none' };
}

export const messageInsert = (db, id, role, text, details = {}, clientId = null) =>
  db.prepare('INSERT OR IGNORE INTO chat_messages(session_id,role,message,details,client_id) VALUES(?,?,?,?,?)')
    .bind(id, role, text, JSON.stringify(details), clientId);

export async function messages(db, id, after = 0, before = 0) {
  const older = before > 0;
  const query = older ? 'SELECT * FROM (SELECT seq,role,message,details FROM chat_messages WHERE session_id=? AND seq<? ORDER BY seq DESC LIMIT 60) ORDER BY seq' : after
    ? 'SELECT seq,role,message,details FROM chat_messages WHERE session_id=? AND seq>? ORDER BY seq LIMIT 80'
    : 'SELECT * FROM (SELECT seq,role,message,details FROM chat_messages WHERE session_id=? AND seq>? ORDER BY seq DESC LIMIT 60) ORDER BY seq';
  return (await db.prepare(query).bind(id, older ? before : after).all()).results.map(row => ({
    seq: row.seq, role: row.role, text: row.message, ...JSON.parse(row.details)
  }));
}

export async function countMetric(db, metric, modelLimit = 0) {
  const day = new Date().toISOString().slice(0, 10);
  const row = await db.prepare(`INSERT INTO chat_daily(day,metric,count) VALUES(?,?,1)
    ON CONFLICT(day,metric) DO UPDATE SET count=count+1 WHERE ?=0 OR count<?
    RETURNING count`).bind(day, metric, modelLimit, modelLimit).first();
  return Boolean(row);
}

export async function purgeChats(db) {
  const cutoff = Date.now() - retentionMs;
  await db.batch([
    db.prepare('DELETE FROM chat_sessions WHERE id IN (SELECT id FROM chat_sessions WHERE updated_at<? ORDER BY updated_at LIMIT 50)').bind(cutoff),
    db.prepare('DELETE FROM chat_assisted_orders WHERE created_at<?').bind(cutoff),
    db.prepare('DELETE FROM chat_telegram_updates WHERE created_at<?').bind(cutoff),
    db.prepare('DELETE FROM chat_daily WHERE day<?').bind(new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10))
  ]);
}

export async function attributeChatOrder(db, request, order) {
  const chat = await findChat(db, request);
  if (!chat || order?.testMode) return;
  await db.prepare(`INSERT OR IGNORE INTO chat_assisted_orders(order_id,created_at)
    SELECT order_id,created_at FROM orders WHERE order_id=? AND created_at>=?
    AND EXISTS(SELECT 1 FROM chat_messages WHERE session_id=? AND role='customer' LIMIT 1)`)
    .bind(order.id, chat.updated_at - retentionMs, chat.id).run();
}
