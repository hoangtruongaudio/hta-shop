import { statuses } from './operations.mjs';

export async function lookupOrder(db, id, phone) {
  if (typeof id !== 'string' || typeof phone !== 'string' || id.length > 32 || phone.length > 24) return null;
  const normalized = phone.replace(/[\s().-]/g,'').replace(/^\+?84/,'0');
  const row = await db.prepare('SELECT payload,order_status FROM orders WHERE order_id=?').bind(id.trim().toUpperCase()).first();
  const order = row ? JSON.parse(row.payload) : null;
  if (!order || order.customer.phone !== normalized) return null;
  return { id: order.id, status: row.order_status, statusLabel: statuses[row.order_status], createdAt: order.createdAt, items: order.items, total: order.total, demoPricing: order.demoPricing };
}
