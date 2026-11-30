import { adminIdentity,mutationAllowed } from './admin-auth.mjs';
import { json } from './operations.mjs';
export const MEDIA_MAX=300*1024;
function mime(bytes){
 if(bytes.length>=24&&bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71&&bytes[4]===13&&bytes[5]===10&&bytes[6]===26&&bytes[7]===10)return 'image/png';
 if(bytes.length>=12&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';
 if(bytes.length>=16&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP'&&String.fromCharCode(...bytes.slice(12,16)).startsWith('VP8'))return 'image/webp';
 return null;
}
export async function uploadProductImage(request,ctx){
 if(!mutationAllowed(request))return json({ok:false,message:'Yêu cầu khác nguồn bị từ chối.'},403);
 if(!await adminIdentity(request,ctx))return json({ok:false,message:'Cần đăng nhập chủ shop.'},401);
 if(request.method!=='POST')return json({ok:false},405);
 if(Number(request.headers.get('content-length'))>MEDIA_MAX)return json({ok:false,message:'Ảnh sau nén tối đa 300 KB.'},413);
 const reader=request.body?.getReader();if(!reader)return json({ok:false},400);
 const chunks=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>MEDIA_MAX){await reader.cancel();return json({ok:false,message:'Ảnh sau nén tối đa 300 KB.'},413);}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
 const type=mime(bytes);if(!type||request.headers.get('content-type')!==type)return json({ok:false,message:'Chỉ nhận nội dung ảnh JPG, PNG hoặc WebP hợp lệ.'},415);
 const id=crypto.randomUUID();
 try{
  const result=await ctx.db.prepare('INSERT INTO product_media (id,mime,bytes,created_at) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM product_media)<100').bind(id,type,bytes.buffer,Date.now()).run();
  if(!result.meta.changes)return json({ok:false,message:'Kho đã đủ 100 ảnh. Liên hệ hỗ trợ mở rộng kho trước khi tải thêm.'},409);
  return json({ok:true,url:'/media/'+id,size});
 }catch{return json({ok:false,message:'Kho ảnh chưa sẵn sàng. Chạy file V16-KHO-ANH.sql trong D1 Console.'},503);}
}
export async function productImage(request,db){
 if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
 const id=new URL(request.url).pathname.split('/').at(-1);if(!/^[a-f0-9-]{36}$/.test(id))return new Response(null,{status:404});
 const cache=globalThis.caches?.default,key=new Request(request.url,{method:'GET'});
 if(cache&&request.method==='GET'){const hit=await cache.match(key);if(hit)return hit;}
 const row=await db.prepare('SELECT mime,bytes FROM product_media WHERE id=?').bind(id).first();if(!row)return new Response(null,{status:404});
 const bytes=row.bytes instanceof ArrayBuffer?row.bytes:Uint8Array.from(row.bytes);
 const response=new Response(request.method==='HEAD'?null:bytes,{headers:{'content-type':row.mime,'cache-control':'public, max-age=31536000, immutable','x-content-type-options':'nosniff'}});
 if(cache&&request.method==='GET')await cache.put(key,response.clone());return response;
}
