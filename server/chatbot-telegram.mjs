import { telegramReady } from './orders.mjs';
import { runtimeEnv } from './settings.mjs';
import { json } from './operations.mjs';
import { normalize, supportLabels } from './chatbot-advice.mjs';

const publicTopics = [
  [/\b(popup|tuong thich|ghep doi|ket noi|iphone|android)\b/,'kết nối và tương thích'],
  [/\b(anc|khu on|chong on|enc|mic)\b/,'khử ồn hoặc đàm thoại'],
  [/\b(pin|sac)\b/,'pin và sạc'],
  [/\b(bass|am thanh|nghe nhac)\b/,'âm thanh'],
  [/\b(gia|ngan sach|chon mau|tu van)\b/,'giá và chọn mẫu'],
  [/\b(giao hang|ship|cod|thanh toan)\b/,'giao hàng và thanh toán'],
  [/\b(bao hanh|doi tra)\b/,'đổi trả và bảo hành'],
];

export async function deliverChatNotice(ctx, id) {
  const {db, env:sourceEnv, fetchImpl = fetch} = ctx;
  const now = Date.now();
  const row = await db.prepare(`UPDATE chat_sessions SET notice='sending',
    notice_attempts=notice_attempts+1,notice_after=? WHERE id=? AND notice IN ('pending','failed','sending')
    AND notice_attempts<4 AND notice_after<=? RETURNING topic`).bind(now+60000,id,now).first();
  if (!row) return;
  let result;
  try {
    const env = await runtimeEnv(db,sourceEnv);
    if (!telegramReady(env) || env.ORDER_TEST_MODE === 'true' || !env.HTA_SITE_URL) {
      await db.prepare("UPDATE chat_sessions SET notice='unavailable' WHERE id=? AND notice='sending' AND notice_after=?").bind(id,now+60000).run();
      return;
    }
    const message = ['staff','other'].includes(row.topic) ? await db.prepare(
      "SELECT message FROM chat_messages WHERE session_id=? AND role='customer' ORDER BY seq DESC LIMIT 1"
    ).bind(id).first() : null;
    const subject = message ? normalize(message.message) : '';
    const tags = publicTopics.filter(([pattern])=>pattern.test(subject)).slice(0,3).map(([,label])=>label);
    const summary = (supportLabels[row.topic] || supportLabels.other) + (tags.length ? ' · '+tags.join(', ') : '');
    const link = new URL('/quan-tri',env.HTA_SITE_URL);
    link.hash = 'hoi-thoai=' + id;
    const response = await fetchImpl(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,{
      method:'POST',headers:{'content-type':'application/json'},signal:AbortSignal.timeout(5000),
      body:JSON.stringify({chat_id:env.TELEGRAM_CHAT_ID, text:`HTA AI Assistant\nPhiên: ${id}\nNội dung: ${summary}\n${link.href}`,
        ...(/^\d+$/.test(env.TELEGRAM_MESSAGE_THREAD_ID || '') ? {message_thread_id:Number(env.TELEGRAM_MESSAGE_THREAD_ID)} : {}),
        link_preview_options:{is_disabled:true}})
    });
    const data = await response.json();
    if (!response.ok || !data.ok || !Number.isSafeInteger(data.result?.message_id) || !Number.isSafeInteger(data.result?.chat?.id)) throw new Error('telegram');
    result = data.result;
  } catch {
    await db.prepare("UPDATE chat_sessions SET notice='failed',notice_after=? WHERE id=? AND notice='sending' AND notice_after=?")
      .bind(now+300000,id,now+60000).run();
    return;
  }
  await db.prepare("UPDATE chat_sessions SET notice='sent',notice_chat=?,notice_message=? WHERE id=? AND notice='sending' AND notice_after=?")
    .bind(String(result.chat.id),result.message_id,id,now+60000).run();
}

export async function retryChatNotices(ctx) {
  const {results} = await ctx.db.prepare(`SELECT id FROM chat_sessions WHERE notice IN ('pending','failed','sending')
    AND notice_after<=? AND notice_attempts<4 ORDER BY notice_after LIMIT 4`).bind(Date.now()).all();
  for (const {id} of results) await deliverChatNotice(ctx,id);
}

export async function telegramChatReply(request, ctx, readBody) {
  const {db,env} = ctx;
  const secret = env.HTA_CHAT_WEBHOOK_SECRET;
  const supplied = request.headers.get('x-telegram-bot-api-secret-token') || '';
  const allowed = String(env.HTA_CHAT_TELEGRAM_ADMIN_IDS || '').split(',').map(value=>value.trim()).filter(value=>/^\d+$/.test(value));
  if (!secret || !allowed.length || request.method !== 'POST') return json({ok:false},404);
  let diff = secret.length ^ supplied.length;
  for (let i=0;i<secret.length;i++) diff |= secret.charCodeAt(i) ^ (supplied.charCodeAt(i) || 0);
  if (diff) return json({ok:false},403);
  const update = await readBody(request,24000);
  const message = update?.message;
  if (!Number.isSafeInteger(update?.update_id) || !message || !allowed.includes(String(message.from?.id)) ||
    message.from.is_bot || !Number.isSafeInteger(message.reply_to_message?.message_id) ||
    typeof message.text !== 'string' || message.text.length > 1000 || !message.text.trim()) return json({ok:true});
  const session = await db.prepare(`SELECT id FROM chat_sessions WHERE notice_chat=? AND notice_message=? AND updated_at>?
    AND mode IN ('waiting','human')`).bind(String(message.chat?.id),message.reply_to_message.message_id,Date.now()-30*86400000).first();
  if (!session) return json({ok:true});
  const now = Date.now();
  const key = 'telegram:' + update.update_id;
  await db.batch([
    db.prepare('INSERT OR IGNORE INTO chat_messages(session_id,role,message,client_id) SELECT id,?,?,? FROM chat_sessions WHERE id=? AND mode IN (\'waiting\',\'human\') AND NOT EXISTS(SELECT 1 FROM chat_telegram_updates WHERE update_id=?)')
      .bind('staff',message.text.trim(),key,session.id,update.update_id),
    db.prepare("UPDATE chat_sessions SET mode='human',updated_at=?,lease=NULL,lease_until=0 WHERE id=? AND changes()>0").bind(now,session.id),
    db.prepare('INSERT OR IGNORE INTO chat_telegram_updates(update_id,created_at) VALUES(?,?)').bind(update.update_id,now)
  ]);
  return json({ok:true});
}
