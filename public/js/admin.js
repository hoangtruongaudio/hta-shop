(() => {
  const $=id=>document.getElementById(id),msg=$('admin-message');
  const labels={new:'Mới tiếp nhận',confirmed:'Đã xác nhận',packing:'Đang chuẩn bị',shipped:'Đã giao vận chuyển',completed:'Hoàn tất',cancelled:'Đã hủy'};
  const notifications={pending:'Đang chờ',sending:'Đang gửi',sent:'Đã báo shop',failed:'Cần gửi lại',simulated:'Đơn thử'};
  let catalog=null,page=1,latest=null,selected=null,hosted=false;
  const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
  const money=n=>new Intl.NumberFormat('vi-VN').format(n)+'đ';
  function message(text){msg.textContent=text;msg.setAttribute('role','status');if(text)msg.scrollIntoView({behavior:'smooth',block:'center'});}
  async function api(path,method='GET',data){
    const response=await fetch('/api/admin/'+path,{method,headers:{'content-type':'application/json','x-hta-admin':'1'},...(data!==undefined?{body:JSON.stringify(data)}:{}),signal:AbortSignal.timeout(15000)});
    const result=await response.json().catch(()=>({}));
    if(!response.ok||result.ok===false){if(response.status===401&&path!=='login')showLogin(result.hosted);throw new Error(result.message||'Chưa xử lý được. Vui lòng thử lại.');}return result;
  }
  function showLogin(isHosted){hosted=isHosted;$('admin-login').hidden=false;$('admin-workspace').hidden=true;$('admin-logout').hidden=true;$('hosted-signin').hidden=!isHosted;$('local-login').hidden=isHosted;}
  function options(select,current,all=false){select.replaceChildren();if(all)select.append(new Option('Tất cả trạng thái',''));for(const [value,label] of Object.entries(labels))select.append(new Option(label,value));select.value=current||'';}
  options($('order-filter').elements.status,'',true);options($('order-detail-status'),'new');
  const params=()=>{const data=new FormData($('order-filter'));return new URLSearchParams({q:data.get('q')||'',status:data.get('status')||'',page:String(page)});};
  async function loadOrders(){
    latest=await api('orders?'+params());const fragment=document.createDocumentFragment();
    latest.orders.forEach(o=>{const row=node('tr'),date=new Date(o.createdAt).toLocaleString('vi-VN');const id=node('td');id.append(node('strong',o.id),node('small',date));const customer=node('td');customer.append(node('span',o.customer.name),node('small',o.customer.phone));const status=node('td');status.append(node('span',labels[o.status],'admin-badge'));const notification=node('td');notification.append(node('span',notifications[o.notificationStatus]||o.notificationStatus,'admin-badge '+o.notificationStatus));const action=node('td'),button=node('button','Mở đơn');button.type='button';button.setAttribute('aria-label','Mở đơn '+o.id);button.addEventListener('click',()=>openOrder(o));action.append(button);row.append(id,customer,node('td',money(o.total)),status,notification,action);[...row.cells].forEach((cell,index)=>cell.dataset.label=['Mã đơn','Khách hàng','Tiền hàng','Trạng thái','Telegram',''][index]);fragment.append(row);});
    if(!latest.orders.length){const row=node('tr'),cell=node('td','Chưa có đơn khớp bộ lọc.');cell.colSpan=6;row.append(cell);fragment.append(row);}
    $('admin-order-list').replaceChildren(fragment);$('order-count').textContent=`${latest.total} đơn theo bộ lọc · Mỗi trang tối đa 25 đơn.`;
    const count=status=>latest.counts.find(x=>x.order_status===status)?.n||0;
    $('admin-stats').replaceChildren(...[['Đơn mới',count('new')],['Đang xử lý',count('confirmed')+count('packing')],['Thông báo chưa gửi',latest.unsent]].map(([label,value])=>{const e=node('div',undefined,'admin-stat');e.append(node('strong',String(value)),node('span',label));return e;}));
    $('page-label').textContent=`${page} / ${Math.max(1,Math.ceil(latest.total/25))}`;$('page-prev').disabled=page<=1;$('page-next').disabled=page*25>=latest.total;$('export-orders').href='/api/admin/export?'+params();
  }
  function openOrder(o){selected=o;$('order-detail-id').textContent=o.id;$('order-detail-message').textContent='';const body=$('order-detail-body');body.replaceChildren();
    for(const text of [new Date(o.createdAt).toLocaleString('vi-VN'),o.customer.name,o.customer.phone,o.customer.address,...o.items.map(i=>`${i.name} × ${i.quantity} · ${money(i.subtotal)}`),'Tiền hàng: '+money(o.total)+(o.demoPricing?' · Giá minh họa':''),o.customer.note?'Ghi chú: '+o.customer.note:'',`Telegram: ${notifications[o.notificationStatus]} · ${o.attempts} lần gửi`])if(text)body.append(node('p',text));
    const call=node('a','Gọi khách');call.href='tel:'+o.customer.phone;const zalo=node('a','Mở Zalo của khách');zalo.href='https://zalo.me/'+o.customer.phone;zalo.target='_blank';zalo.rel='noopener';body.append(call,zalo);
    $('order-detail-status').value=o.status;$('retry-order').disabled=['sent','simulated'].includes(o.notificationStatus);$('order-dialog').showModal();}
  $('order-detail-close').addEventListener('click',()=>$('order-dialog').close());
  $('save-order-status').addEventListener('click',async()=>{try{await api('status','PUT',{id:selected.id,status:$('order-detail-status').value});$('order-detail-message').textContent='Đã lưu trạng thái. Khách có thể tra cứu trạng thái mới.';await loadOrders();}catch(e){$('order-detail-message').textContent=e.message;}});
  $('retry-order').addEventListener('click',async()=>{const b=$('retry-order');b.disabled=true;try{const r=await api('retry','POST',{id:selected.id});$('order-detail-message').textContent=r.skipped?'Chưa gửi: kiểm tra cấu hình Telegram và chế độ thử.':`Đã gửi ${r.sent}; chưa gửi được ${r.failed}.`;await loadOrders();}catch(e){$('order-detail-message').textContent=e.message;}finally{b.disabled=false;}});
  $('retry-outbox').addEventListener('click',async()=>{const b=$('retry-outbox');b.disabled=true;try{const r=await api('retry','POST',{});message(r.skipped?'Chưa gửi: kiểm tra cấu hình Telegram và chế độ thử.':`Đã gửi lại ${r.sent} thông báo; ${r.failed} lỗi. Đợt này xử lý tối đa 5 đơn đến hạn.`);await loadOrders();}catch(e){message(e.message);}finally{b.disabled=false;}});
  $('order-filter').addEventListener('submit',event=>{event.preventDefault();page=1;loadOrders().catch(e=>message(e.message));});
  for(const [id,delta] of [['page-prev',-1],['page-next',1]])$(id).addEventListener('click',()=>{page+=delta;loadOrders().catch(e=>message(e.message));});
  let uploading=0;
  async function compressedImage(file){
    if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Chọn ảnh JPG, PNG hoặc WebP.');
    if(file.size>12*1024*1024)throw Error('Ảnh gốc tối đa 12 MB.');
    const url=URL.createObjectURL(file),img=new Image();
    try{img.src=url;await img.decode();if(img.width*img.height>40000000)throw Error('Ảnh quá lớn, hãy thu nhỏ ảnh trước.');
      const scale=Math.min(1,1400/Math.max(img.width,img.height));const canvas=document.createElement('canvas');canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
      for(const quality of [.86,.72,.58,.42]){const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));if(blob&&blob.size<=300*1024)return blob;}
      throw Error('Ảnh nhiều chi tiết vẫn trên 300 KB sau nén. Hãy chọn ảnh nhỏ hơn.');
    }finally{URL.revokeObjectURL(url);}
  }
  function imageField(label,name,value,onChange){
    const box=node('div',undefined,'wide admin-image-field'),title=node('strong',label),input=node('input'),preview=node('img'),file=node('input'),status=node('span','Ảnh được nén trước khi tải lên.','upload-status');
    input.type='hidden';input.name=name;input.value=value||'';
    preview.alt=label;preview.hidden=!value;if(value)preview.src=value;
    file.type='file';file.accept='image/jpeg,image/png,image/webp';file.setAttribute('aria-label',label+' từ máy');
    file.addEventListener('change',async()=>{if(!file.files[0])return;uploading++;file.disabled=true;status.textContent='Đang nén và tải ảnh…';
      try{const blob=await compressedImage(file.files[0]);const response=await fetch('/api/admin/media',{method:'POST',headers:{'content-type':blob.type,'x-hta-admin':'1'},body:blob,signal:AbortSignal.timeout(30000)});const result=await response.json();if(!response.ok)throw Error(result.message||'Chưa tải được ảnh.');input.value=result.url;preview.src=result.url;preview.hidden=false;status.textContent='Đã tải ảnh · '+Math.round(result.size/1024)+' KB. Bấm Lưu để áp dụng.';onChange?.(result.url);}
      catch(e){status.textContent=e.message;}finally{uploading--;file.disabled=false;file.value='';}
    });
    const clear=node('button','Bỏ ảnh đã chọn','outline-button');clear.type='button';clear.addEventListener('click',()=>{input.value='';preview.removeAttribute('src');preview.hidden=true;status.textContent='Đã bỏ chọn. Bấm Lưu để áp dụng.';onChange?.('');});
    box.append(title,preview,file,clear,input,status);return box;
  }
  function videoField(value){
    const box=node('div',undefined,'wide admin-video-field'),title=node('strong','Video sản phẩm'),note=node('small','MP4 tối đa 50 MB/video. Nên xuất H.264/AAC. Tải xong rồi bấm Lưu để áp dụng.'),urlLabel=field('Hoặc dán đường dẫn video MP4','videoUrl',value,'text',true),input=urlLabel.querySelector('input'),preview=node('video'),file=node('input'),choose=node('button','Thêm video từ máy','outline-button'),clear=node('button','Bỏ video','outline-button'),cancel=node('button','Hủy tải','outline-button'),progress=node('progress'),status=node('span','','upload-status');
    let current=null;preview.controls=true;preview.preload='metadata';preview.setAttribute('playsinline','');
    const refresh=()=>{preview.hidden=!input.value;if(input.value)preview.src=input.value;else preview.removeAttribute('src');};refresh();
    input.addEventListener('change',refresh);file.type='file';file.accept='video/mp4,.mp4';file.hidden=true;file.setAttribute('aria-label','Chọn video từ máy');choose.type=clear.type=cancel.type='button';cancel.hidden=true;progress.max=100;progress.value=0;progress.hidden=true;progress.setAttribute('aria-label','Tiến trình tải video');status.setAttribute('role','status');
    choose.addEventListener('click',()=>file.click());clear.addEventListener('click',()=>{input.value='';refresh();status.textContent='Đã bỏ chọn video. Bấm Lưu để áp dụng; tệp trong kho vẫn được giữ.';});cancel.addEventListener('click',()=>current?.abort());
    file.addEventListener('change',()=>{
      const video=file.files[0];if(!video)return;
      if(video.size>50000000){status.textContent='Video tối đa 50 MB. Hãy nén hoặc cắt ngắn video rồi chọn lại.';file.value='';return;}
      if(!video.size||(!['video/mp4',''].includes(video.type))||!video.name.toLowerCase().endsWith('.mp4')){status.textContent='Chọn tệp MP4 để tải lên.';file.value='';return;}
      const xhr=new XMLHttpRequest();current=xhr;uploading++;choose.disabled=clear.disabled=input.disabled=true;cancel.hidden=false;progress.hidden=false;progress.value=0;status.textContent='Đang tải video…';
      const finish=()=>{current=null;uploading--;choose.disabled=clear.disabled=input.disabled=false;cancel.hidden=true;progress.hidden=true;file.value='';};
      xhr.open('POST','/api/admin/videos');xhr.timeout=600000;xhr.setRequestHeader('content-type','video/mp4');xhr.setRequestHeader('x-hta-admin','1');
      xhr.upload.onprogress=e=>{if(e.lengthComputable){progress.value=Math.round(e.loaded/e.total*100);status.textContent=progress.value===100?'Đang lưu video…':'Đang tải video: '+progress.value+'%';}};
      xhr.onload=()=>{try{const result=JSON.parse(xhr.responseText);if(xhr.status<200||xhr.status>=300||!result.ok||!result.url)throw Error(result.message||'Chưa tải được video.');input.value=result.url;refresh();status.textContent='Đã tải video · '+(result.size/1000000).toFixed(1)+' MB. Bấm Lưu để áp dụng.';}catch(e){status.textContent=e.message||'Máy chủ chưa trả về kết quả hợp lệ.';}finally{finish();}};
      xhr.onerror=()=>{status.textContent='Mất kết nối khi tải video. Video đang lưu vẫn được giữ; hãy thử lại.';finish();};xhr.ontimeout=()=>{status.textContent='Tải quá lâu. Kiểm tra mạng rồi thử lại.';finish();};xhr.onabort=()=>{status.textContent='Đã hủy tải. Video đang lưu vẫn được giữ.';finish();};xhr.send(video);
    });
    box.append(title,note,preview,choose,file,cancel,clear,progress,status,urlLabel);return box;
  }
  function checkbox(name,text,checked){const l=node('label',undefined,'admin-checkbox'),input=node('input');input.type='checkbox';input.name=name;input.checked=checked;l.append(input,document.createTextNode(text));return l;}
  function installCreate(){
    if($('create-product'))return;
    const add=node('button','Thêm sản phẩm','dark-button');add.id='create-product';add.type='button';$('product-editors').before(add);
    const dialog=node('dialog',undefined,'admin-create-dialog'),form=node('form'),heading=node('h2','Thêm sản phẩm'),note=node('p','Tải ảnh, nhập thông tin và lưu. Ảnh thường có hiệu ứng zoom/nghiêng; chuyển động tai nghe rời hộp cần ảnh tách lớp.'),fields=node('div',undefined,'admin-product-fields'),error=node('p','','upload-status');
    fields.append(field('Mã đường dẫn (chữ thường, số, gạch ngang)','id',''),field('Tên sản phẩm','name',''),field('Giá bán (đ)','price','','number'),field('Giá gốc trước giảm (đ, không bắt buộc)','originalPrice','','number'),field('Giới thiệu ngắn','tagline','','text',true),field('Mô tả sản phẩm','description','','textarea',true),imageField('Ảnh sản phẩm','realPhoto',''),videoField(''));
    const save=node('button','Lưu sản phẩm','dark-button'),cancel=node('button','Đóng','outline-button');save.type='submit';cancel.type='button';cancel.addEventListener('click',()=>{if(!uploading)dialog.close();});
    form.append(heading,note,fields,error,save,cancel);dialog.append(form);document.body.append(dialog);
    add.addEventListener('click',()=>dialog.showModal());
    form.addEventListener('submit',async event=>{event.preventDefault();if(uploading){error.textContent='Chờ ảnh/video tải xong trước khi lưu.';return;}save.disabled=true;
      try{const data={};for(const el of form.querySelectorAll('input,textarea'))if(el.name)data[el.name]=['price','originalPrice'].includes(el.name)?(el.value===''?null:Number(el.value)):el.value.trim();
        catalog=await api('products','POST',data);dialog.close();form.reset();const video=fields.querySelector('video');video.removeAttribute('src');video.hidden=true;fields.querySelectorAll('.upload-status').forEach(e=>e.textContent='');fields.querySelector('[name=realPhoto]').value='';fields.querySelector('img').hidden=true;error.textContent='';renderCatalog();message('Đã thêm sản phẩm. Mở trang bán hàng và tải lại để xem.');
      }catch(e){error.textContent=e.message;}finally{save.disabled=false;}
    });
  }

  function field(label,name,value,type='text',wide=false){const l=node('label',label,wide?'wide':'');const input=node(type==='textarea'?'textarea':'input');input.name=name;input.value=value??'';if(type!=='textarea')input.type=type;input.required=!['originalPrice','realPhoto','videoUrl','popupPhoto','micAudioUrl','micTestNotes','batteryMusic','batteryCalls','batteryCase','batteryConditions','batteryTestDate'].includes(name);if(type==='number'){input.min='1000';input.max='100000000';input.step='1';}l.append(input);return l;}
  function contentButton(product){
    const button=node('button','Chỉnh mục Đặc điểm','outline-button admin-content-launch');
    button.type='button';
    button.addEventListener('click',async()=>{
      button.disabled=true;
      try{
        const {openProductContent}=await import('./admin-product-content.js?v=2');
        await openProductContent(product,{api,imageField,busy:()=>Boolean(uploading)});
      }catch(e){message(e.message);}
      finally{button.disabled=false;}
    });
    return button;
  }
  function renderCatalog(){const fragment=document.createDocumentFragment();catalog.products.forEach((p,index)=>{const d=node('details',undefined,'admin-product-editor');d.dataset.id=p.id;d.open=index===0;d.append(node('summary',p.name),contentButton(p));const fields=node('div',undefined,'admin-product-fields');fields.append(field('Tên sản phẩm','name',p.name),field('Giá bán / giá sale (VND)','price',p.price,'number'),field('Giá gốc trước giảm (VND, để trống nếu không sale)','originalPrice',p.originalPrice,'number'),field('Câu giới thiệu ngắn','tagline',p.tagline,'text',true),field('Mô tả chính','description',p.description,'textarea',true),imageField('Ảnh sản phẩm từ máy','realPhoto',p.realPhoto),videoField(p.videoUrl));fields.append(imageField('Ảnh popup trên điện thoại','popupPhoto',p.popupPhoto),field('Bản thu mic thật (.mp3/.m4a/.wav, đường dẫn)','micAudioUrl',p.micAudioUrl,'text',true),field('Điện thoại, ứng dụng, môi trường và ngày thử mic','micTestNotes',p.micTestNotes,'textarea',true),field('Pin nghe nhạc đã đo (ví dụ: khoảng … giờ)','batteryMusic',p.batteryMusic),field('Pin đàm thoại đã đo','batteryCalls',p.batteryCalls),field('Hộp sạc: số lần sạc / tổng thời gian đã đo','batteryCase',p.batteryCase,'text',true),field('Điều kiện đo: máy, âm lượng, ANC, lô hàng','batteryConditions',p.batteryConditions,'textarea',true),field('Ngày đo pin','batteryTestDate',p.batteryTestDate,'date',true));d.append(fields);const l=node('label',undefined,'admin-checkbox'),check=node('input');check.type='checkbox';check.name='available';check.checked=p.available!==false;l.append(check,document.createTextNode('Nhận đặt hàng mẫu này'));d.append(l);d.append(checkbox('visible','Hiển thị trên trang bán hàng',p.visible!==false));fragment.append(d);});$('product-editors').replaceChildren(fragment);for(const key of ['phone','email','address'])$('store-editor').elements[key].value=catalog.store[key];$('store-editor').elements.demoPricing.checked=catalog.store.demoPricing;$('store-editor').elements.freeShipping.checked=catalog.store.freeShipping===true;}
  function productEdits(){return Object.fromEntries([...document.querySelectorAll('.admin-product-editor')].map(d=>{const values={};for(const input of d.querySelectorAll('input,textarea'))if(input.name)values[input.name]=input.type==='checkbox'?input.checked:input.name==='price'?Number(input.value):input.name==='originalPrice'?(input.value===''?null:Number(input.value)):input.value;return [d.dataset.id,values];}));}
  function storeEdits(){const form=$('store-editor');return {phone:form.elements.phone.value.trim(),email:form.elements.email.value.trim(),address:form.elements.address.value.trim(),demoPricing:form.elements.demoPricing.checked,freeShipping:form.elements.freeShipping.checked};}
  for(const id of ['product-editor','store-editor'])$(id).addEventListener('submit',async event=>{event.preventDefault();if(uploading){message('Chờ ảnh/video tải xong trước khi lưu.');return;}const button=event.target.querySelector('button[type="submit"],button:not([type])');button.disabled=true;try{catalog=await api('catalog','PUT',{products:productEdits(),store:storeEdits()});message('Đã lưu. Trang bán hàng và giá tính đơn đã cập nhật; tải lại trang bán hàng để xem.');renderCatalog();}catch(e){message(e.message);}finally{button.disabled=false;}});
  async function telegramStatus(){const s=await api('telegram');$('telegram-status').textContent=s.configured?`Đã cấu hình cuộc trò chuyện ${s.chatId}.${s.testMode?' Đang ở chế độ thử, không gửi tin thật.':''}`:'Chưa cấu hình Telegram.';const b=$('telegram-editor').querySelector('button');b.disabled=!s.canSave;if(!s.canSave)$('telegram-status').textContent+=' Máy chủ cần HTA_SETTINGS_KEY để lưu cấu hình.';}
  $('telegram-editor').addEventListener('submit',async event=>{event.preventDefault();if(uploading){message('Chờ ảnh/video tải xong trước khi lưu.');return;}const button=event.target.querySelector('button');button.disabled=true;try{const r=await api('telegram','PUT',Object.fromEntries(new FormData(event.target)));event.target.reset();message(r.message);await telegramStatus();}catch(e){message(e.message);}finally{button.disabled=false;}});
  document.querySelectorAll('[data-panel]').forEach(button=>button.addEventListener('click',()=>{document.querySelectorAll('[data-panel]').forEach(b=>{b.setAttribute('aria-pressed',String(b===button));$('panel-'+b.dataset.panel).hidden=b!==button;});message('');}));
  $('local-login').addEventListener('submit',async event=>{event.preventDefault();try{await api('login','POST',{password:event.target.elements.password.value});event.target.reset();await start();}catch(e){message(e.message);}});
  $('admin-logout').addEventListener('click',async()=>{if(hosted){location.assign('/signout-with-chatgpt?return_to=%2Fquan-tri');return;}try{await api('logout','POST',{});showLogin(false);}catch(e){message(e.message);}});
  function openLinkedProduct(){
    const id=new URLSearchParams(location.search).get('product');
    if(!id)return;
    const editor=[...$('product-editors').children].find(row=>row.dataset.id===id);
    if(!editor)return;
    document.querySelector('[data-panel="products"]').click();
    editor.open=true;
    editor.querySelector('.admin-content-launch').click();
  }
  async function start(){const session=await api('session');hosted=session.identity.hosted;$('admin-login').hidden=true;$('admin-workspace').hidden=false;$('admin-logout').hidden=false;$('admin-identity').textContent=session.identity.name;message('');catalog=await api('catalog');renderCatalog();installCreate();openLinkedProduct();await Promise.all([loadOrders(),telegramStatus()]);}
  start().catch(e=>{if($('admin-login').hidden)message(e.message);});
})();
