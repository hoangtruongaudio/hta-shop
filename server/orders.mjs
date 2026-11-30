import { catalog, store as shop } from './catalog.mjs';

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});
const text = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const money = (value) => `${new Intl.NumberFormat('vi-VN').format(value)}đ`;
async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
export function telegramReady(env) {
  return /^\d{5,}:[A-Za-z0-9_-]{20,}$/.test(env.TELEGRAM_BOT_TOKEN || '')
    && /^(?:-?\d{1,20}|@[a-zA-Z0-9_]{5,})$/.test(env.TELEGRAM_CHAT_ID || '');
}
export function normalizeOrder(input, productCatalog = catalog, shopConfig = shop) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Vui lòng kiểm tra lại thông tin đặt hàng.');
  if (!/^[a-zA-Z0-9_-]{16,80}$/.test(input.requestId || '')) throw new Error('Phiên đặt hàng đã thay đổi. Vui lòng thử lại.');
  if (text(input.website, 200)) throw new Error('Không thể gửi yêu cầu này.');
  const source = input.customer || {};
  const name = text(source.name, 80), address = text(source.address, 400), note = text(source.note, 500);
  let phone = text(source.phone, 24).replace(/[\s().-]/g, '');
  if (phone.startsWith('+84')) phone = `0${phone.slice(3)}`;
  if (phone.startsWith('84') && phone.length === 11) phone = `0${phone.slice(2)}`;
  if (name.length < 2 || address.length < 10 || !/^0\d{9,10}$/.test(phone)) {
    throw new Error('Vui lòng nhập họ tên, số điện thoại hợp lệ và địa chỉ nhận hàng đầy đủ.');
  }
  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 10) throw new Error('Giỏ hàng chưa hợp lệ.');
  const grouped = new Map();
  for (const item of input.items) {
    if (!productCatalog.has(item?.id) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10) throw new Error('Sản phẩm hoặc số lượng chưa hợp lệ.');
    const quantity = (grouped.get(item.id) || 0) + item.quantity;
    if (quantity > 10) throw new Error('Mỗi sản phẩm đặt tối đa 10 chiếc. Vui lòng liên hệ shop nếu mua số lượng lớn.');
    grouped.set(item.id, quantity);
  }
  const items = [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([id, quantity]) => {
    const p = productCatalog.get(id);
    if (p.available === false) throw new Error('Mẫu đã tạm ngừng nhận đơn. Vui lòng chọn mẫu khác.');
    return { id, name: p.name, quantity, unitPrice: p.price, subtotal: p.price * quantity };
  });
  return { requestId: input.requestId, customer: { name, phone, address, note }, items,
    total: items.reduce((total, item) => total + item.subtotal, 0), payment: 'COD', demoPricing: shopConfig.demoPricing === true };
}
export function telegramMessage(order) {
  const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(order.createdAt));
  return [
    `<b>${order.demoPricing ? 'ĐƠN ĐẶT THỬ' : 'YÊU CẦU ĐẶT HÀNG MỚI'} · ${escapeHtml(shop.name)}</b>`,
    `Mã đơn: <b>${escapeHtml(order.id)}</b>`, `Thời gian: ${date}`, '',
    `<b>Khách:</b> ${escapeHtml(order.customer.name)}`, `<b>SĐT:</b> <code>${escapeHtml(order.customer.phone)}</code>`,
    `<b>Địa chỉ:</b> ${escapeHtml(order.customer.address)}`, '', '<b>Sản phẩm:</b>',
    ...order.items.map((item) => `• ${escapeHtml(item.name)} × ${item.quantity} — ${money(item.subtotal)}`), '',
    `<b>Tiền hàng: ${money(order.total)}</b>`, 'Thanh toán khi nhận hàng (COD).',
    'Phí giao hàng: shop xác nhận với khách.',
    ...(order.customer.note ? ['', `<b>Ghi chú:</b> ${escapeHtml(order.customer.note)}`] : []),
    ...(order.demoPricing ? ['', 'Giá đang là giá minh họa trong bản mẫu.'] : []), '',
    'Liên hệ khách theo số điện thoại để xác nhận đơn và thông tin giao hàng.'
  ].join('\n');
}
export async function sendTelegram(order, env, fetchImpl) {
  const payload = { chat_id: env.TELEGRAM_CHAT_ID, text: telegramMessage(order), parse_mode: 'HTML',
    link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: [[
      { text: 'Sao chép SĐT khách', copy_text: { text: order.customer.phone } },
      { text: 'Sao chép mã đơn', copy_text: { text: order.id } }
    ]] } };
  if (/^\d+$/.test(env.TELEGRAM_MESSAGE_THREAD_ID || '')) payload.message_thread_id = Number(env.TELEGRAM_MESSAGE_THREAD_ID);
  const response = await fetchImpl(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(8000)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) throw new Error(`telegram_${result.error_code || response.status || 'unavailable'}`);
  return String(result.result?.message_id || '');
}
function receipt(row, duplicate = false) {
  const order = row.order;
  return json({ ok: true, duplicate, order: { id: order.id, createdAt: order.createdAt, total: order.total,
    items: order.items, demoPricing: order.demoPricing, testMode: row.notificationStatus === 'simulated',
    notificationSent: row.notificationStatus === 'sent' },
    message: row.notificationStatus === 'simulated' ? 'Đã ghi nhận đơn đặt thử. Đơn thử không gửi thông báo thật.' : 'Yêu cầu đã được ghi nhận. Shop sẽ liên hệ qua số điện thoại để xác nhận.'
  }, ['sent', 'simulated'].includes(row.notificationStatus) ? 200 : 202);
}
/**
 * @param {Request} request
 * @param {{env?: {TELEGRAM_BOT_TOKEN?: string, TELEGRAM_CHAT_ID?: string, TELEGRAM_MESSAGE_THREAD_ID?: string, ORDER_TEST_MODE?: string}, orders?: ReturnType<typeof import('./d1-orders.mjs').createOrderStore>, fetchImpl?: typeof fetch, clientKey?: string, now?: () => number}} [options]
 */
export async function handleOrder(request, { env = {}, orders, fetchImpl = fetch, clientKey = 'unknown', now = Date.now, productCatalog = catalog, shopConfig = shop } = {}) {
  if (request.method !== 'POST') return json({ ok: false, message: 'Phương thức chưa được hỗ trợ.' }, 405);
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return json({ ok: false, message: 'Không thể gửi yêu cầu từ trang này.' }, 403);
  if (!request.headers.get('content-type')?.includes('application/json')) return json({ ok: false, message: 'Định dạng yêu cầu chưa hợp lệ.' }, 415);
  const body = await request.text();
  if (body.length > 12000) return json({ ok: false, message: 'Nội dung đặt hàng quá dài.' }, 413);
  let normalized, input;
  try { input=JSON.parse(body); normalized = normalizeOrder(input, productCatalog, shopConfig); }
  catch (error) { return json({ ok: false, message: error instanceof SyntaxError ? 'Thông tin gửi lên chưa hợp lệ.' : error.message }, 400); }
  if (Number.isFinite(input.expectedTotal) && input.expectedTotal !== normalized.total) return json({ok:false,catalogChanged:true,total:normalized.total,message:'Giá sản phẩm vừa cập nhật. Vui lòng kiểm tra lại tổng tiền rồi xác nhận gửi đơn.'},409);
  const testMode = env.ORDER_TEST_MODE === 'true';
  if (!testMode && !telegramReady(env)) return json({ ok: false, message: `Kênh đặt hàng tự động hiện chưa sẵn sàng. Bạn vui lòng gọi ${shopConfig.phoneDisplay} để shop hỗ trợ.` }, 503);
  if (!orders) return json({ ok: false, message: 'Hiện chưa thể ghi nhận đơn. Vui lòng thử lại sau hoặc liên hệ shop.' }, 503);
  const fingerprint = await digest(JSON.stringify({ customer: normalized.customer, items: normalized.items, payment: normalized.payment }));
  let existing = await orders.find(normalized.requestId);
  const wasExisting = Boolean(existing);
  if (existing && existing.fingerprint !== fingerprint) return json({ ok: false, message: 'Thông tin đơn đã thay đổi. Vui lòng mở lại bước đặt hàng.' }, 409);
  if (existing && ['sent', 'simulated'].includes(existing.notificationStatus)) return receipt(existing, true);
  const stamp = now();
  const clientHash = await digest(String(clientKey));
  if (!existing && await orders.countRecent(clientHash, stamp - 10 * 60 * 1000) >= 5) return json({ ok: false, message: 'Bạn đã gửi nhiều yêu cầu gần đây. Vui lòng chờ một chút hoặc gọi shop để được hỗ trợ.' }, 429);
  const date = new Date(stamp + 7 * 3600000).toISOString().slice(2, 10).replaceAll('-', '');
  const order = { ...normalized, id: `HTA-${date}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, createdAt: stamp };
  if (!existing) {
    await orders.insert({ order, fingerprint, clientHash, notificationStatus: testMode ? 'simulated' : 'pending' });
    existing = await orders.find(normalized.requestId);
  }
  // A competing request may have inserted the same idempotency key.
  if (existing.fingerprint !== fingerprint) return json({ ok: false, message: 'Phiên đặt hàng đã thay đổi. Vui lòng thử lại.' }, 409);
  if (testMode || ['sent', 'simulated'].includes(existing.notificationStatus)) return receipt(existing, wasExisting);
  if (!await orders.claim(normalized.requestId, stamp)) return receipt(existing, true);
  try {
    const messageId = await sendTelegram(existing.order, env, fetchImpl);
    await orders.mark(normalized.requestId, 'sent', messageId, stamp);
    existing.notificationStatus = 'sent';
  } catch (error) {
    const safeCode = /^telegram_[a-zA-Z0-9_]+$/.test(error.message || '') ? error.message : 'telegram_unavailable';
    await orders.mark(normalized.requestId, 'failed', safeCode, stamp);
    existing.notificationStatus = 'failed';
  }
  return receipt(existing);
}
