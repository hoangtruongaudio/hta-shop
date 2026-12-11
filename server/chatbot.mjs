import { getCatalog, saveSetting, setting } from './settings.mjs';
import { json, rateLimit } from './operations.mjs';
import { lookupOrder } from './order-tracking.mjs';
import { advise, cards, cleanMessage, modelId, modelQuestion, supportLabels } from './chatbot-advice.mjs';
import { createChat, findChat, countMetric, messageInsert, messages, retentionMs, sessionCookie, uuid } from './chatbot-store.mjs';
import { deliverChatNotice, telegramChatReply } from './chatbot-telegram.mjs';

const fallback = 'Mình đã ghi nhận câu hỏi để nhân viên xem và phản hồi tại đây.';
const support = new Set(['cancel','address','warranty']);
const configKey = 'chatbot_config';
const configFor = async db => ({ enabled:false, model:modelId,faqs:[], ...JSON.parse(await setting(db,configKey) || '{}') });
const error = (message, status=400) => json({ok:false,message},status);
const busy = () => error('Đang xử lý yêu cầu trước. Bạn thử lại sau một chút nhé.',409);
const throttled = () => error('Bạn đang gửi nhiều yêu cầu. Vui lòng chờ một chút rồi thử lại.',429);
const afterFrom = url => Math.max(0, Number.parseInt(url.searchParams.get('after'),10) || 0);

async function snapshot(db, chat, after, headers, before=0) {
  let list = await messages(db,chat.id,after,before);
  if (list.some(message => message.ids?.length)) {
    const {products,store} = await getCatalog(db);
    list = list.map(({ids,...message})=>({...message,...(ids ? {products:cards(products,store,ids)} : {})}));
  }
  const state = await db.prepare('SELECT mode,notice FROM chat_sessions WHERE id=?').bind(chat.id).first();
  return json({ok:true,id:chat.id,mode:state?.mode || 'bot',notice:state?.notice,messages:list},200,headers);
}

async function aiAnswer(ctx, input, catalog, config) {
  if (!config.enabled || config.model !== modelId || !ctx.env.AI || ctx.env.HTA_CHAT_AI_ALLOWED !== 'true') return null;
  const selection = modelQuestion(input,catalog,config.faqs);
  if (!selection) return null;
  const labels = selection.choices.map(({label},i)=>`${i} ${label.slice(0,90)}`).join('\n');
  const prompt = `Phân loại yêu cầu mua tai nghe vào đúng một nhãn. Chỉ trả chữ số. Nếu chưa rõ trả 0.\n${labels}\nCâu hỏi: ${selection.query}`;
  if (new TextEncoder().encode(prompt).length>1600 || !await countMetric(ctx.db,'ai',200)) return null;
  try {
    const timeout = AbortSignal.timeout(6500);
    const deadline = new Promise((_,reject)=>timeout.addEventListener('abort',()=>reject(timeout.reason),{once:true}));
    const response = await Promise.race([deadline,ctx.env.AI.run(modelId,{
      messages:[{role:'user',content:prompt}],max_completion_tokens:240,temperature:0,
      chat_template_kwargs:{enable_thinking:false}
    },{signal:timeout})]);
    const output = String(response?.choices?.[0]?.message?.content ?? response?.response ?? '').trim();
    if (!/^\d{1,2}$/.test(output)) return null;
    const choice = selection.choices[Number(output)];
    if (!choice?.text) return null;
    return {text:choice.text,link:choice.link,ids:choice.ids,topic:'ai_answer'};
  } catch { return null; }
}

async function lock(db, id) {
  const lease = crypto.randomUUID(), now = Date.now();
  const result = await db.prepare('UPDATE chat_sessions SET lease=?,lease_until=? WHERE id=? AND lease_until<=? RETURNING mode')
    .bind(lease,now+30000,id,now).first();
  return result ? {lease,mode:result.mode} : null;
}

async function unlock(db,id,lease) {
  await db.prepare('UPDATE chat_sessions SET lease=NULL,lease_until=0 WHERE id=? AND lease=?').bind(id,lease).run();
}

async function finishBot(db, id, lease, clientId, answer, reason) {
  const now = Date.now();
  const {text,topic,ids,link,action} = answer;
  const insert = db.prepare(`INSERT OR IGNORE INTO chat_messages(session_id,role,message,details,client_id)
    SELECT id,'bot',?,?,? FROM chat_sessions WHERE id=? AND mode='bot' AND lease=?`)
    .bind(text,JSON.stringify({ids,link,action}),'bot:'+clientId,id,lease);
  const result = reason ? (await db.batch([insert,
    db.prepare(`UPDATE chat_sessions SET mode='waiting',topic=?,notice='pending',notice_attempts=0,notice_after=0,
      notice_chat=NULL,notice_message=NULL WHERE id=? AND mode='bot' AND lease=? AND changes()>0`).bind(reason,id,lease)
  ]))[0] : await insert.run();
  if (!result.meta.changes) return false;
  if (topic) await countMetric(db,'topic:'+topic);
  return Boolean(reason);
}

async function requestSupport(db,id,kind,orderId,clientId) {
  const changes = await db.batch([
    messageInsert(db,id,'customer',supportLabels[kind]+' · '+orderId,{},clientId),
    db.prepare(`UPDATE chat_sessions SET updated_at=?,topic=?,mode=CASE WHEN mode='bot' THEN 'waiting' ELSE mode END,
      notice=CASE WHEN mode='human' THEN notice ELSE 'pending' END,
      notice_after=CASE WHEN mode='human' THEN notice_after ELSE 0 END,
      notice_attempts=CASE WHEN mode='human' THEN notice_attempts ELSE 0 END,lease=NULL,lease_until=0 WHERE id=? AND changes()>0`)
      .bind(Date.now(),kind,id),
    db.prepare(`INSERT INTO chat_messages(session_id,role,message) SELECT id,'bot',?
      FROM chat_sessions WHERE id=? AND changes()>0`).bind('Đã ghi nhận yêu cầu để nhân viên kiểm tra. Trạng thái đơn chưa thay đổi.',id)
  ]);
  return changes[0].meta.changes>0;
}

async function chatSend(request,ctx,chat,input) {
  const {db} = ctx;
  const text = typeof input.text === 'string' && input.text.length<=500 ? cleanMessage(input.text) : '';
  if (!text || text.length>500 || typeof input.clientId !== 'string' || !uuid.test(input.clientId)) return error('Vui lòng nhập câu hỏi từ 1 đến 500 ký tự.');
  if (!await rateLimit(db,'chat-message',chat.id,15) || !await rateLimit(db,'chat-ip',ctx.clientKey,45)) return throttled();
  const session = await lock(db,chat.id);
  if (!session) return busy();
  let notify = false;
  try {
    const recent = await db.prepare('SELECT seq,message FROM chat_messages WHERE session_id=? AND client_id=?').bind(chat.id,input.clientId).first();
    if (recent && recent.message!==text) return error('Mã yêu cầu đã được dùng cho câu hỏi khác.',409);
    if (!recent) {
      await db.batch([
        db.prepare(`INSERT OR IGNORE INTO chat_messages(session_id,role,message,client_id)
          SELECT id,'customer',?,? FROM chat_sessions WHERE id=?`).bind(text,input.clientId,chat.id),
        db.prepare('UPDATE chat_sessions SET updated_at=? WHERE id=?').bind(Date.now(),chat.id)
      ]);
    }
    if (session.mode==='bot' && (!recent || !await db.prepare('SELECT seq FROM chat_messages WHERE session_id=? AND client_id=?')
      .bind(chat.id,'bot:'+input.clientId).first())) {
      const [catalog,config,history] = await Promise.all([getCatalog(db),configFor(db),db.prepare(`SELECT role,message AS text FROM (
        SELECT seq,role,message FROM chat_messages WHERE session_id=? AND seq<(SELECT seq FROM chat_messages WHERE session_id=? AND client_id=?)
        ORDER BY seq DESC LIMIT 6
      ) ORDER BY seq`).bind(chat.id,chat.id,input.clientId).all()]);
      const answer = advise(text,catalog,config.faqs,history.results) ?? await aiAnswer(ctx,text,catalog,config);
      const reason = answer?.handoff || (!answer ? 'other' : null);
      notify = await finishBot(db,chat.id,session.lease,input.clientId,reason ? {text:fallback,topic:answer?.topic || 'support'} : answer,reason);
    }
  } finally { await unlock(db,chat.id,session.lease); }
  if (notify) await deliverChatNotice(ctx,chat.id).catch(()=>{});
  return snapshot(db,chat,afterFrom(new URL(request.url)));
}

export async function handleChat(request,ctx,readBody) {
  const {db} = ctx;
  const url = new URL(request.url), path = url.pathname, method = request.method;
  if (path==='/api/chat/telegram') {
    try { return await telegramChatReply(request,ctx,readBody); }
    catch { return error('Chưa xử lý được phản hồi.',503); }
  }
  if (method!=='GET' && url.origin!==request.headers.get('origin')) return error('Yêu cầu khác nguồn bị từ chối.',403);
  try {
    const chat = await findChat(db,request);
    if (path==='/api/chat/session' && method==='GET') {
      return chat ? snapshot(db,chat,afterFrom(url)) : json({ok:true,messages:[],mode:'bot'});
    }
    if (path==='/api/chat/session' && method==='POST') {
      if (chat) return snapshot(db,chat,afterFrom(url));
      if (!await rateLimit(db,'chat-new',ctx.clientKey,12)) return throttled();
      const created = await createChat(db);
      return snapshot(db,created,0,{'set-cookie':sessionCookie(request,created.token)});
    }
    if (path==='/api/chat/session' && method==='DELETE') {
      if (chat) await db.prepare('DELETE FROM chat_sessions WHERE id=?').bind(chat.id).run();
      return json({ok:true},200,{'set-cookie':sessionCookie(request,'',0)});
    }
    if (!chat) return error('Phiên trò chuyện đã hết hạn. Hãy mở phiên mới.',404);
    if (method!=='POST') return error('Phương thức chưa được hỗ trợ.',405);
    const input = await readBody(request,8192).catch(()=>null);
    if (!input || typeof input!=='object' || Array.isArray(input)) return error('Dữ liệu gửi lên chưa hợp lệ.');
    if (path==='/api/chat/message') return await chatSend(request,ctx,chat,input);
    if (path==='/api/chat/order') {
      if (!await rateLimit(db,'track',ctx.clientKey,12) || !await rateLimit(db,'chat-track',chat.id,8)) return throttled();
      const order = await lookupOrder(db,input.id,input.phone);
      if (!order) return error('Chưa tìm thấy đơn khớp mã và SĐT.',404);
      if (input.action==='track') return json({ok:true,order});
      if (!support.has(input.action) || input.confirm!==true || typeof input.clientId!=='string' || !uuid.test(input.clientId)) {
        return error('Vui lòng xác nhận yêu cầu hỗ trợ.');
      }
      const entered = await requestSupport(db,chat.id,input.action,order.id,input.clientId);
      if (entered) await deliverChatNotice(ctx,chat.id).catch(()=>{});
      return snapshot(db,chat,afterFrom(url));
    }
    return error('Không tìm thấy chức năng.',404);
  } catch { return error('Trò chuyện đang gián đoạn. Vui lòng thử lại hoặc liên hệ shop.',503); }
}

export async function handleAdminChat(request,{db,env},readBody) {
  const url = new URL(request.url), id = url.searchParams.get('id') || '';
  const method = request.method, section = url.pathname.split('/').at(-1);
  try {
    if (section==='config' && method==='GET') {
      const {results} = await db.prepare('SELECT metric,SUM(count) AS total FROM chat_daily WHERE day>=? GROUP BY metric')
        .bind(new Date(Date.now()-29*86400000).toISOString().slice(0,10)).all();
      const today = await db.prepare("SELECT count FROM chat_daily WHERE day=? AND metric='ai'").bind(new Date().toISOString().slice(0,10)).first();
      const orders = await db.prepare('SELECT COUNT(*) AS total FROM chat_assisted_orders WHERE created_at>?').bind(Date.now()-retentionMs).first();
      return json({ok:true,config:await configFor(db),models:[modelId],aiReady:!!env.AI && env.HTA_CHAT_AI_ALLOWED==='true',today:today?.count || 0,limit:200,metrics:results,assisted:orders.total});
    }
    if (section==='config' && method==='PUT') {
      const data = await readBody(request,24000).catch(()=>null);
      if (!data || typeof data.enabled!=='boolean' || data.model!==modelId || !Array.isArray(data.faqs) || data.faqs.length>20 ||
        data.faqs.some(f=>!f || typeof f.question!=='string' || typeof f.answer!=='string' || !f.question.trim() ||
          !f.answer.trim() || f.question.length>150 || f.answer.length>600)) return error('Kiểm tra mô hình và nội dung câu hỏi thường gặp.');
      if (data.enabled && (!env.AI || env.HTA_CHAT_AI_ALLOWED!=='true')) return error('Workers AI chưa được bật cho môi trường này.');
      await saveSetting(db,configKey,JSON.stringify({enabled:data.enabled,model:data.model,faqs:data.faqs.map(({question,answer})=>({question:question.trim(),answer:answer.trim()}))}));
      return json({ok:true});
    }
    if (section==='chat' && method==='GET' && !id) {
      const page = Math.min(1000,Math.max(1,Number.parseInt(url.searchParams.get('page'),10)||1));
      const {results} = await db.prepare('SELECT id,mode,topic,notice,updated_at FROM chat_sessions WHERE updated_at>? ORDER BY updated_at DESC LIMIT 26 OFFSET ?')
        .bind(Date.now()-retentionMs,(page-1)*25).all();
      return json({ok:true,sessions:results.slice(0,25),next:results.length>25});
    }
    if (section!=='chat' || !uuid.test(id)) return error('Hội thoại không hợp lệ.',404);
    const chat = await db.prepare('SELECT * FROM chat_sessions WHERE id=? AND updated_at>?').bind(id,Date.now()-retentionMs).first();
    if (!chat) return error('Hội thoại không còn khả dụng.',404);
    if (method==='GET') return snapshot(db,chat,afterFrom(url),undefined,Math.max(0,Number.parseInt(url.searchParams.get('before'),10)||0));
    if (method==='DELETE') {
      await db.prepare('DELETE FROM chat_sessions WHERE id=?').bind(id).run();
      return json({ok:true});
    }
    if (method!=='POST') return error('Phương thức chưa được hỗ trợ.',405);
    const data = await readBody(request,8192).catch(()=>null);
    const reply = typeof data?.reply==='string' && data.reply.length<=1000 ? data.reply.trim() : '';
    if (!reply && !['human','bot'].includes(data?.mode)) return error('Vui lòng chọn chế độ hoặc nhập phản hồi tối đa 1.000 ký tự.');
    const mode = reply ? 'human' : data.mode;
    const update = db.prepare(`UPDATE chat_sessions SET mode=?,updated_at=?,lease=NULL,lease_until=0,
      notice=CASE WHEN ?='bot' THEN 'none' ELSE notice END, notice_chat=CASE WHEN ?='bot' THEN NULL ELSE notice_chat END,
      notice_message=CASE WHEN ?='bot' THEN NULL ELSE notice_message END WHERE id=?`).bind(mode,Date.now(),mode,mode,mode,id);
    if (reply) {
      if (typeof data.clientId!=='string' || !uuid.test(data.clientId)) return error('Mã phản hồi chưa hợp lệ.');
      await db.batch([update,messageInsert(db,id,'staff',reply,{},data.clientId)]);
    } else await update.run();
    return snapshot(db,chat,afterFrom(url));
  } catch { return error('Chưa xử lý được hội thoại.',503); }
}
