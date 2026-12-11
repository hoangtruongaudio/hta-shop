import test from 'node:test';
import assert from 'node:assert/strict';
import { handleApi } from '../server/api.mjs';
import { openLocalDatabase } from '../server/local-database.mjs';
import { purgeChats } from '../server/chatbot-store.mjs';
import { modelId } from '../server/chatbot-advice.mjs';
import { getCatalog,saveSetting } from '../server/settings.mjs';

const origin='https://shop.test';
const envDefaults={HTA_SITE_URL:origin, HTA_ADMIN_EMAIL:'owner@example.test', TELEGRAM_BOT_TOKEN:'123456:abcdefghijklmnopqrstuvwxyz0123456789',TELEGRAM_CHAT_ID:'1234'};
function fixture(t, overrides={}) {
  const database=openLocalDatabase({databasePath:':memory:'});
  t.after(()=>database.close());
  const sent=[];
  const ctx={db:database.db,clientKey:'visitor',env:{...envDefaults,...overrides.env},authMode:'hosted',
    fetchImpl:async (url,init)=>{
      sent.push({url,data:JSON.parse(init.body)});
      return Response.json({ok:true,result:{message_id:sent.length,chat:{id:1234}}});
    },...overrides.context};
  async function call(path, {method='GET',data,cookie,admin=false,headers={}}={}) {
    const response=await handleApi(new Request(origin+'/api/'+path,{method,headers:{origin,...(cookie?{cookie}:{}),
      ...(data?{'content-type':'application/json'}:{}),...(admin?{'x-hta-admin':'1'}:{}),...headers},body:data?JSON.stringify(data):undefined}),
      {...ctx,user:admin?{email:'owner@example.test',userId:'owner'}:null});
    return {status:response.status,result:await response.json(),headers:response.headers};
  }
  async function start() {
    const response=await call('chat/session',{method:'POST'});
    assert.equal(response.status,200);
    assert.match(response.headers.get('set-cookie'),/HttpOnly.*SameSite=Strict.*Secure/);
    return {cookie:response.headers.get('set-cookie').split(';')[0],id:response.result.id};
  }
  const ask=(session,text,clientId=crypto.randomUUID())=>call('chat/message',{method:'POST',cookie:session.cookie,data:{text,clientId}});
  return {call,start,ask,sent,ctx,...database};
}

test('khôi phục phiên từ cookie và không đọc được lịch sử bằng mã hội thoại',async t=>{
  const h=fixture(t);
  const session=await h.start();
  const key=crypto.randomUUID();
  const a=await h.ask(session,'Tai nghe dưới 250k',key);
  assert.equal(a.status,200);
  assert.ok(a.result.messages.at(-1).products.length>0);
  assert.ok(a.result.messages.at(-1).products.every(p=>p.price<=250000 && p.available));
  assert.equal((await h.ask(session,'Tai nghe dưới 250k',key)).result.messages.length,2);
  assert.deepEqual((await h.call('chat/session?id='+session.id)).result.messages,[]);
  const cookie2=(await h.start()).cookie;
  assert.deepEqual((await h.call('chat/session?id='+session.id,{cookie:cookie2})).result.messages,[]);
  assert.equal((await h.call('chat/message',{method:'POST',cookie:session.cookie,data:{text:'Xin chào',clientId:key},headers:{origin:'https://other.test'}})).status,403);
  assert.equal((await h.ask(session,'a'.repeat(501))).status,400);
  assert.equal((await h.call('chat/session',{method:'DELETE',cookie:session.cookie})).status,200);
  assert.equal(h.sqlite.prepare('SELECT count(*) count FROM chat_messages').get().count,0);
});

test('giá và trạng thái nhận đơn lấy từ bản ghi quản trị, kèm lựa chọn thay thế',async t=>{
  const h=fixture(t);
  await saveSetting(h.db,'catalog',JSON.stringify({products:{ap2:{price:170000,available:false},'pro2-anc':{visible:false}}}));
  const session=await h.start();
  const {result}=await h.ask(session,'Air 2 còn hàng không?');
  const answer=result.messages.at(-1);
  assert.match(answer.text,/170\.000.*Tạm ngừng/);
  assert.equal(answer.products[0].available,false);
  assert.ok(answer.products.slice(1).every(p=>p.available && p.id!=='pro2-anc'));
  assert.equal((await getCatalog(h.db)).products.some(p=>p.id==='pro2-anc'),false);
});

test('đơn được xác minh, yêu cầu hủy cần xác nhận và dùng nguyên hệ thống đơn hàng',async t=>{
  const h=fixture(t);
  const session=await h.start();
  await h.ask(session,'Tư vấn chọn tai nghe');
  const {result:receipt}=await h.call('orders',{method:'POST',cookie:session.cookie,data:{
    requestId:crypto.randomUUID(),items:[{id:'ap2',quantity:1}],customer:{name:'Khách thử',phone:'0900000000',address:'Địa chỉ thử nghiệm'}
  }});
  assert.equal(receipt.ok,true);
  const id=receipt.order.id;
  const request=(data)=>h.call('chat/order',{method:'POST',cookie:session.cookie,data:{id,phone:'0900000000',action:'cancel',clientId:crypto.randomUUID(),...data}});
  assert.equal((await request({phone:'0911111111'})).status,404);
  const tracking=await request({action:'track'});
  assert.equal(tracking.result.order.status,'new');
  assert.ok(!('customer' in tracking.result.order));
  assert.equal((await request({confirm:false})).status,400);
  const accepted=await request({confirm:true});
  assert.equal(accepted.result.mode,'waiting');
  assert.equal(h.sqlite.prepare('SELECT order_status FROM orders').get().order_status,'new');
  assert.match(h.sent.at(-1).data.text,/Yêu cầu hủy đơn.*quan-tri/s);
  assert.doesNotMatch(h.sent.at(-1).data.text,/0900000000|Địa chỉ|HTA-\d{6}/);
  assert.equal((await h.call('admin/chat/config',{admin:true})).result.assisted,1);
});

test('nhân viên tiếp quản qua admin hoặc webhook Telegram đã xác thực và chống lặp',async t=>{
  const h=fixture(t,{env:{HTA_CHAT_WEBHOOK_SECRET:'test-secret',HTA_CHAT_TELEGRAM_ADMIN_IDS:'42'}});
  const session=await h.start();
  const handoff=await h.ask(session,'Gặp nhân viên giúp mình liên hệ 0900000000');
  assert.equal(handoff.result.mode,'waiting');
  assert.equal(handoff.result.notice,'sent');
  assert.equal(h.sent.length,1);
  assert.doesNotMatch(h.sent[0].data.text,/0900000000/);
  const path='admin/chat?id='+session.id;
  assert.equal((await h.call(path)).status,401);
  const hook=(secret,id,number,text='Shop đang hỗ trợ bạn')=>h.call('chat/telegram',{method:'POST',
    headers:{'x-telegram-bot-api-secret-token':secret},data:{update_id:number,message:{chat:{id:1234},from:{id},
      reply_to_message:{message_id:1},text}}});
  assert.equal((await hook('bad',42,1)).status,403);
  assert.equal((await hook('test-secret',43,2)).status,200);
  assert.equal((await hook('test-secret',42,3)).status,200);
  assert.equal((await hook('test-secret',42,3)).status,200);
  const active=await h.ask(session,'Tai nghe dưới 250k');
  assert.equal(active.result.mode,'human');
  assert.equal(active.result.messages.filter(m=>m.role==='staff').length,1);
  assert.equal(active.result.messages.at(-1).role,'customer');
  assert.equal((await h.call(path,{admin:true,method:'POST',data:{mode:'bot'}})).result.mode,'bot');
  assert.equal((await h.ask(session,'Tai nghe dưới 250k')).result.messages.at(-1).role,'bot');
});

test('AI chỉ chọn nội dung đã duyệt và tự chuyển nhân viên khi lỗi hoặc hết lượt',async t=>{
  let runs=0, shouldFail=false;
  const h=fixture(t,{env:{HTA_CHAT_AI_ALLOWED:'true',AI:{async run(model,input){
    runs++;
    assert.equal(model,modelId);
    assert.match(input.messages[0].content,/nhu cau/);
    assert.doesNotMatch(input.messages[0].content,/nguyen van|someone@|0900000000/i);
    if (shouldFail) throw new Error('quota/provider');
    return {response:'1'};
  }}}});
  const save=await h.call('admin/chat/config',{method:'PUT',admin:true,data:{enabled:true,model:modelId,faqs:[]}});
  assert.equal(save.status,200);
  const query='Nhu cầu của Nguyễn Văn X, someone@example.com';
  const a=await h.ask(await h.start(),query);
  assert.equal(a.result.mode,'bot');
  assert.match(a.result.messages.at(-1).text,/dự định chi/);
  assert.equal(runs,1);
  shouldFail=true;
  assert.equal((await h.ask(await h.start(),query)).result.mode,'waiting');
  h.sqlite.prepare("UPDATE chat_daily SET count=200 WHERE metric='ai'").run();
  assert.equal((await h.ask(await h.start(),query)).result.mode,'waiting');
  assert.equal(runs,2);
});

test('chống spam và xóa hội thoại hết hạn cùng nội dung',async t=>{
  const h=fixture(t);
  const session=await h.start();
  for(let i=0;i<15;i++) assert.equal((await h.ask(session,'Xin chào')).status,200);
  assert.equal((await h.ask(session,'Xin chào')).status,429);
  h.sqlite.prepare("UPDATE chat_sessions SET updated_at=0").run();
  assert.deepEqual((await h.call('chat/session',{cookie:session.cookie})).result.messages,[]);
  await purgeChats(h.db);
  assert.equal(h.sqlite.prepare('SELECT count(*) count FROM chat_messages').get().count,0);
});

test('ngân sách và chính sách giao hàng theo ngữ cảnh và dữ liệu hiện hành',async t=>{
  const h=fixture(t);
  assert.match((await h.ask(await h.start(),'So sánh ANC và ENC')).result.messages.at(-1).text,/ANC giảm.*ENC hỗ trợ/s);
  const session=await h.start();
  await h.ask(session,'Tôi cần khử ồn');
  const response=await h.ask(session,'Tầm 0,3 triệu');
  assert.deepEqual(response.result.messages.at(-1).products.map(p=>p.id).sort(),['ap4-anc','pro2-anc']);
  const free=await h.ask(session,'Giao hàng và thanh toán thế nào?');
  assert.match(free.result.messages.at(-1).text,/Miễn phí vận chuyển/);
  assert.doesNotMatch(free.result.messages.at(-1).text,/chưa bao gồm phí vận chuyển/);
  await saveSetting(h.db,'catalog',JSON.stringify({store:{freeShipping:false}}));
  const charged=await h.ask(session,'Giao hàng và thanh toán thế nào?');
  assert.match(charged.result.messages.at(-1).text,/chưa bao gồm phí vận chuyển/);
});

test('khi nhân viên tiếp quản giữa lượt gọi AI, chatbot không ghi thêm phản hồi',async t=>{
  let resolveModel, startModel;
  const modelStarted=new Promise(resolve=>{startModel=resolve;});
  const h=fixture(t,{env:{HTA_CHAT_AI_ALLOWED:'true',AI:{run(){
    startModel();
    return new Promise(resolve=>{resolveModel=resolve;});
  }}}});
  await h.call('admin/chat/config',{method:'PUT',admin:true,data:{enabled:true,model:modelId,faqs:[]}});
  const session=await h.start();
  const waiting=h.ask(session,'Nhu cầu của mình là sử dụng hằng ngày');
  await modelStarted;
  await h.call('admin/chat?id='+session.id,{method:'POST',admin:true,data:{reply:'Để shop tư vấn bạn.',clientId:crypto.randomUUID()}});
  resolveModel({response:'1'});
  const {result}=await waiting;
  assert.equal(result.mode,'human');
  assert.deepEqual(result.messages.map(m=>m.role),['customer','staff']);
});
