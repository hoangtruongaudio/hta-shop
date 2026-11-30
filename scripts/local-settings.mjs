import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Parse only literal KEY=value pairs. Never execute the contents of a config file.
export function localSettings() {
  const settings = {};
  for (const name of ['.env', '.dev.vars']) {
    let raw;
    try { raw = readFileSync(fileURLToPath(new URL(`../${name}`, import.meta.url)), 'utf8'); }
    catch (error) { if (error.code === 'ENOENT') continue; throw error; }
    for (const line of raw.split(/\r?\n/)) {
      const entry = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!entry) continue;
      let value = entry[2];
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      settings[entry[1]] = value;
    }
  }
  return { ...settings, ...process.env };
}

export async function telegramApi(method, params, settings = localSettings()) {
  if (!/^\d{5,}:[A-Za-z0-9_-]{20,}$/.test(settings.TELEGRAM_BOT_TOKEN || '')) throw new Error('Chưa có Bot Token hợp lệ trong .dev.vars.');
  let response;
  try {
    response = await fetch(`https://api.telegram.org/bot${settings.TELEGRAM_BOT_TOKEN}/${method}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(params), signal: AbortSignal.timeout(12000)
    });
  } catch { throw new Error('Không kết nối được Telegram. Kiểm tra mạng và thử lại.'); }
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) {
    if (result.error_code === 409) throw new Error('Bot đang có webhook hoặc một phiên getUpdates khác. Hãy dùng bot riêng cho shop, hoặc lấy Chat ID từ cấu hình bot hiện có. Công cụ không thay đổi webhook.');
    throw new Error(`Telegram từ chối yêu cầu (${result.error_code || response.status}). Kiểm tra Bot Token, Chat ID và quyền của bot.`);
  }
  return result.result;
}
