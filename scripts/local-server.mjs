import { purgeChats } from '../server/chatbot-store.mjs';
import http from 'node:http';
import { createReadStream, existsSync, copyFileSync, readFileSync } from 'node:fs';
import { stat, realpath } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { openLocalDatabase } from '../server/local-database.mjs';
import { handleOrder, telegramReady } from '../server/orders.mjs';
import { MEDIA_MAX, productImage, uploadProductImage } from '../server/product-media.mjs';
import { handleApi } from '../server/api.mjs';
import { renderPage, seoFile } from '../server/pages.mjs';
import { localAdmin } from '../server/local-auth.mjs';
import { retryNotifications } from '../server/operations.mjs';
import { runtimeEnv } from '../server/settings.mjs';
import { localSettings } from './local-settings.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const publicRoot = path.join(root, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
const reply = (res, status, value) => { const body = Buffer.from(JSON.stringify(value)); res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': body.length, 'cache-control': 'no-store' }); res.end(body); };

export function ensureLocalSettings() {
  const settingsPath = path.join(root, '.dev.vars');
  if (!existsSync(settingsPath)) copyFileSync(path.join(root, '.env.example'), settingsPath);
}

export function createLocalServer({ databasePath, env, fetchImpl = fetch } = {}) {
  const database = openLocalDatabase(databasePath ? { databasePath } : {});
  const auth = localAdmin(path.dirname(database.databasePath === ':memory:' ? path.join(root,'.data','orders.sqlite') : database.databasePath));
  const settings = () => ({ HTA_SETTINGS_KEY: auth.secret, ...(env || localSettings()) });
  let retrying = false, nextChatCleanup = 0;
  const retryTimer = setInterval(async () => {
    if (retrying) return; retrying = true;
    try { await retryNotifications({ db: database.db, orders:database.orders, env:await runtimeEnv(database.db,settings()), fetchImpl });
      if (Date.now() >= nextChatCleanup) { await purgeChats(database.db); nextChatCleanup = Date.now() + 900000; }
    } catch {} finally { retrying=false; }
  }, 30000); retryTimer.unref();
  const server = http.createServer(async (req, res) => {
    try {
      const host = req.headers.host || '';
      if (!/^(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(host)) return reply(res, 403, { ok: false, message: 'Máy chủ này chỉ nhận yêu cầu từ localhost.' });
      const origin = `http://${host}`;
      const url = new URL(req.url || '/', origin);
      if (url.origin !== origin) return reply(res, 400, { ok: false, message: 'Đường dẫn chưa hợp lệ.' });
      const ctx = { db: database.db, env: settings(), authMode:'local', localAuth:auth, fetchImpl, clientKey:req.socket.remoteAddress || 'local' };
      if (url.pathname.startsWith('/media/')) {
        const response = await productImage(new Request(url,{method:req.method}),database.db);
        res.writeHead(response.status,Object.fromEntries(response.headers));
        return res.end(Buffer.from(await response.arrayBuffer()));
      }
      if (url.pathname.startsWith('/api/')) {
        const uploadImage = url.pathname === '/api/admin/media';
        const maxBody = uploadImage ? MEDIA_MAX : url.pathname === '/api/orders' ? 12000
          : url.pathname === '/api/admin/catalog' ? 512000 : url.pathname === '/api/admin/product-content' ? 128000 : 24000;
        if (Number(req.headers['content-length']) > maxBody) { req.resume(); return reply(res,413,{ok:false,message:'Nội dung quá dài.'}); }
        const chunks=[]; let bytes=0;
        for await (const chunk of req) { bytes+=chunk.length; if(bytes<=maxBody) chunks.push(chunk); else chunks.length=0; }
        if(bytes>maxBody) return reply(res,413,{ok:false,message:'Nội dung quá dài.'});
        const headers=new Headers();
        for(const [k,v] of Object.entries(req.headers)) if(typeof v==='string') headers.set(k,v);
        const request=new Request(url,{method:req.method,headers,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})});
        const response = uploadImage ? await uploadProductImage(request,ctx) : await handleApi(request,ctx);
        res.writeHead(response.status,Object.fromEntries(response.headers)); return res.end(Buffer.from(await response.arrayBuffer()));
      }
      if (['GET','HEAD'].includes(req.method) && (url.pathname==='/' || url.pathname.startsWith('/san-pham/') || url.pathname.startsWith('/chinh-sach/') || url.pathname==='/tra-cuu' || url.pathname==='/robots.txt' || url.pathname==='/sitemap.xml')) {
        const request=new Request(url);
        const response=['/robots.txt','/sitemap.xml'].includes(url.pathname)?await seoFile(request,ctx):await renderPage(request,readFileSync(path.join(root,'templates','storefront.html'),'utf8'),ctx);
        res.writeHead(response.status,Object.fromEntries(response.headers));return res.end(req.method==='HEAD'?undefined:Buffer.from(await response.arrayBuffer()));
      }
      if(url.pathname==='/quan-tri') url.pathname='/admin.html';
      if (!['GET', 'HEAD'].includes(req.method || '')) return reply(res, 405, { ok: false });
      let pathname;
      try { pathname = decodeURIComponent(url.pathname); } catch { return reply(res, 400, { ok: false }); }
      if (pathname.includes('\\') || pathname.includes('\0') || pathname.split('/').some((part) => part.startsWith('.'))) return reply(res, 404, { ok: false });
      const candidate = path.resolve(publicRoot, `.${pathname === '/' ? '/index.html' : pathname}`);
      let filename, info;
      try { filename = await realpath(candidate); info = await stat(filename); }
      catch { return reply(res, 404, { ok: false, message: 'Không tìm thấy trang hoặc tài nguyên.' }); }
      const relative = path.relative(publicRoot, filename);
      if (relative.startsWith('..') || path.isAbsolute(relative) || !info.isFile()) return reply(res, 404, { ok: false });
      res.writeHead(200, { 'content-type': MIME[path.extname(filename).toLowerCase()] || 'application/octet-stream', 'content-length': info.size, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
      if (req.method === 'HEAD') return res.end();
      const stream = createReadStream(filename);
      stream.on('error', () => res.destroy()); res.on('close', () => stream.destroy()); stream.pipe(res);
    } catch {
      if (!res.headersSent) reply(res, 503, { ok: false, message: 'Hiện chưa xử lý được yêu cầu. Vui lòng thử lại hoặc liên hệ shop.' });
      else res.destroy();
    }
  });
  server.requestTimeout = 20000;
  server.headersTimeout = 15000;
  server.once('close', () => { clearInterval(retryTimer); database.close(); });
  return { server, database };
}

export async function runLocalCli(args = []) {
  ensureLocalSettings();
  const portFlag = args.indexOf('--port');
  const requestedPort = Number(portFlag >= 0 ? args[portFlag + 1] : process.env.HTA_PORT || 5173);
  if (!Number.isInteger(requestedPort) || requestedPort < 1 || requestedPort > 65535) throw new Error('Cổng chạy web phải là số từ 1 đến 65535.');
  const { server } = createLocalServer();
  let listening = false;
  for (let port = requestedPort; port <= Math.min(requestedPort + 9, 65535); port++) {
    try {
      await new Promise((resolve, reject) => {
        const onError = (error) => { server.off('listening', onListen); reject(error); };
        const onListen = () => { server.off('error', onError); resolve(); };
        server.once('error', onError); server.once('listening', onListen); server.listen(port, '127.0.0.1');
      });
      listening = true; break;
    } catch (error) { if (error.code !== 'EADDRINUSE') throw error; }
  }
  if (!listening) { server.close(); throw new Error('Các cổng đang bận. Đóng cửa sổ web cũ hoặc dùng npm run dev -- --port 5200.'); }
  const url = `http://127.0.0.1:${server.address().port}/`;
  console.log(`\nHOÀNG TRƯỜNG AUDIO · Chạy trên máy\n\n  Local: ${url}\n\nGiữ cửa sổ này để sử dụng website. Nhấn Ctrl+C để dừng.\nQuản trị: mở /quan-tri. Mật khẩu riêng nằm ở .data/MAT-KHAU-QUAN-TRI.txt.\nSau khi sửa JSON, khởi động lại rồi tải lại trang.\n`);
  if (args.includes('--open') && process.platform === 'win32') {
    const child = spawn('cmd.exe', ['/d', '/c', 'start', '""', url], { windowsHide: true, stdio: 'ignore' });
    child.on('error', () => {}); child.unref();
  }
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close());
  return server;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  runLocalCli(process.argv.slice(2)).catch((error) => { console.error(`Chưa chạy được web: ${error.message}`); process.exitCode = 1; });
}
