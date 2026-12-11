declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    AI?: Ai;
    HTA_CHAT_AI_ALLOWED?: string;
    HTA_CHAT_WEBHOOK_SECRET?: string;
    HTA_CHAT_TELEGRAM_ADMIN_IDS?: string;
    BUCKET?: R2Bucket;
    TELEGRAM_BOT_TOKEN?: string;
    TELEGRAM_CHAT_ID?: string;
    TELEGRAM_MESSAGE_THREAD_ID?: string;
    ORDER_TEST_MODE?: string;
    HTA_ADMIN_EMAIL?: string;
    HTA_SETTINGS_KEY?: string;
    HTA_PRIVATE_UPDATER?: string;
    HTA_PUBLIC_INDEXING?: string;
    HTA_SITE_URL?: string;
  }
}
