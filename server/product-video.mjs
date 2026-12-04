import {adminIdentity,mutationAllowed} from './admin-auth.mjs';
import {json} from './operations.mjs';
export const VIDEO_MAX=50_000_000;
const PART=5*1024*1024;
export async function uploadProductVideo(request,ctx){
 if(request.method!=='POST')return json({ok:false},405);
 if(!mutationAllowed(request))return json({ok:false,message:'Yêu cầu khác nguồn bị từ chối.'},403);
 if(!await adminIdentity(request,ctx))return json({ok:false,message:'Cần đăng nhập chủ shop.'},401);
 const bucket=ctx.env.PRODUCT_VIDEOS;
 if(!bucket)return json({ok:false,message:'Chưa kết nối kho video R2. Thêm binding PRODUCT_VIDEOS trỏ tới hta-shop-videos.'},503);
 if(request.headers.get('content-type')?.split(';')[0]!=='video/mp4')return json({ok:false,message:'Chỉ nhận video MP4. Nên xuất H.264 để phát trên điện thoại.'},415);
 if(Number(request.headers.get('content-length'))>VIDEO_MAX)return json({ok:false,message:'Video tối đa 50 MB.'},413);
 const reader=request.body?.getReader();if(!reader)return json({ok:false,message:'Chưa có video.'},400);
 let upload,total=0,used=0,buffer=new Uint8Array(PART),valid=false;const parts=[],key='products/'+crypto.randomUUID()+'.mp4';
 try{
  while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>VIDEO_MAX)throw Object.assign(Error('Video tối đa 50 MB.'),{status:413});
   let offset=0;while(offset<value.length){const count=Math.min(PART-used,value.length-offset);buffer.set(value.subarray(offset,offset+count),used);used+=count;offset+=count;
    if(!valid&&used>=12){if(String.fromCharCode(...buffer.slice(4,8))!=='ftyp')throw Object.assign(Error('Tệp chưa đúng định dạng MP4.'),{status:415});valid=true;}
    if(used===PART){upload??=await bucket.createMultipartUpload(key,{httpMetadata:{contentType:'video/mp4'}});parts.push(await upload.uploadPart(parts.length+1,buffer));buffer=new Uint8Array(PART);used=0;}
   }
  }
  if(!valid)throw Object.assign(Error('Tệp video trống hoặc chưa hợp lệ.'),{status:415});
  if(upload){if(used)parts.push(await upload.uploadPart(parts.length+1,buffer.subarray(0,used)));await upload.complete(parts);}
  else await bucket.put(key,buffer.subarray(0,used),{httpMetadata:{contentType:'video/mp4'}});
  return json({ok:true,url:'/videos/'+key.slice(9),size:total});
 }catch(e){await reader.cancel().catch(()=>{});if(upload)await upload.abort().catch(()=>{});return json({ok:false,message:e.status?e.message:'Chưa tải được video. Kiểm tra kết nối kho R2 và thử lại.'},e.status||503);}
}
export async function productVideo(request,bucket){
 if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
 const id=new URL(request.url).pathname.slice('/videos/'.length);if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.mp4$/.test(id))return new Response(null,{status:404});
 if(!bucket)return new Response(null,{status:503});
 const key='products/'+id,meta=await bucket.head(key);if(!meta)return new Response(null,{status:404});
 const headers=new Headers({'Content-Type':'video/mp4','Accept-Ranges':'bytes','ETag':meta.httpEtag,'Cache-Control':'public,max-age=86400','X-Content-Type-Options':'nosniff'});
 let start=0,end=meta.size-1,status=200;const range=request.headers.get('range');
 if(range&&(!request.headers.get('if-range')||request.headers.get('if-range')===meta.httpEtag)){
  const m=/^bytes=(\d*)-(\d*)$/.exec(range);if(!m||(!m[1]&&!m[2]))return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+meta.size}});
  if(!m[1])start=Math.max(0,meta.size-Number(m[2]));else{start=Number(m[1]);if(m[2])end=Math.min(end,Number(m[2]));}
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=meta.size)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+meta.size}});
  status=206;headers.set('Content-Range',`bytes ${start}-${end}/${meta.size}`);
 }
 headers.set('Content-Length',String(end-start+1));
 if(request.method==='HEAD')return new Response(null,{status,headers});
 const object=await bucket.get(key,status===206?{range:{offset:start,length:end-start+1}}:undefined);if(!object)return new Response(null,{status:404});
 return new Response(object.body,{status,headers});
}
