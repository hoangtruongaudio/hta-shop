CREATE TABLE IF NOT EXISTS orders (
 request_id TEXT PRIMARY KEY NOT NULL,order_id TEXT NOT NULL,payload TEXT NOT NULL,
 fingerprint TEXT NOT NULL,client_hash TEXT NOT NULL,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,
 notification_status TEXT NOT NULL,notification_attempts INTEGER DEFAULT 0 NOT NULL,notification_result TEXT,
 order_status TEXT DEFAULT 'new' NOT NULL,retry_after INTEGER DEFAULT 0 NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS orders_order_id_unique ON orders(order_id);
CREATE INDEX IF NOT EXISTS orders_client_created_idx ON orders(client_hash,created_at);
CREATE TABLE IF NOT EXISTS rate_limits (key TEXT PRIMARY KEY NOT NULL,hits INTEGER NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY NOT NULL,value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT UNIQUE,applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL);
INSERT OR IGNORE INTO d1_migrations(name) VALUES ('0000_fearless_elektra.sql'),('0001_safe_paper_doll.sql');
