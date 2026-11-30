declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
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
