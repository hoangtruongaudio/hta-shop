import { getPolicy, specsFor } from './pages.mjs';

export const modelId = '@cf/google/gemma-4-26b-a4b-it';
export const supportLabels = {
  staff: 'Gặp nhân viên', cancel: 'Yêu cầu hủy đơn', address: 'Đổi thông tin nhận hàng', warranty: 'Yêu cầu bảo hành',
  other: 'Cần hỗ trợ tư vấn'
};
export const normalize = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ','d').replace(/[^a-z0-9]+/g,' ').trim();
const phonePattern = /(?:\+?84|0)(?:[ .()-]*\d){9,10}\b/g;
export const cleanMessage = value => value.replace(/[\x00-\x1f\x7f]+/g, ' ').replace(phonePattern,'[đã ẩn số điện thoại]')
  .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[đã ẩn email]').replace(/HTA-\d{6}-[a-f0-9]{8}/gi,'[đã ẩn mã đơn]').trim();

const money = value => new Intl.NumberFormat('vi-VN').format(value) + ' ₫';
const aliases = {
  'pro2-anc': ['pro 2 anc', 'pro gen 2 anc'], 'ap4-anc': ['air 4 anc','air 4','air4'],
  ap3: ['air 3','air3'], ap2: ['air 2','air2'], pro2: ['pro 2','pro gen 2']
};
const glossary = {
  anc: 'ANC giảm tiếng ồn môi trường bạn nghe thấy. Chế độ xuyên âm giúp nghe âm thanh xung quanh. Hiệu quả còn tùy cách đeo và môi trường.',
  enc: 'ENC hỗ trợ giảm tiếng ồn nền cho mic khi đàm thoại. Bạn có thể xem bản thu thử nếu shop đã đăng cho mẫu đó.',
  popup: 'Popup là bảng thông tin có thể hiện khi kết nối, ví dụ mức pin. Popup phụ thuộc điện thoại, hệ điều hành và phiên bản tai nghe.',
  audio: 'Cảm nhận âm thanh phụ thuộc kiểu đeo, độ vừa tai và nội dung nghe. Shop có thể tư vấn theo nhu cầu nghe nhạc, xem phim hoặc gọi điện của bạn.'
};
const names = products => products.flatMap(p => [p.name,p.id,...(aliases[p.id] || [])].map(normalize).map(alias => ({alias,p})))
  .sort((a,b) => b.alias.length-a.alias.length);

function mentioned(text, products) {
  const found = new Map();
  let rest = ' ' + text + ' ';
  for (const {alias,p} of names(products)) {
    if (alias && rest.includes(' '+alias+' ')) {
      found.set(p.id,p);
      rest = rest.replaceAll(' '+alias+' ', ' ');
    }
  }
  return [...found.values()];
}

function budget(text) {
  const match = text.match(/\b(\d{1,9})(?:[,.](\d{1,3}))?\s*(nghin|ngan|trieu|vnd|dong|k|d)\b/i);
  if (match) {
    const [,whole,fraction='',unit] = match;
    if (/^(k|nghin|ngan|trieu)$/i.test(unit)) return Number(whole+'.'+(fraction || '0')) * (/^trieu$/i.test(unit) ? 1e6 : 1000);
    return fraction.length===3 ? Number(whole+fraction) : Number(whole);
  }
  const separated = text.match(/\b\d{1,3}(?:[,.]\d{3}){1,2}\b/)?.[0];
  if (separated) return Number(separated.replace(/[.,]/g,''));
  return Number(text.match(/\b\d{5,7}\b/)?.[0]) || null;
}

function policySummary(key, store) {
  const paragraphs = [...getPolicy(key,store).body.matchAll(/<p>(.*?)<\/p>/g)].map(match => match[1]);
  return paragraphs.slice(0,2).join(' ');
}

export function cards(products, store, ids) {
  return ids.map(id => products.find(p => p.id === id)).filter(Boolean).map(p => ({
    id: p.id, name: p.name, price: p.price, image: p.media?.product || null,
    available: p.available !== false, demo: store.demoPricing === true
  }));
}

export function advise(raw, catalog, faqs, history) {
  const {products, store} = catalog;
  const text = normalize(raw);
  const fromText = mentioned(text, products);
  const subject = fromText.length ? fromText : /\b(mau nay|cai nay|no|mau do)\b/.test(text)
    ? mentioned(normalize(history.at(-1)?.text || ''), products).slice(0,1) : [];
  const selling = products.filter(p => p.available !== false).sort((a,b) => a.price-b.price);
  const support = /\b(huy|bo) (don|hang)\b/.test(text) ? 'cancel'
    : /\b(doi|sua|thay doi) (dia chi|thong tin nhan|so dien thoai)\b/.test(text) ? 'address'
      : /\b(yeu cau bao hanh|gui bao hanh|can bao hanh|bi loi|bao hanh don)\b/.test(text) ? 'warranty' : null;
  if (support || /\b(tra cuu|kiem tra don|trang thai don|don (cua toi|den dau))\b/.test(text)) {
    return {text: support ? 'Hãy nhập mã đơn và SĐT đặt hàng, sau đó xác nhận gửi yêu cầu cho nhân viên. Nếu đơn đã bàn giao, shop sẽ kiểm tra khả năng hỗ trợ với đơn vị giao hàng.' : 'Bạn nhập mã đơn và SĐT đặt hàng để xem trạng thái.', action: support || 'track', topic:'orders'};
  }
  if (/\b(nhan vien|gap shop|goi shop|nguoi that)\b/.test(text)) return {handoff:'staff',topic:'support'};
  if (/\b(bao hanh|doi tra|doi moi)\b/.test(text)) return {text:policySummary('bao-hanh',store), link:'/chinh-sach/bao-hanh', topic:'policy'};
  if (/\b(giao hang|van chuyen|ship|thanh toan|cod)\b/.test(text)) return {text:policySummary('giao-hang',store), link:'/chinh-sach/giao-hang', topic:'policy'};
  if (/\b(dat hang|cach mua|thanh toan gio|them vao gio)\b/.test(text)) return {text:'Chọn mẫu, thêm vào giỏ, kiểm tra số lượng rồi mở Đặt hàng. Điền thông tin nhận hàng và xác nhận gửi. Shop sẽ liên hệ để xác nhận trước khi giao.',topic:'checkout'};
  const faq = faqs.find(entry => text === normalize(entry.question) || text.includes(normalize(entry.question)));
  if (faq) return {text:faq.answer,topic:'faq'};
  const cap = budget(raw.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d'));
  const previousQuestion = history.findLast(message => message.role==='customer')?.text || '';
  const needsText = cap && /^(?:(?:toi|minh|em|duoi|tam|khoang|ngan sach|co) )*[0-9]/.test(text)
    ? text+' '+normalize(previousQuestion) : text;
  const wantsAnc = /\b(anc|khu on|chong on)\b/.test(needsText) && !/\b(la gi|nghia la gi|giai thich)\b/.test(text);
  const wantsEnc = /\b(enc|dam thoai|goi dien|hop online)\b/.test(needsText) && !/\b(la gi|giai thich)\b/.test(text);
  if (subject.length) {
    const summaries = subject.map(p => {
      const specs = p.specs.filter(([label]) => /kiểu|kết nối|xuyên âm|tiện ích|pin|đàm thoại|micro|thiết kế/i.test(label)).slice(0,6);
      return p.name + ' · ' + money(p.price) + (store.demoPricing ? ' (giá minh họa)' : '') +
        (p.available === false ? ' · Tạm ngừng nhận đơn.' : ' · Đang nhận đơn.') +
        (specs.length ? '\n'+specs.map(([label,value]) => label+' — '+value).join('\n') : '');
    });
    const unavailable = subject.some(p => p.available === false);
    const alternatives = unavailable || /\b(thay the|lien quan|tuong tu)\b/.test(text);
    const extra = alternatives ? selling.filter(p => !subject.includes(p)).sort((a,b) => Math.abs(a.price-subject[0].price)-Math.abs(b.price-subject[0].price)).slice(0,2) : [];
    const compatibility = /\b(popup|tuong thich|iphone|android|ket noi)\b/.test(text) ? (subject[0].details?.faqs?.find(f => /popup/i.test(f.question))?.answer || glossary.popup) : '';
    return {text:[...summaries,compatibility,extra.length ? 'Bạn có thể xem thêm các mẫu đang nhận đơn bên dưới.' : ''].filter(Boolean).join('\n\n'),
      ids:[...subject,...extra].slice(0,4).map(p=>p.id),topic:subject.length>1?'compare':'catalog'};
  }
  if (/\b(la gi|nghia la gi|giai thich)\b/.test(text)) {
    const explain = ['anc','enc','popup'].filter(term => text.split(' ').includes(term)).map(term => glossary[term]);
    if (explain.length) return {text:explain.join('\n\n'),topic:'features'};
  }
  const compare = /\b(so sanh|khac nhau)\b/.test(text);
  if (compare && /\banc\b/.test(text) && /\benc\b/.test(text)) {
    return {text:glossary.anc+'\n\n'+glossary.enc,topic:'features'};
  }
  if (cap || wantsAnc || wantsEnc || compare || /\b(gia|ton kho|con hang|dang ban|re nhat|gia tot)\b/.test(text)) {
    const term = p => normalize(p.specs.map(([,v])=>v).join(' '));
    const relevant = selling.filter(p => (!cap || p.price <= cap) &&
      (!wantsAnc || /\bco anc\b/.test(term(p).replaceAll('khong co anc',''))) &&
      (!wantsEnc || /\benc\b/.test(term(p))));
    const matches = relevant.slice(0,compare?4:3);
    if (!matches.length) {
      const alternative = selling.filter(p => !cap || p.price <= cap).slice(0,2);
      return {text:alternative.length ? 'Chưa thấy mẫu đang nhận đơn có đủ thông tin để khớp các tiêu chí. Đây là một số lựa chọn theo mức giá bạn nêu.' :
        'Chưa thấy mẫu đang nhận đơn trong khoảng bạn yêu cầu. Bạn muốn điều chỉnh ngân sách hoặc nhờ shop chọn giúp?',ids:alternative.map(p=>p.id),topic:'catalog'};
    }
    return {text:compare ? matches.map(p => p.name+' · '+specsFor(p).fit+' · '+specsFor(p).anc).join('\n') :
      (wantsAnc ? glossary.anc+'\n\n' : wantsEnc ? glossary.enc+'\n\n' : '')+
      'Các mẫu phù hợp đang nhận đơn'+(cap?' trong ngân sách '+money(cap):'')+'.',ids:matches.map(p=>p.id),topic:compare?'compare':'catalog'};
  }
  if (/\b(popup|tuong thich|iphone|android|bluetooth|ket noi)\b/.test(text)) return {text:glossary.popup+' Bạn đang dùng mẫu điện thoại và tai nghe nào?',topic:'features'};
  if (/\b(am thanh|bass|nghe nhac|choi game)\b/.test(text)) return {text:glossary.audio+' Bạn dự định chi khoảng bao nhiêu?',topic:'features'};
  if (/\b(xin chao|chao|alo|hello|tu van|ngan sach|chon tai nghe)\b/.test(text)) return {text:'Chào bạn! Bạn ưu tiên nghe nhạc, gọi điện hay khử ồn? Bạn dự định chi khoảng bao nhiêu và thích kiểu đeo có nút silicone hay kiểu mở?',topic:'advice'};
  return null;
}

// Send only words belonging to the store vocabulary, never the original transcript.
// The model selects an index; it cannot generate customer-facing facts or invoke tools.
export function modelQuestion(text, catalog, faqs) {
  const choices = [
    {label:'unknown', text:''},
    {label:'chon tai nghe ngan sach nhu cau', text:'Bạn muốn ưu tiên kiểu đeo, khử ồn hay đàm thoại? Bạn dự định chi khoảng bao nhiêu?'},
    {label:'chinh sach giao hang van chuyen thanh toan', text:policySummary('giao-hang',catalog.store),link:'/chinh-sach/giao-hang'},
    {label:'chinh sach bao hanh doi tra', text:policySummary('bao-hanh',catalog.store),link:'/chinh-sach/bao-hanh'},
    {label:'popup ghep doi ket noi tuong thich', text:glossary.popup+' Bạn cho mình biết mẫu điện thoại và tai nghe nhé.'},
    ...faqs.slice(0,8).map(f=>({label:normalize(f.question),text:f.answer})),
    ...catalog.products.slice(0,10).map(p=>({label:normalize(p.name)+' '+normalize(p.category || ''),text:'Bạn có thể mở trang sản phẩm để xem thông tin đang được shop công bố.',ids:[p.id]}))
  ];
  const words = new Set(choices.slice(1,5).map(c=>c.label).join(' ').split(' '));
  for (const p of catalog.products) for (const word of normalize(p.id).split(' ')) words.add(word);
  const query = normalize(text).split(' ').filter(word=>words.has(word)).slice(0,28).join(' ');
  if (!query) return null;
  return { query, choices };
}
