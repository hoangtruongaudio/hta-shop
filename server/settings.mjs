import { makeCustomProduct } from './custom-products.mjs';
import { products, store } from './catalog.mjs';
const encoder = new TextEncoder();
export async function setting(db, key) { return db ? (await db.prepare('SELECT value FROM app_settings WHERE key = ?').bind(key).first())?.value : null; }
export async function saveSetting(db, key, value) { await db.prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key, value).run(); }
export async function getCatalog(db, includeHidden = false) {
  const raw = await setting(db, 'catalog');
  let edits = {}; try { edits = JSON.parse(raw || '{}'); } catch {}
  const shop={...store,...edits.store};shop.shippingNotice=shop.freeShipping===true?'Miễn phí vận chuyển':'Phí vận chuyển được shop xác nhận trước khi gửi.';
  return { products: [...products,...Object.values(edits.customProducts||{})].map(p => { const item={ ...p, available: true, visible: true, ...edits.products?.[p.id] }; item.specs=item.specs.map(([label,value])=>[label,/thời lượng pin/i.test(label)&&item.batteryMusic&&item.batteryConditions&&item.batteryTestDate?item.batteryMusic+' · Shop đo '+item.batteryTestDate:/micro đàm thoại/i.test(label)&&item.micAudioUrl&&item.micTestNotes?'Có bản thu thử tại mục Mic':value]);if(item.custom)item.specs=[['Thông tin sản phẩm',item.description]];if(item.realPhoto){item.media={...item.media,product:item.realPhoto};if(item.custom)item.media.gallery=[{src:item.realPhoto,alt:item.name}];}return item; }).filter(p=>includeHidden||p.visible!==false), store: shop };
}
export function safeMedia(value) { return typeof value === 'string' && value.length <= 1000 && ((/^\/(?!\/)/.test(value) && !/[<>"'\\]/.test(value)) || /^https:\/\/[^\s<>"']+$/.test(value)); }
export async function saveCatalog(db, input) {
  const current = await getCatalog(db,true);
  let previousEdits={}; try { previousEdits=JSON.parse((await setting(db, 'catalog')) || '{}'); } catch {}
  const edits = { customProducts:{...previousEdits.customProducts}, products: {...previousEdits.products}, store: {...current.store} };
  if(input.create){
    if(current.products.length>=30)throw new Error('Danh mục tối đa 30 sản phẩm.');
    const custom=makeCustomProduct(input.create,current.products);
    current.products.push(custom);edits.customProducts[custom.id]=custom;
    input={...input,products:{...input.products,[custom.id]:{...input.create,available:true,visible:true}}};
  }
  for (const p of current.products) {
    const e = input.products?.[p.id]; if (!e) continue;
    if (!Number.isInteger(e.price) || e.price < 1000 || e.price > 100000000 || typeof e.available !== 'boolean') throw new Error('Giá phải là số nguyên từ 1.000đ; kiểm tra trạng thái bán.');
    for (const [field, max] of [['name',80], ['tagline',180], ['description',1200]]) if (typeof e[field] !== 'string' || !e[field].trim() || e[field].length > max) throw new Error('Tên hoặc mô tả sản phẩm chưa hợp lệ.');
    for (const f of ['realPhoto','videoUrl','popupPhoto','micAudioUrl']) if (e[f] && !safeMedia(e[f])) throw new Error('Dùng đường dẫn ảnh/video /assets/... hoặc https:// hợp lệ.');
    const previous=current.products.find(item=>item.id===p.id);
    if(p.custom && !(e.realPhoto??previous?.realPhoto))throw new Error('Sản phẩm mới cần có ảnh. Hãy chọn ảnh khác trước khi lưu.');
    const originalPrice=e.originalPrice===undefined?(previous?.originalPrice??null):(e.originalPrice===''?null:e.originalPrice);
    if(originalPrice!==null&&(!Number.isInteger(originalPrice)||originalPrice<e.price||originalPrice>100000000)) throw new Error('Giá gốc phải là số nguyên, không thấp hơn giá bán; để trống nếu không giảm giá.');
    const visible=e.visible??previous?.visible??true;if(typeof visible!=='boolean')throw new Error('Trạng thái hiển thị chưa hợp lệ.');
    const proof={originalPrice,visible};
    for(const [field,max] of [['popupPhoto',1000],['micAudioUrl',1000],['micTestNotes',600],['batteryMusic',180],['batteryCalls',180],['batteryCase',180],['batteryConditions',600],['batteryTestDate',10]]) {
      const value=e[field]??previous?.[field]??'';
      if(typeof value!=='string'||value.length>max) throw new Error('Nội dung thử mic/pin quá dài hoặc không hợp lệ.');
      proof[field]=value.trim();
    }
    if(proof.batteryTestDate && (!/^\d{4}-\d{2}-\d{2}$/.test(proof.batteryTestDate)||!Number.isFinite(Date.parse(proof.batteryTestDate))||new Date(proof.batteryTestDate).toISOString().slice(0,10)!==proof.batteryTestDate||proof.batteryTestDate>new Date().toISOString().slice(0,10))) throw new Error('Ngày thử pin phải là ngày hợp lệ, không ở tương lai.');
    if((proof.batteryMusic||proof.batteryCalls||proof.batteryCase)&&(!proof.batteryConditions||!proof.batteryTestDate)) throw new Error('Thêm điều kiện và ngày đo trước khi công bố kết quả pin.');
    if(proof.micAudioUrl&&!proof.micTestNotes) throw new Error('Thêm điện thoại và môi trường thử cho bản thu mic.');
    edits.products[p.id] = {...Object.fromEntries(['name','price','tagline','description','available','realPhoto','videoUrl'].map(k => [k, e[k] ?? previous?.[k] ?? ''])),...proof};
  }
  const s = input.store;
  if (s) {
    if (!/^0\d{9,10}$/.test(s.phone || '') || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email || '') || typeof s.demoPricing !== 'boolean' || !s.address?.trim() || s.address.length > 300) throw new Error('Kiểm tra SĐT, email và địa chỉ shop.');
    if(s.freeShipping!==undefined&&typeof s.freeShipping!=='boolean') throw new Error('Kiểm tra tùy chọn vận chuyển.');
    edits.store = { freeShipping:s.freeShipping??current.store.freeShipping, phone: s.phone, phoneDisplay: s.phone, email: s.email, address: s.address.trim(), demoPricing: s.demoPricing };
  }
  if(!current.products.some(p=>(edits.products[p.id]?.visible??p.visible)!==false))throw new Error('Cần giữ ít nhất một sản phẩm hiển thị.');
  await saveSetting(db, 'catalog', JSON.stringify(edits));
  return getCatalog(db,true);
}
async function key(secret) {
  if (!secret || secret.length < 32) throw new Error('Chưa có khóa cấu hình phía máy chủ.');
  return crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', encoder.encode(secret)), 'AES-GCM', false, ['encrypt','decrypt']);
}
const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const decode = str => Uint8Array.from(atob(str), x => x.charCodeAt(0));
export async function saveTelegram(db, env, input) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(env.HTA_SETTINGS_KEY), encoder.encode(JSON.stringify(input)));
  await saveSetting(db, 'telegram', JSON.stringify({ iv: encode(iv), value: encode(encrypted) }));
}
export async function runtimeEnv(db, env) {
  const raw = await setting(db, 'telegram'); if (!raw) return env;
  try {
    const { iv, value } = JSON.parse(raw);
    const data = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(iv) }, await key(env.HTA_SETTINGS_KEY), decode(value))));
    return { ...env, TELEGRAM_BOT_TOKEN: data.token, TELEGRAM_CHAT_ID: data.chatId, TELEGRAM_MESSAGE_THREAD_ID: data.threadId || '' };
  } catch { throw new Error('Không giải mã được cấu hình Telegram. Kiểm tra khóa máy chủ; không đổi khóa đang dùng.'); }
}
