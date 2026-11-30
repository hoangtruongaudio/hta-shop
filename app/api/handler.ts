import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../chatgpt-auth';
import { handleApi } from '../../server/api.mjs';
export async function dispatch(request: Request) {
  try { return await handleApi(request,{db:env.DB,env,authMode:'hosted',user:await getChatGPTUser(),clientKey:request.headers.get('cf-connecting-ip')||'unknown'}); }
  catch { return Response.json({ok:false,message:'Chưa xử lý được yêu cầu. Vui lòng kiểm tra thông tin hoặc liên hệ shop.'},{status:503,headers:{'cache-control':'no-store'}}); }
}
