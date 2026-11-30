import { localSettings, telegramApi } from './local-settings.mjs';
try {
  const settings = localSettings();
  const bot = await telegramApi('getMe', {}, settings);
  if (!settings.TELEGRAM_CHAT_ID) throw new Error('Chưa có TELEGRAM_CHAT_ID trong .dev.vars. Chạy npm run telegram:chatid trước.');
  const chat = await telegramApi('getChat', { chat_id: settings.TELEGRAM_CHAT_ID }, settings);
  console.log(`Bot hợp lệ: @${bot.username}`);
  console.log(`Nơi nhận đơn: ${chat.title || chat.first_name || chat.id} (${chat.id})`);
  console.log('Đã kiểm tra cấu hình. Công cụ không gửi tin nhắn thử.');
  if (settings.ORDER_TEST_MODE === 'true') console.log('ORDER_TEST_MODE=true: web đang lưu đơn thử, chưa gửi Telegram. Đổi thành false để nhận thông báo thật.');
} catch (error) { console.error(error.message); process.exitCode = 1; }
