import { existsSync, copyFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readExecutionProfile } from './execution-profile.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
if (!existsSync('.dev.vars')) { copyFileSync('.env.example', '.dev.vars'); console.log('Đã tạo .dev.vars. Điền cấu hình Telegram hoặc bật ORDER_TEST_MODE=true để thử giao diện đặt đơn.'); }
if (readExecutionProfile() !== 'managed-linux' && !process.argv.includes('--cloudflare')) {
  try {
    const { openLocalDatabase } = await import('../server/local-database.mjs');
    const database = openLocalDatabase(); database.close();
    console.log('Đã chuẩn bị cơ sở dữ liệu .data/orders.sqlite. Không cần chạy Wrangler.');
    console.log('Bấm CHAY-WEB.bat hoặc chạy npm run dev để mở website.');
  } catch (error) { console.error(`Chưa chuẩn bị được dữ liệu: ${error.message}`); process.exitCode = 1; }
} else {
  const run = (args) => {
    const result = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status || 1);
  };
  run(['scripts/run-framework.mjs', 'build']);
  run(['--import', './scripts/sites-env.mjs', './node_modules/wrangler/bin/wrangler.js', 'd1', 'migrations', 'apply', 'DB', '--local', '--config', 'dist/server/wrangler.json', '--persist-to', '.wrangler/state']);
  console.log('\nĐã chuẩn bị dữ liệu. Chạy npm run dev, sau đó mở URL hiện trong terminal.');
}
