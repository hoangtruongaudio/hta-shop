import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,readFileSync,rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openLocalDatabase } from '../server/local-database.mjs';
import { handleApi } from '../server/api.mjs';
import { passwordHash } from '../server/admin-auth.mjs';
import { saveTelegram,runtimeEnv,saveCatalog,getCatalog } from '../server/settings.mjs';
import { handleOrder } from '../server/orders.mjs';
import { retryNotifications,csvRows } from '../server/operations.mjs';
import { renderPage,seoFile,comparison,salePercent,priceMarkup } from '../server/pages.mjs';
const config={TELEGRAM_BOT_TOKEN:'123456:abcdefghijklmnopqrstuvwxyz0123456789',TELEGRAM_CHAT_ID:'123456789',HTA_SETTINGS_KEY:'a'.repeat(64)};
const sample=()=>({requestId:crypto.randomUUID(),items:[{id:'pro2',quantity:1,price:1}],customer:{name:'Khách kiểm tra',phone:'0900000000',address:'Địa chỉ kiểm tra không giao hàng',note:'Nội dung riêng tư'}});
function setup(t){const directory=mkdtempSync(path.join(os.tmpdir(),'hta-v5-'));const d=openLocalDatabase({databasePath:path.join(directory,'orders.sqlite')});t.after(()=>{d.close();rmSync(directory,{force:true,recursive:true});});return d;}
const request=(p,method='GET',data,headers={})=>new Request('https://shop.test'+p,{method,headers:{origin:'https://shop.test','content-type':'application/json',...headers},...(data?{body:JSON.stringify(data)}:{})});
const owner={userId:'site-owner',email:'owner@example.test'};
const context=d=>({db:d.db,env:{...config,HTA_ADMIN_EMAIL:owner.email},authMode:'hosted',user:owner,clientKey:'test'});
const h={'x-hta-admin':'1'};

test('quản trị chặn khách chưa đăng nhập, sai tài khoản và mutation khác nguồn',async t=>{const d=setup(t),ctx=context(d);assert.equal((await handleApi(request('/api/admin/orders'),{...ctx,user:null})).status,401);assert.equal((await handleApi(request('/api/admin/orders'),{...ctx,user:{...owner,email:'visitor@example.test'}})).status,401);assert.equal((await handleApi(request('/api/admin/status','PUT',{id:'x',status:'new'}),ctx)).status,403);assert.equal((await handleApi(request('/api/admin/status','PUT',{id:'x',status:'new'},{...h,origin:'https://other.test'}),ctx)).status,403);});
test('đăng nhập local có cookie HttpOnly; không tin header giả mạo danh tính',async t=>{const d=setup(t),salt='salt-test',password='password-test';const ctx={...context(d),authMode:'local',localAuth:{salt,passwordHash:await passwordHash(password,salt),secret:'s'.repeat(64)}};assert.equal((await handleApi(request('/api/admin/session','GET',null,{'oai-authenticated-user-email':owner.email}),ctx)).status,401);assert.equal((await handleApi(request('/api/admin/login','POST',{password:'wrong'},h),ctx)).status,401);const login=await handleApi(request('/api/admin/login','POST',{password},h),ctx);assert.equal(login.status,200);const cookie=login.headers.get('set-cookie');assert.match(cookie,/HttpOnly; SameSite=Strict/);assert.equal((await handleApi(request('/api/admin/session','GET',null,{cookie:cookie.split(';')[0]}),ctx)).status,200);assert.equal((await handleApi(request('/api/admin/session','GET',null,{cookie:cookie.split(';')[0]+'x'}),ctx)).status,401);});
test('chống dò mật khẩu và tra cứu bằng giới hạn lưu ở DB',async t=>{const d=setup(t),ctx={...context(d),authMode:'local',localAuth:{salt:'x',passwordHash:'x',secret:'x'}};for(let i=0;i<5;i++)assert.equal((await handleApi(request('/api/admin/login','POST',{password:'x'},h),ctx)).status,401);assert.equal((await handleApi(request('/api/admin/login','POST',{password:'x'},h),ctx)).status,429);for(let i=0;i<12;i++)assert.equal((await handleApi(request('/api/track','POST',{id:'none',phone:'0900000000'}),ctx)).status,404);assert.equal((await handleApi(request('/api/track','POST',{id:'none',phone:'0900000000'}),ctx)).status,429);});
test('giá sửa ở quản trị được tính phía server; ngừng bán được chặn',async t=>{const d=setup(t),c=await getCatalog(d.db),p=c.products.find(x=>x.id==='pro2');p.price=350000;const input={products:{pro2:{...p,available:true}},store:{...c.store,demoPricing:false}};await saveCatalog(d.db,input);const ctx={...context(d),env:{ORDER_TEST_MODE:'true'}};const r=await handleApi(request('/api/orders','POST',sample()),ctx);assert.equal((await r.json()).order.total,350000);input.products.pro2.available=false;await saveCatalog(d.db,input);assert.equal((await handleApi(request('/api/orders','POST',sample()),ctx)).status,400);input.products.pro2.realPhoto='javascript:alert(1)';await assert.rejects(saveCatalog(d.db,input));});
test('Telegram được mã hóa; API cấu hình không lộ Token, không gửi tin khi lưu',async t=>{const d=setup(t);await saveTelegram(d.db,config,{token:config.TELEGRAM_BOT_TOKEN,chatId:config.TELEGRAM_CHAT_ID});const raw=d.sqlite.prepare('SELECT value FROM app_settings WHERE key=?').get('telegram').value;assert(!raw.includes(config.TELEGRAM_BOT_TOKEN));assert.equal((await runtimeEnv(d.db,config)).TELEGRAM_BOT_TOKEN,config.TELEGRAM_BOT_TOKEN);await assert.rejects(runtimeEnv(d.db,{HTA_SETTINGS_KEY:'b'.repeat(64)}));let calls=[];const ctx={...context(d),fetchImpl:async(url)=>{calls.push(url);return Response.json({ok:true,result:{}});}};const r=await handleApi(request('/api/admin/telegram','PUT',{token:config.TELEGRAM_BOT_TOKEN,chatId:config.TELEGRAM_CHAT_ID},h),ctx);assert.equal(r.status,200);assert.equal(calls.length,2);assert(calls.every(x=>!x.includes('/sendMessage')));const status=JSON.stringify(await (await handleApi(request('/api/admin/telegram'),ctx)).json());assert(!status.includes(config.TELEGRAM_BOT_TOKEN));assert(!status.includes(config.TELEGRAM_CHAT_ID));});
test('tra cứu cần mã và SĐT, không trả địa chỉ/ghi chú; trạng thái cập nhật bền vững',async t=>{const d=setup(t),ctx=context(d);const r=await handleOrder(request('/api/orders','POST',sample()),{orders:d.orders,env:{ORDER_TEST_MODE:'true'}}),o=(await r.json()).order;assert.equal((await handleApi(request('/api/track','POST',{id:o.id,phone:'0911111111'}),ctx)).status,404);await handleApi(request('/api/admin/status','PUT',{id:o.id,status:'packing'},h),ctx);const tracked=await (await handleApi(request('/api/track','POST',{id:o.id,phone:'+84 900 000 000'}),ctx)).json();assert.equal(tracked.order.status,'packing');assert(!JSON.stringify(tracked).includes('Địa chỉ kiểm tra'));assert(!JSON.stringify(tracked).includes('Nội dung riêng tư'));assert.equal((await handleApi(request('/api/admin/status','PUT',{id:o.id,status:'arbitrary'},h),ctx)).status,400);});
test('hàng đợi đợi đến hạn, gửi lại có khóa chống trùng và không gửi đơn thử',async t=>{const d=setup(t);let calls=0;const failed=await handleOrder(request('/api/orders','POST',sample()),{orders:d.orders,env:config,fetchImpl:async()=>Response.json({ok:false,error_code:503},{status:503})});assert.equal(failed.status,202);const ctx={db:d.db,orders:d.orders,env:config,fetchImpl:async()=>{calls++;return Response.json({ok:true,result:{message_id:12}});}};assert.equal((await retryNotifications(ctx)).sent,0);d.sqlite.prepare('UPDATE orders SET retry_after=0').run();await Promise.all([retryNotifications(ctx),retryNotifications(ctx)]);assert.equal(calls,1);assert.equal(d.sqlite.prepare('SELECT notification_status FROM orders').get().notification_status,'sent');const input=sample();await handleOrder(request('/api/orders','POST',input),{orders:d.orders,env:{ORDER_TEST_MODE:'true'}});await retryNotifications(ctx);assert.equal(calls,1);});
test('CSV chặn công thức; lọc/phân trang không đưa dữ liệu ra endpoint công khai',async t=>{const d=setup(t);const p=sample();p.customer.name='=WEBSERVICE("test")';await handleOrder(request('/api/orders','POST',p),{orders:d.orders,env:{ORDER_TEST_MODE:'true'}});const ctx=context(d);const list=await (await handleApi(request('/api/admin/orders?q=0900000000&status=new&page=1'),ctx)).json();assert.equal(list.total,1);const csv=csvRows(list.orders);assert.match(csv,/'=WEBSERVICE/);assert.equal((await handleApi(request('/api/admin/export'),{...ctx,user:null})).status,401);assert.equal((await handleApi(request('/api/maintenance/retry-notifications','POST',{}, {'x-hta-background':'1'}),ctx)).status,403);});
test('URL sản phẩm có HTML và metadata riêng; giá minh họa không đưa vào Offer',async t=>{const d=setup(t),html=readFileSync(new URL('../templates/storefront.html',import.meta.url),'utf8');await saveCatalog(d.db,{store:{...(await getCatalog(d.db)).store,demoPricing:true}});const response=await renderPage(request('/san-pham/pro2'),html,{db:d.db}),source=await response.text();assert.match(source,/<title>Pro Gen 2/);assert.match(source,/rel="canonical"/);assert.match(source,/id="server-product"/);assert.match(source,/application\/ld\+json/);assert(!source.includes('"@type":"Offer"'));assert.match(source,/<base href="\/">/);assert.equal((await renderPage(request('/san-pham/unknown'),html,{db:d.db})).status,404);const robots=await(await seoFile(request('/robots.txt'),{db:d.db})).text();assert.match(robots,/Disallow: \//);});
test('giá thay đổi giữa lúc xem và gửi đơn yêu cầu khách xác nhận lại trước khi lưu',async t=>{const d=setup(t),payload={...sample(),expectedTotal:1},ctx={...context(d),env:{ORDER_TEST_MODE:'true'}};const response=await handleApi(request('/api/orders','POST',payload),ctx);assert.equal(response.status,409);const data=await response.json();assert.equal(data.catalogChanged,true);assert.equal(d.sqlite.prepare('SELECT COUNT(*) AS n FROM orders').get().n,0);payload.expectedTotal=data.total;assert.equal((await handleApi(request('/api/orders','POST',payload),ctx)).status,200);});


test('gợi ý chọn mẫu theo danh mục hiện hành: giá thấp nhất, bỏ mẫu ngừng bán, thoát HTML',()=>{
 const product=(id,price,available=true)=>({id,price,available,name:id==='ap2'?'Air <2>':id,media:{product:'/assets/test.webp'}});
 const products=[product('pro2-anc',269000),product('ap4-anc',299000,false),product('ap2',159000),product('pro2',99000)];
 const html=comparison(products,{demoPricing:true});
 const picks=html.match(/<div class="compare-picks"[\s\S]*?<div class="compare-navigation"/)[0];
 assert.match(picks,/data-product-link="pro2-anc"/); assert.match(picks,/data-product-link="pro2"/);
 assert.doesNotMatch(picks,/data-product-link="ap4-anc"/); assert.match(picks,/99\.000đ/); assert.match(picks,/Giá minh họa/);
 assert.match(html,/Air &lt;2&gt;/);
 const allStopped=comparison(products.map(p=>({...p,available:false})),{demoPricing:false});
 assert.doesNotMatch(allStopped,/<a class="compare-pick"/);
});

test('tư liệu mic/pin cần điều kiện thử, ngày hợp lệ và URL an toàn; lưu bền, không xóa trường bị bỏ qua',async t=>{
 const d=setup(t);const c=await getCatalog(d.db),p=c.products[0];
 const edit={name:p.name,price:p.price,tagline:p.tagline,description:p.description,available:true};
 const save=proof=>saveCatalog(d.db,{products:{[p.id]:{...edit,...proof}}});
 await assert.rejects(save({micAudioUrl:'https://example.test/mic.mp3'}),/môi trường/);
 await assert.rejects(save({batteryMusic:'4 giờ'}),/ngày đo/);
 await assert.rejects(save({batteryMusic:'4 giờ',batteryConditions:'50%, ANC tắt',batteryTestDate:'2026-02-30'}),/Ngày thử pin/);
 await assert.rejects(save({micAudioUrl:'javascript:alert(1)',micTestNotes:'Trong phòng'}),/đường dẫn/);
 await assert.rejects(save({popupPhoto:'data:image/png;base64,abc'}),/đường dẫn/);
 await assert.rejects(save({micTestNotes:'x'.repeat(601)}),/quá dài/);
 const proof={micAudioUrl:'https://example.test/mic.mp3',micTestNotes:'Máy thử, trong phòng, không hậu kỳ',popupPhoto:'/assets/popup.webp',batteryMusic:'Kết quả thử nghiệm fixture',batteryConditions:'Fixture âm lượng 50%, ANC tắt',batteryTestDate:'2026-01-01'};
 await save(proof);
 const saved=(await getCatalog(d.db)).products[0];for(const [k,v]of Object.entries(proof))assert.equal(saved[k],v);
 await save({price:p.price+1000});const retained=(await getCatalog(d.db)).products[0];assert.equal(retained.micAudioUrl,proof.micAudioUrl);assert.equal(retained.batteryMusic,proof.batteryMusic);
 const other=c.products[1];await saveCatalog(d.db,{products:{[other.id]:{name:other.name,price:other.price,tagline:other.tagline,description:other.description,available:true}}});assert.equal((await getCatalog(d.db)).products[0].popupPhoto,proof.popupPhoto);
});


test('sale tính theo giá bán thật, không làm tròn tăng; giá gốc tùy chọn được lưu và kiểm tra',async t=>{
  const d=setup(t),c=await getCatalog(d.db),p={...c.products[0],price:269000,originalPrice:399000};
  assert.equal(salePercent(p),32);assert.match(priceMarkup(p),/SALE OFF 32%/);assert.match(priceMarkup(p),/<del/);
  assert(!priceMarkup({...p,originalPrice:null}).includes('SALE OFF'));
  assert(!priceMarkup({...p,originalPrice:269000}).includes('<del'));
  await saveCatalog(d.db,{products:{[p.id]:p}});
  assert.equal((await getCatalog(d.db)).products[0].originalPrice,399000);
  const legacy={...p};delete legacy.originalPrice;
  await saveCatalog(d.db,{products:{[p.id]:legacy}});
  assert.equal((await getCatalog(d.db)).products[0].originalPrice,399000);
  for(const originalPrice of [200000,-1,'399000',Infinity])await assert.rejects(saveCatalog(d.db,{products:{[p.id]:{...p,originalPrice}}}));
  await saveCatalog(d.db,{products:{[p.id]:{...p,originalPrice:null}}});
  assert.equal((await getCatalog(d.db)).products[0].originalPrice,null);
});
test('miễn phí vận chuyển lưu bền và chính sách khớp với tùy chọn hiện hành',async t=>{
  const d=setup(t),c=await getCatalog(d.db);
  assert.equal(c.store.freeShipping,true);
  const template=readFileSync(new URL('../templates/storefront.html',import.meta.url),'utf8');
  const html=await(await renderPage(request('/chinh-sach/giao-hang'),template,{db:d.db})).text();
  assert.match(html,/Miễn phí vận chuyển cho đơn đặt trên website/);assert(!html.includes('chưa bao gồm phí vận chuyển'));
  await saveCatalog(d.db,{store:{...c.store,freeShipping:false}});
  assert.equal((await getCatalog(d.db)).store.freeShipping,false);
  const noFree=await(await renderPage(request('/san-pham/pro2'),template,{db:d.db})).text();
  assert.match(noFree,/data-shipping-notice>Phí vận chuyển/);
});
