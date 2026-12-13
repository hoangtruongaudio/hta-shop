import { purgeChats } from '../server/chatbot-store.mjs';
import { retryChatNotices } from '../server/chatbot-telegram.mjs';
import {uploadProductVideo,productVideo} from '../server/product-video.mjs';
import { uploadProductImage,productImage } from '../server/product-media.mjs';
import { handleApi } from '../server/api.mjs';
import { renderPage, seoFile } from '../server/pages.mjs';
import { hash, mutationAllowed } from '../server/admin-auth.mjs';
import { rateLimit, json } from '../server/operations.mjs';
import template from '../templates/storefront.html';
import adminTemplate from './admin.html';

const encoder=new TextEncoder();
const LOGIN_WINDOW_MS=60_000;
async function sign(text,secret){
  const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(text)))].map(n=>n.toString(16).padStart(2,'0')).join('');
}
async function login(request,ctx){
  if(!mutationAllowed(request))return json({ok:false,message:'Yêu cầu khác nguồn bị từ chối.'},403);
  const password=ctx.env.HTA_ADMIN_PASSWORD;
  if(typeof password!=='string'||password.length<16||!ctx.localAuth)return json({ok:false,message:'Chủ shop cần thêm HTA_ADMIN_PASSWORD (ít nhất 16 ký tự) và HTA_SETTINGS_KEY (ít nhất 32 ký tự) trong Cloudflare Secrets.'},503);
  if(!request.headers.get('content-type')?.includes('application/json'))return json({ok:false},415);
  let input;try{input=await request.json();}catch{return json({ok:false,message:'Nội dung chưa hợp lệ.'},400);}
  if(typeof input?.password!=='string'||!input.password||input.password.length>1024)return json({ok:false,message:'Mật khẩu chưa đúng.'},401);
  if(!await rateLimit(ctx.db,'admin-login-minute',ctx.clientKey,5,LOGIN_WINDOW_MS)){
    return json({ok:false,message:'Đã quá số lần thử. Vui lòng thử lại sau tối đa 1 phút.'},429);
  }
  const a=await hash(input.password),b=await hash(password);let mismatch=0;for(let i=0;i<a.length;i++)mismatch|=a.charCodeAt(i)^b.charCodeAt(i);
  if(mismatch)return json({ok:false,message:'Mật khẩu chưa đúng.'},401);
  const value=`${Date.now()+8*3600000}.${crypto.randomUUID()}`;
  const cookie=`hta_admin=${value}.${await sign(value+new URL(request.url).origin,ctx.localAuth.secret)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800`;
  return json({ok:true},200,{'set-cookie':cookie});
}
async function bounded(request,max){
  if(Number(request.headers.get('content-length'))>max)return null;
  if(!request.body)return request;
  const reader=request.body.getReader(),chunks=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();return null;}chunks.push(value);}
  const body=new Uint8Array(size);let offset=0;for(const c of chunks){body.set(c,offset);offset+=c.length;}
  return new Request(request.url,{method:request.method,headers:request.headers,body});
}
export async function fetchSite(request,env){
  try{
    const url=new URL(request.url),path=url.pathname;
    const publicEnv={...env,HTA_SITE_URL:env.HTA_SITE_URL||url.origin};
    // Only public/ is served by the asset binding. Never expose source, SQL or local state.
    if(path.split('/').some(s=>s.startsWith('.'))||path.includes('\\'))return new Response('Không tìm thấy',{status:404});
    if(path.startsWith('/videos/'))return await productVideo(request,env.PRODUCT_VIDEOS);
    if(path.startsWith('/media/'))return await productImage(request,env.DB);
    if(path.startsWith('/api/')){
      if(!env.DB)return json({ok:false,message:'Chưa kết nối cơ sở dữ liệu.'},503);
      const context={db:env.DB,env:{...publicEnv,HTA_PRIVATE_UPDATER:'false'},authMode:'local',localAuth:typeof env.HTA_SETTINGS_KEY==='string'&&env.HTA_SETTINGS_KEY.length>=32?{secret:env.HTA_SETTINGS_KEY}:null,clientKey:request.headers.get('CF-Connecting-IP')||'unknown'};
      if(path==='/api/admin/videos')return await uploadProductVideo(request,context);
      if(path==='/api/admin/media')return await uploadProductImage(request,context);
      if(!['GET','HEAD'].includes(request.method)){
        request=await bounded(request,path==='/api/orders'?12000:path==='/api/admin/catalog'?512000:path==='/api/admin/product-content'?128000:24000);
        if(!request)return json({ok:false,message:'Nội dung quá dài.'},413);
      }
      if(path==='/api/admin/login'&&request.method==='POST')return login(request,context);
      return await handleApi(request,context);
    }
    if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
    if(path==='/quan-tri'||path==='/quan-tri/'){
      return new Response(request.method==='HEAD'?null:adminTemplate,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}});
    }
    if(path==='/robots.txt'||path==='/sitemap.xml')return seoFile(request,{db:env.DB,env:publicEnv});
    if(path==='/'||path==='/tra-cuu'||path.startsWith('/san-pham/')||path.startsWith('/chinh-sach/')){
      const response=await renderPage(request,template,{db:env.DB,env:publicEnv});
      return request.method==='HEAD'?new Response(null,{status:response.status,headers:response.headers}):response;
    }
    return env.ASSETS.fetch(request);
  }catch{return json({ok:false,message:'Chưa xử lý được yêu cầu. Kiểm tra cấu hình D1 và bảng dữ liệu nếu vừa triển khai.'},503);}
}
export default {
async scheduled(_controller,env,ctx){
  if (!env.DB) return;
  ctx.waitUntil(purgeChats(env.DB).then(() => env.HTA_SITE_URL ? retryChatNotices({db:env.DB,env}) : undefined));
},
async fetch(request,env){
  const result=await fetchSite(request,env),response=new Response(result.body,result);
  response.headers.set('X-Content-Type-Options','nosniff');response.headers.set('Referrer-Policy','strict-origin-when-cross-origin');response.headers.set('X-Frame-Options','SAMEORIGIN');
  if(new URL(request.url).protocol==='https:')response.headers.set('Strict-Transport-Security','max-age=31536000');
  if(response.headers.has('set-cookie')&&!response.headers.get('set-cookie').includes('; Secure'))response.headers.set('set-cookie',response.headers.get('set-cookie')+'; Secure');
  return response;
}};
