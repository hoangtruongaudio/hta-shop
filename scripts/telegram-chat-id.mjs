import { localSettings, telegramApi } from './local-settings.mjs';
try {
  const settings = localSettings();
  const bot = await telegramApi('getMe', {}, settings);
  const updates = await telegramApi('getUpdates', { timeout: 0, limit: 50, allowed_updates: ['message'] }, settings);
  const chats = new Map();
  for (const update of updates) {
    const chat = update.message?.chat;
    if (chat) chats.set(String(chat.id), { chatId: String(chat.id), name: chat.title || [chat.first_name, chat.last_name].filter(Boolean).join(' '), type: chat.type });
  }
  console.log(`Bot: @${bot.username}`);
  if (!chats.size) console.log('Chưa tìm thấy cuộc trò chuyện. Mở bot trong Telegram, bấm Start hoặc gửi /start rồi chạy lại lệnh này.');
  else { console.table([...chats.values()]); console.log('Chép Chat ID của bạn vào TELEGRAM_CHAT_ID trong .dev.vars.'); }
} catch (error) { console.error(error.message); process.exitCode = 1; }
