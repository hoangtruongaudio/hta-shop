import { sendTelegram, telegramReady } from './orders.mjs';
import { hash } from './admin-auth.mjs';
export const statuses = { new: 'Mới tiếp nhận', confirmed: 'Đã xác nhận', packing: 'Đang chuẩn bị', shipped: 'Đã bàn giao vận chuyển', completed: 'Hoàn tất', cancelled: 'Đã hủy' };
export const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { 'cache-control':'no-store', 'x-content-type-options':'nosniff', ...headers } });
export async function rateLimit(db, kind, identity, max = 10, windowMs = 600000) {
  const now = Date.now(), key = `${kind}:${await hash(String(identity))}`;
  await db.prepare('DELETE FROM rate_limits WHERE expires < ?').bind(now).run();
  const row = await db.prepare('INSERT INTO rate_limits (key,hits,expires) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET hits=hits+1 RETURNING hits').bind(key, now + windowMs).first();
  return Number(row.hits) <= max;
}
export async function retryNotifications({ db, orders, env, fetchImpl = fetch }, { requestId, force = false } = {}) {
  if (!telegramReady(env) || env.ORDER_TEST_MODE === 'true') return { sent: 0, failed: 0, skipped: true };
  const now = Date.now();
  let rows;
  if (requestId) {
    if (force) await db.prepare("UPDATE orders SET notification_attempts=0, retry_after=0 WHERE request_id=? AND notification_status='failed'").bind(requestId).run();
    const row = await db.prepare("SELECT request_id FROM orders WHERE request_id=? AND notification_status NOT IN ('sent','simulated')").bind(requestId).first(); rows = row ? [row] : [];
  } else rows = (await db.prepare("SELECT request_id FROM orders WHERE notification_attempts < 5 AND retry_after <= ? AND (notification_status IN ('pending','failed') OR (notification_status='sending' AND updated_at < ?)) ORDER BY created_at LIMIT 5").bind(now, now - 120000).all()).results;
  let sent = 0, failed = 0;
  for (const r of rows) {
    if (!await orders.claim(r.request_id, Date.now())) continue;
    const row = await orders.find(r.request_id);
    try { const id = await sendTelegram(row.order, env, fetchImpl); await orders.mark(r.request_id, 'sent', id, Date.now()); sent++; }
    catch { await orders.mark(r.request_id, 'failed', 'telegram_unavailable', Date.now()); failed++; }
  }
  return { sent, failed, skipped: false };
}
export async function listOrders(db, search = '', status = '', page = 1) {
  const query = `%${search.replace(/[%_\\]/g, '\\$&').slice(0,80)}%`;
  const where = "(?='' OR order_status=?) AND (order_id LIKE ? ESCAPE '\\' OR json_extract(payload,'$.customer.phone') LIKE ? ESCAPE '\\' OR json_extract(payload,'$.customer.name') LIKE ? ESCAPE '\\')";
  const args = [status, status, query, query, query];
  const total = (await db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE ${where}`).bind(...args).first()).n;
  const rows = (await db.prepare(`SELECT order_id,payload,order_status,notification_status,notification_attempts,retry_after FROM orders WHERE ${where} ORDER BY created_at DESC LIMIT 25 OFFSET ?`).bind(...args, (page - 1)*25).all()).results;
  const counts = (await db.prepare('SELECT order_status,COUNT(*) AS n FROM orders GROUP BY order_status').bind().all()).results;
  const unsent = (await db.prepare("SELECT COUNT(*) AS n FROM orders WHERE notification_status IN ('pending','sending','failed')").bind().first()).n;
  return { orders: rows.map(r => ({ ...JSON.parse(r.payload), status:r.order_status, notificationStatus:r.notification_status, attempts:r.notification_attempts, retryAfter:r.retry_after })), total, page, counts, unsent };
}
export function csvRows(orders) {
  const cell = value => '"' + String(value ?? '').replace(/^[=+@\-\t\r]/, "'$&").replaceAll('"','""') + '"';
  return '\ufeff' + [['Mã đơn','Thời gian','Khách','SĐT','Địa chỉ','Sản phẩm','Tiền hàng','Trạng thái','Telegram'], ...orders.map(o => [o.id,new Date(o.createdAt).toISOString(),o.customer.name,o.customer.phone,o.customer.address,o.items.map(i=>`${i.name} x${i.quantity}`).join('; '),o.total,statuses[o.status],o.notificationStatus])].map(r=>r.map(cell).join(',')).join('\r\n');
}
