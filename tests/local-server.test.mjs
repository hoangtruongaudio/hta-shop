import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, cpSync, existsSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { openLocalDatabase } from '../server/local-database.mjs';
import { createLocalServer } from '../scripts/local-server.mjs';

function temp(t) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'HTA Kho âm thanh '));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
}
async function running(t, options = {}) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'HTA Kho âm thanh '));
  const app = createLocalServer({ databasePath: path.join(directory, 'orders.sqlite'), env: { ORDER_TEST_MODE: 'true' }, ...options });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  t.after(async () => { await new Promise((resolve) => app.server.close(resolve)); rmSync(directory, { recursive: true, force: true }); });
  return { ...app, url: `http://127.0.0.1:${app.server.address().port}` };
}
const order = () => ({ requestId: crypto.randomUUID(), items: [{ id: 'pro2-anc', quantity: 2, price: 1 }], customer: { name: 'Khách thử nghiệm', phone: '0900000000', address: 'Địa chỉ thử nghiệm, không giao hàng' } });
const post = (url, payload, origin = url) => fetch(`${url}/api/orders`, { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify(payload) });

test('máy chủ Node phục vụ HTML, JSON và ảnh; không công khai mã server hay cấu hình', async (t) => {
  const app = await running(t);
  const page = await fetch(app.url); assert.equal(page.status, 200); assert.match(await page.text(), /HOÀNG TRƯỜNG AUDIO/);
  const products = await fetch(`${app.url}/data/products.json`); assert.equal((await products.json()).length, 5);
  const image = await fetch(`${app.url}/assets/products/pro2/motion.webp`, { method: 'HEAD' }); assert.equal(image.status, 200); assert.equal(image.headers.get('content-type'), 'image/webp');
  for (const name of ['/.dev.vars', '/.env.example', '/server/orders.mjs', '/%5c..%5c.env']) assert.equal((await fetch(`${app.url}${name}`)).status, 404);
});
test('đơn thử qua HTTP được lưu với giá máy chủ, không gọi Telegram; gửi lại không trùng', async (t) => {
  let messages = 0;
  const app = await running(t, { fetchImpl: async () => { messages++; return Response.json({ ok: true }); } });
  const payload = order();
  const a = await post(app.url, payload); assert.equal(a.status, 200); const first = await a.json();
  assert.equal(first.order.total, 578000); assert.equal(first.order.testMode, true);
  const b = await post(app.url, payload); const repeated = await b.json();
  assert.equal(repeated.order.id, first.order.id); assert.equal(repeated.duplicate, true);
  assert.equal(app.database.sqlite.prepare('SELECT COUNT(*) AS count FROM orders').get().count, 1); assert.equal(messages, 0);
});
test('HTTP chặn đơn khác nguồn, nội dung quá dài, phương thức sai', async (t) => {
  const app = await running(t);
  assert.equal((await post(app.url, order(), 'https://other.test')).status, 403);
  const large = order(); large.customer.note = 'a'.repeat(13000);
  assert.equal((await post(app.url, large)).status, 413);
  assert.equal((await fetch(`${app.url}/api/orders`)).status, 405);
  assert.equal(app.database.sqlite.prepare('SELECT COUNT(*) AS count FROM orders').get().count, 0);
});
test('thiếu Telegram không báo thành công; chế độ chạy và dữ liệu vẫn đọc được', async (t) => {
  const app = await running(t, { env: {} });
  const status = await (await fetch(`${app.url}/api/store-status`)).json(); assert.equal(status.ready, false); assert.equal(status.testMode, false);
  assert.equal((await post(app.url, order())).status, 503);
});
test('gửi thông báo từ máy chủ Node bằng adapter Telegram giả lập', async (t) => {
  const sent = [];
  const app = await running(t, { env: { TELEGRAM_BOT_TOKEN: '123456:abcdefghijklmnopqrstuvwxyz0123456789', TELEGRAM_CHAT_ID: '123456789' }, fetchImpl: async (_url, init) => { sent.push(JSON.parse(init.body)); return Response.json({ ok: true, result: { message_id: 1 } }); } });
  const result = await (await post(app.url, order())).json(); assert.equal(result.order.notificationSent, true); assert.equal(sent.length, 1);
  assert.equal(sent[0].reply_markup.inline_keyboard[0][0].copy_text.text, '0900000000');
});
test('chạy migration nhiều lần giữ dữ liệu đã có, kể cả đường dẫn có dấu và khoảng trắng', (t) => {
  const databasePath = path.join(temp(t), 'Dữ liệu đơn', 'orders.sqlite');
  const a = openLocalDatabase({ databasePath });
  a.sqlite.prepare('CREATE TABLE saved_marker (value TEXT)').run(); a.sqlite.prepare('INSERT INTO saved_marker VALUES (?)').run('giữ nguyên'); a.close();
  const b = openLocalDatabase({ databasePath });
  assert.equal(b.sqlite.prepare('SELECT value FROM saved_marker').get().value, 'giữ nguyên');
  assert.equal(b.sqlite.prepare('SELECT COUNT(*) AS count FROM _local_migrations').get().count, 2); b.close();
});
test('migration lỗi được rollback và không bị đánh dấu đã áp dụng', (t) => {
  const directory = temp(t), migrationsPath = path.join(directory, 'drizzle'), databasePath = path.join(directory, 'orders.sqlite');
  mkdirSync(migrationsPath); writeFileSync(path.join(migrationsPath, '0000_bad.sql'), 'CREATE TABLE partial (id INTEGER); INVALID SQL;');
  assert.throws(() => openLocalDatabase({ databasePath, migrationsPath }));
  writeFileSync(path.join(migrationsPath, '0000_bad.sql'), 'CREATE TABLE recovered (id INTEGER);');
  const db = openLocalDatabase({ databasePath, migrationsPath });
  assert.equal(db.sqlite.prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type='table' AND name='partial'").get().count, 0);
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS count FROM _local_migrations').get().count, 1); db.close();
});

test('bản sạch không node_modules vẫn setup/chạy bằng CLI, tự đổi cổng khi bận', { timeout: 15000 }, async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'HTA Bản sạch Windows '));
  const source = fileURLToPath(new URL('../', import.meta.url));
  for (const name of ['templates', 'public', 'server', 'scripts', 'drizzle', 'package.json', '.env.example']) cpSync(path.join(source, name), path.join(directory, name), { recursive: true });
  assert.equal(existsSync(path.join(directory, 'node_modules')), false);
  const setup = spawnSync(process.execPath, ['scripts/setup-local.mjs'], { cwd: directory, encoding: 'utf8', timeout: 5000 });
  assert.equal(setup.status, 0, setup.stderr); assert.match(setup.stdout, /Không cần chạy Wrangler/);
  assert(existsSync(path.join(directory, '.data', 'orders.sqlite')));
  writeFileSync(path.join(directory, '.dev.vars'), 'ORDER_TEST_MODE=true\n');
  const occupied = http.createServer(); await new Promise(resolve => occupied.listen(0, '127.0.0.1', resolve));
  const firstPort = occupied.address().port;
  const child = spawn(process.execPath, ['scripts/run-framework.mjs', 'dev', '--port', String(firstPort)], { cwd: directory, stdio: ['ignore', 'pipe', 'pipe'] });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) { const exited = new Promise(resolve => child.once('exit', resolve)); child.kill(); await exited; }
    await new Promise(resolve => occupied.close(resolve)); rmSync(directory, { recursive: true, force: true });
  });
  let output = '';
  const url = await new Promise((resolve, reject) => {
    child.stdout.on('data', chunk => { output += chunk.toString(); const match = output.match(/Local: (http:\/\/127\.0\.0\.1:\d+\/)/); if (match) resolve(match[1]); });
    child.once('error', reject); child.once('exit', code => reject(new Error(`CLI exited early: ${code}`)));
  });
  assert(Number(new URL(url).port) > firstPort);
  assert.equal((await fetch(url)).status, 200);
  assert.equal((await fetch(new URL('/api/store-status', url))).status, 200);
  const result = await (await post(url.replace(/\/$/, ''), order())).json(); assert.equal(result.order.testMode, true);
});
