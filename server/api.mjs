import { readProductContent, writeProductContent } from './product-content.mjs';
import { handleChat, handleAdminChat } from './chatbot.mjs';
import { attributeChatOrder } from './chatbot-store.mjs';
import { lookupOrder } from './order-tracking.mjs';
import { handleOrder, telegramReady } from './orders.mjs';
import { createOrderStore } from './d1-orders.mjs';
import { getCatalog, saveCatalog, runtimeEnv, saveTelegram, saveSetting, setting } from './settings.mjs';
import { adminIdentity, mutationAllowed, loginCookie } from './admin-auth.mjs';
import { json, statuses, listOrders, rateLimit, retryNotifications, csvRows } from './operations.mjs';
async function body(request,max=24000) {
  if (!request.headers.get('content-type')?.includes('application/json')) throw new Error('Cần gửi dữ liệu JSON.');
  const raw = await request.text(); if (raw.length > max) throw new Error('Nội dung quá dài.'); return JSON.parse(raw);
}
export async function handleApi(request, ctx) {
  const url = new URL(request.url), path = url.pathname;
  const { db, env: sourceEnv = {}, fetchImpl = fetch } = ctx;
  if (!db) return json({ ok:false, message:'Chưa có cơ sở dữ liệu.' }, 503);
  if (path.startsWith('/api/chat/')) return handleChat(request,ctx,body);
  const orders = createOrderStore(db);
  // This shared worker endpoint is gated by Sites owner-private access. Disable before widening the Site audience.
  if (path === '/api/maintenance/retry-notifications') {
    if (ctx.authMode !== 'hosted' || sourceEnv.HTA_PRIVATE_UPDATER !== 'true') return json({ok:false},403);
    if (request.method === 'GET') return json({ok:true,lastRun:JSON.parse(await setting(db,'outbox_last_run') || 'null')});
    if (request.method !== 'POST' || request.headers.get('x-hta-background') !== '1') return json({ok:false},403);
    const env=await runtimeEnv(db,sourceEnv);
    const result={at:Date.now(),...await retryNotifications({db,orders,env,fetchImpl})};
    await saveSetting(db,'outbox_last_run',JSON.stringify(result));return json({ok:true,...result});
  }
  if (path.startsWith('/api/admin/')) {
    if (request.method !== 'GET' && !mutationAllowed(request)) return json({ ok:false, message:'Yêu cầu quản trị khác nguồn bị từ chối.' }, 403);
    if (path === '/api/admin/login' && request.method === 'POST') {
      if (ctx.authMode !== 'local') return json({ ok:false, message:'Dùng đăng nhập ChatGPT trên bản trực tuyến.' }, 400);
      if (!await rateLimit(db,'login',ctx.clientKey,5)) return json({ ok:false, message:'Thử lại sau 10 phút.' },429);
      const input = await body(request);
      const cookie = await loginCookie(String(input.password || ''), ctx.localAuth, url.origin);
      return cookie ? json({ ok:true },200,{'set-cookie':cookie}) : json({ ok:false,message:'Mật khẩu chưa đúng.' },401);
    }
    const identity = await adminIdentity(request,ctx);
    if (!identity) return json({ ok:false, hosted:ctx.authMode==='hosted', message:'Cần đăng nhập tài khoản chủ shop.' },401);
    if (path === '/api/admin/session') return json({ok:true,identity});
    if (path === '/api/admin/logout' && request.method === 'POST') return json({ok:true},200,{'set-cookie':'hta_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'});
    if(path==='/api/admin/products'&&request.method==='POST'){try{return json({ok:true,...await saveCatalog(db,{create:await body(request)})});}catch(e){return json({ok:false,message:e.message},400);}}
    if (path === '/api/admin/product-content' && ['GET','PUT'].includes(request.method)) {
      const current = await readProductContent(db,url.searchParams.get('id'),true);
      if (!current) return json({ok:false,message:'Không tìm thấy sản phẩm.'},404);
      if (request.method === 'GET') return json(current.record);
      try {
        const record = await writeProductContent(db,current,await body(request,128000));
        if (!record) return json({ok:false,message:'Nội dung đã thay đổi ở cửa sổ khác. Hãy sao chép phần đang sửa và mở lại trình chỉnh sửa.'},409);
        return json(record);
      } catch (error) { return json({ok:false,message:error.message},400); }
    }
    if (path === '/api/admin/catalog') {
      if (request.method === 'GET') return json(await getCatalog(db,true));
      if (request.method === 'PUT') { try { return json({ok:true,...await saveCatalog(db, await body(request,512000))}); } catch (e) { return json({ok:false,message:e.message},400); } }
    }
    if (path === '/api/admin/chat' || path === '/api/admin/chat/config') return handleAdminChat(request,ctx,body);
    const env = await runtimeEnv(db,sourceEnv);
    if (path === '/api/admin/telegram') {
      if (request.method === 'GET') return json({configured:telegramReady(env),testMode:env.ORDER_TEST_MODE==='true',canSave:Boolean(env.HTA_SETTINGS_KEY),chatId:env.TELEGRAM_CHAT_ID ? '…'+env.TELEGRAM_CHAT_ID.slice(-4):''});
      if (request.method === 'PUT') {
        const input = await body(request);
        if (!telegramReady({TELEGRAM_BOT_TOKEN:input.token,TELEGRAM_CHAT_ID:input.chatId}) || (input.threadId && !/^\d+$/.test(input.threadId))) return json({ok:false,message:'Bot Token, Chat ID hoặc chủ đề chưa hợp lệ.'},400);
        try {
          for (const [method,args] of [['getMe',{}],['getChat',{chat_id:input.chatId}]]) {
            const response = await fetchImpl(`https://api.telegram.org/bot${input.token}/${method}`, {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(8000)});
            const data = await response.json(); if (!response.ok || !data.ok) throw new Error('not_ready');
          }
          await saveTelegram(db,sourceEnv,{token:input.token,chatId:input.chatId,threadId:input.threadId||''});
          return json({ok:true,message:'Đã kiểm tra bot và lưu cấu hình. Chưa gửi tin nhắn thử.'});
        } catch { return json({ok:false,message:'Chưa xác minh được bot/Chat ID. Mở cuộc trò chuyện với bot, nhấn Start rồi kiểm tra lại.'},400); }
      }
    }
    if (path === '/api/admin/orders' && request.method === 'GET') return json(await listOrders(db,url.searchParams.get('q')||'',url.searchParams.get('status')||'',Math.max(1,Math.min(10000,Math.floor(Number(url.searchParams.get('page')))||1))));
    if (path === '/api/admin/export' && request.method === 'GET') {
      // Export exactly the selected page; bounded and predictable for large stores.
      const result = await listOrders(db,url.searchParams.get('q')||'',url.searchParams.get('status')||'',Math.max(1,Math.min(10000,Math.floor(Number(url.searchParams.get('page')))||1)));
      return new Response(csvRows(result.orders),{headers:{'content-type':'text/csv; charset=utf-8','content-disposition':'attachment; filename="don-hang.csv"','cache-control':'no-store'}});
    }
    if (path === '/api/admin/status' && request.method === 'PUT') {
      const input = await body(request); if (!Object.hasOwn(statuses,input.status)) return json({ok:false,message:'Trạng thái chưa hợp lệ.'},400);
      const result = await db.prepare('UPDATE orders SET order_status=? WHERE order_id=?').bind(input.status,input.id).run();
      return json({ok:result.meta.changes>0});
    }
    if (path === '/api/admin/retry' && request.method === 'POST') {
      const input = await body(request); let requestId;
      if (input.id) requestId = (await db.prepare('SELECT request_id FROM orders WHERE order_id=?').bind(String(input.id)).first())?.request_id;
      if (input.id && !requestId) return json({ok:false,message:'Không tìm thấy đơn.'},404);
      return json({ok:true,...await retryNotifications({db,orders,env,fetchImpl},{requestId,force:Boolean(requestId)})});
    }
    return json({ok:false},405);
  }
  if (path === '/api/product-content' && request.method === 'GET') {
    const current = await readProductContent(db,url.searchParams.get('id'));
    return current ? json({content:current.record.content}) : json({ok:false},404);
  }
  if (path === '/api/catalog' && request.method === 'GET') return json(await getCatalog(db));
  if (path === '/api/track' && request.method === 'POST') {
    if (request.headers.get('origin') !== url.origin) return json({ok:false},403);
    if (!await rateLimit(db,'track',ctx.clientKey,12)) return json({ok:false,message:'Bạn vui lòng thử lại sau 10 phút.'},429);
    const input = await body(request);
    const order = await lookupOrder(db,input.id,input.phone);
    if (!order) return json({ok:false,message:'Chưa tìm thấy đơn khớp mã và SĐT. Kiểm tra lại hoặc liên hệ shop.'},404);
    return json({ok:true,order});
  }
  if (path === '/api/store-status' && request.method === 'GET') {
    const [env,c] = await Promise.all([runtimeEnv(db,sourceEnv),getCatalog(db)]);
    return json({ready:telegramReady(env)||env.ORDER_TEST_MODE==='true',testMode:env.ORDER_TEST_MODE==='true',demoPricing:c.store.demoPricing===true});
  }
  if (path === '/api/orders') {
    const [env,c] = await Promise.all([runtimeEnv(db,sourceEnv),getCatalog(db)]);
    const response = await handleOrder(request,{env,orders,fetchImpl,clientKey:ctx.clientKey,productCatalog:new Map(c.products.map(p=>[p.id,p])),shopConfig:c.store});
    if (response.ok && request.headers.get('cookie')?.includes('hta_chat=')) {
      try { const {order,duplicate} = await response.clone().json(); if (order && !duplicate) await attributeChatOrder(db,request,order); }
      catch { /* Chat analytics must not affect the checkout response. */ }
    }
    return response;
  }
  return json({ok:false,message:'Không tìm thấy chức năng.'},404);
}
