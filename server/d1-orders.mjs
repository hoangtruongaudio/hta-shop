function decode(row) {
  return row ? { order: JSON.parse(row.payload), fingerprint: row.fingerprint, notificationStatus: row.notification_status } : null;
}
export function createOrderStore(db) {
  if (!db) return null;
  return {
    async find(key) { return decode(await db.prepare('SELECT payload, fingerprint, notification_status FROM orders WHERE request_id = ?').bind(key).first()); },
    async insert(row) {
      const o = row.order;
      await db.prepare('INSERT INTO orders (request_id, order_id, payload, fingerprint, client_hash, created_at, updated_at, notification_status, notification_attempts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0) ON CONFLICT(request_id) DO NOTHING')
        .bind(o.requestId, o.id, JSON.stringify(o), row.fingerprint, row.clientHash, o.createdAt, o.createdAt, row.notificationStatus).run();
    },
    async countRecent(hash, since) {
      const row = await db.prepare('SELECT COUNT(*) AS count FROM orders WHERE client_hash = ? AND created_at >= ?').bind(hash, since).first();
      return Number(row?.count || 0);
    },
    async claim(key, stamp) {
      const result = await db.prepare("UPDATE orders SET notification_status = 'sending', notification_attempts = notification_attempts + 1, updated_at = ? WHERE request_id = ? AND notification_attempts < 5 AND (notification_status IN ('pending', 'failed') OR (notification_status = 'sending' AND updated_at < ?))")
        .bind(stamp, key, stamp - 120000).run();
      return result.meta.changes > 0;
    },
    async mark(key, status, result, stamp) {
      await db.prepare("UPDATE orders SET notification_status = ?, notification_result = ?, updated_at = ?, retry_after = CASE WHEN ? = 'failed' THEN ? + MIN(3600000, 30000 * (1 << notification_attempts)) ELSE 0 END WHERE request_id = ?").bind(status, result, stamp, status, stamp, key).run();
    }
  };
}
