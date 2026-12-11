import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createOrderStore } from './d1-orders.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
export const defaultDatabasePath = path.join(root, '.data', 'orders.sqlite');

// Local Node.js storage uses the same migrations and order queries as hosted D1.
// Schema work happens once at startup, never inside a checkout request.
export function openLocalDatabase({ databasePath = defaultDatabasePath, migrationsPath = path.join(root, 'drizzle') } = {}) {
  if (databasePath !== ':memory:') mkdirSync(path.dirname(databasePath), { recursive: true });
  const sqlite = new DatabaseSync(databasePath);
  try {
    sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
    sqlite.exec('CREATE TABLE IF NOT EXISTS _local_migrations (name TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at INTEGER NOT NULL)');
    for (const name of readdirSync(migrationsPath).filter((file) => /^\d+_[\w-]+\.sql$/.test(file)).sort()) {
      const sql = readFileSync(path.join(migrationsPath, name), 'utf8');
      const checksum = createHash('sha256').update(sql).digest('hex');
      const previous = sqlite.prepare('SELECT checksum FROM _local_migrations WHERE name = ?').get(name);
      if (previous) {
        if (previous.checksum !== checksum) throw new Error(`Migration ${name} đã thay đổi. Hãy khôi phục file gốc trước khi chạy lại; dữ liệu đơn được giữ nguyên.`);
        continue;
      }
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        sqlite.exec(sql);
        sqlite.prepare('INSERT INTO _local_migrations (name, checksum, applied_at) VALUES (?, ?, ?)').run(name, checksum, Date.now());
        sqlite.exec('COMMIT');
      } catch (error) { sqlite.exec('ROLLBACK'); throw error; }
    }
    const adapter = {
      async batch(statements) {
        sqlite.exec('BEGIN IMMEDIATE');
        try {
          const results = statements.map(statement => statement.run());
          sqlite.exec('COMMIT');
          return results;
        } catch (error) {
          sqlite.exec('ROLLBACK');
          throw error;
        }
      },
      prepare(sql) {
        const statement = sqlite.prepare(sql);
        return { bind(...parameters) { return {
          async first() { return statement.get(...parameters) || null; },
          async all() { return { results: statement.all(...parameters) }; },
          run() { const result = statement.run(...parameters); return { meta: { changes: Number(result.changes) } }; }
        }; } };
      }
    };
    return { sqlite, db: adapter, orders: createOrderStore(adapter), close: () => sqlite.close(), databasePath };
  } catch (error) { sqlite.close(); throw error; }
}
