import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { handleOrder, normalizeOrder, telegramMessage } from '../server/orders.mjs';
import { createOrderStore } from '../server/d1-orders.mjs';
const config = { TELEGRAM_BOT_TOKEN: '123456:abcdefghijklmnopqrstuvwxyz0123456789', TELEGRAM_CHAT_ID: '123456789' };
const sample = (id = crypto.randomUUID()) => ({ requestId: id, items: [{ id: 'pro2-anc', quantity: 2, price: 1 }], customer: { name: 'Khách thử nghiệm', phone: '+84 900 000 000', address: 'Địa chỉ thử nghiệm, không giao hàng', note: 'Đơn thử' } });
function database() {
  const sqlite = new DatabaseSync(':memory:');
  for(const f of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort()) sqlite.exec(readFileSync(new URL('../drizzle/'+f, import.meta.url),'utf8'));
  const db = { prepare(sql) { return { bind(...args) { return {
    async first() { return sqlite.prepare(sql).get(...args) || null; },
    async run() { const result = sqlite.prepare(sql).run(...args); return { meta: { changes: Number(result.changes) } }; }
  }; } }; } };
  return { sqlite, orders: createOrderStore(db), count: () => sqlite.prepare('SELECT COUNT(*) AS count FROM orders').get().count };
}
const request = (payload, origin = 'https://shop.test') => new Request('https://shop.test/api/orders', { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify(payload) });
const telegramOk = async () => Response.json({ ok: true, result: { message_id: 42 } });

test('giá được tính từ danh mục phía máy chủ; gộp số lượng và chuẩn hóa SĐT', () => {
  const input = sample(); input.items.push({ id: 'pro2-anc', quantity: 1, price: 0 });
  const order = normalizeOrder(input);
  assert.equal(order.total, 289000 * 3); assert.equal(order.items.length, 1); assert.equal(order.customer.phone, '0900000000'); assert.equal(order.payment, 'COD');
});
test('từ chối sản phẩm, số lượng, SĐT, địa chỉ và honeypot sai', () => {
  const invalid = [p => { p.items[0].id = 'fake'; }, p => { p.items[0].quantity = 0; }, p => { p.items[0].quantity = 1.5; }, p => { p.customer.phone = 'abc'; }, p => { p.customer.address = 'ngắn'; }, p => { p.website = 'spam'; }];
  for (const mutate of invalid) { const p = sample(); mutate(p); assert.throws(() => normalizeOrder(p)); }
});
test('mã HTML do khách nhập được hiển thị như văn bản trong Telegram', () => {
  const order = { ...normalizeOrder(sample()), id: 'HTA-TEST', createdAt: Date.now() }; order.customer.name = '<b>Khách & bạn</b>';
  const message = telegramMessage(order); assert.match(message, /&lt;b&gt;Khách &amp; bạn&lt;\/b&gt;/); assert.doesNotMatch(message, /<b>Khách & bạn<\/b>/);
});
test('lưu vào DB trước khi gửi; gửi lại cùng đơn không tạo đơn/tin nhắn trùng', async () => {
  const d = database(), p = sample(); let calls = 0, sent;
  const options = { env: config, orders: d.orders, fetchImpl: async (_url, init) => { calls++; assert.equal(d.count(), 1); sent = JSON.parse(init.body); return telegramOk(); } };
  const first = await handleOrder(request(p), options), a = await first.json();
  const second = await handleOrder(request(p), options), b = await second.json();
  assert.equal(first.status, 200); assert.equal(a.duplicate, false); assert.equal(a.order.notificationSent, true);
  assert.equal(b.order.id, a.order.id); assert.equal(b.duplicate, true); assert.equal(calls, 1); assert.equal(d.count(), 1);
  assert.equal(sent.reply_markup.inline_keyboard[0][0].copy_text.text, '0900000000');
  assert(!JSON.stringify(a).includes(config.TELEGRAM_BOT_TOKEN)); d.sqlite.close();
});
test('hai lần gửi đồng thời chỉ một lần gọi Telegram', async () => {
  const d = database(), p = sample(); let calls = 0;
  const options = { env: config, orders: d.orders, fetchImpl: async () => { calls++; return telegramOk(); } };
  await Promise.all([handleOrder(request(p), options), handleOrder(request(p), options)]);
  assert.equal(calls, 1); assert.equal(d.count(), 1); d.sqlite.close();
});
test('thay đổi nội dung với mã yêu cầu đã gửi bị từ chối', async () => {
  const d = database(), p = sample(), options = { env: config, orders: d.orders, fetchImpl: telegramOk };
  await handleOrder(request(p), options); p.items[0].quantity = 1;
  assert.equal((await handleOrder(request(p), options)).status, 409); assert.equal(d.count(), 1); d.sqlite.close();
});
test('Telegram lỗi vẫn giữ đơn; gửi lại cùng yêu cầu có thể nhận lại thông báo', async () => {
  const d = database(), p = sample();
  const response = await handleOrder(request(p), { env: config, orders: d.orders, fetchImpl: async () => Response.json({ ok: false, error_code: 429 }, { status: 429 }) });
  assert.equal(response.status, 202); assert.equal(d.count(), 1); assert.equal((await d.orders.find(p.requestId)).notificationStatus, 'failed');
  const retried = await handleOrder(request(p), { env: config, orders: d.orders, fetchImpl: telegramOk });
  assert.equal(retried.status, 200); assert.equal((await retried.json()).order.notificationSent, true); assert.equal(d.count(), 1); d.sqlite.close();
});
test('thiếu cấu hình Telegram trả thông báo rõ ràng, không báo nhận đơn giả', async () => {
  const d = database(); const response = await handleOrder(request(sample()), { env: {}, orders: d.orders });
  assert.equal(response.status, 503); assert.equal(d.count(), 0); d.sqlite.close();
});
test('chế độ thử lưu đơn nhưng không gọi Telegram', async () => {
  const d = database(); let calls = 0;
  const response = await handleOrder(request(sample()), { env: { ORDER_TEST_MODE: 'true' }, orders: d.orders, fetchImpl: async () => { calls++; return telegramOk(); } });
  const data = await response.json(); assert.equal(response.status, 200); assert.equal(data.order.testMode, true); assert.equal(data.duplicate, false); assert.equal(d.count(), 1); assert.equal(calls, 0); d.sqlite.close();
});
test('chặn yêu cầu khác nguồn và giới hạn số đơn mới', async () => {
  const d = database(), options = { env: { ORDER_TEST_MODE: 'true' }, orders: d.orders, clientKey: 'test-client' };
  assert.equal((await handleOrder(request(sample(), 'https://other.test'), options)).status, 403);
  for (let i = 0; i < 5; i++) assert.equal((await handleOrder(request(sample()), options)).status, 200);
  assert.equal((await handleOrder(request(sample()), options)).status, 429); assert.equal(d.count(), 5); d.sqlite.close();
});
