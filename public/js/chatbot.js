(() => {
  const node = (tag,text) => { const e=document.createElement(tag); if(text) e.textContent=text; return e; };
  const labels = {track:'Tra cứu đơn',cancel:'Yêu cầu hủy đơn',address:'Đổi thông tin nhận hàng',warranty:'Yêu cầu bảo hành'};
  const root = node('aside');
  root.className = 'hta-chat';
  root.setAttribute('aria-label','HTA AI Assistant');
  root.innerHTML = `
    <button class="hta-chat-launch" type="button" aria-label="Mở hỗ trợ HTA" aria-describedby="hta-chat-move" aria-expanded="false" aria-controls="hta-chat-panel">
      <img src="/assets/ui/hta-support.webp" width="52" height="52" alt="" draggable="false">
      <span class="hta-chat-ready" aria-hidden="true"></span>
    </button>
    <span id="hta-chat-move" class="hta-chat-sr">Kéo nút hoặc dùng các phím mũi tên để đổi vị trí. Phím Home đưa nút về góc dưới.</span>
    <section id="hta-chat-panel" class="hta-chat-panel" aria-labelledby="hta-chat-title" hidden>
      <header class="hta-chat-header">
        <img class="hta-chat-avatar" src="/assets/ui/hta-support.webp" width="34" height="34" alt="" draggable="false">
        <div><h2 id="hta-chat-title">HTA AI Assistant</h2><p class="hta-chat-state">Sẵn sàng hỗ trợ</p></div>
        <button class="hta-chat-icon" type="button" data-chat-min aria-label="Thu nhỏ">−</button>
        <button class="hta-chat-icon" type="button" data-chat-close aria-label="Đóng khung chat">×</button>
      </header>
      <div class="hta-chat-scroll" role="log" aria-label="Tin nhắn" aria-live="polite">
        <p class="hta-chat-bubble">Chào bạn! Bạn đang tìm tai nghe theo nhu cầu hoặc ngân sách nào?</p>
        <div class="hta-chat-messages"></div>
      </div>
      <div class="hta-chat-suggestions" aria-label="Câu hỏi gợi ý"></div>
      <form class="hta-chat-order" hidden>
        <strong></strong>
        <label>Mã đơn<input name="id" maxlength="32" required autocomplete="off"></label>
        <label>SĐT đặt hàng<input name="phone" type="tel" inputmode="tel" maxlength="24" required autocomplete="off"></label>
        <label class="hta-chat-confirm" hidden><input name="confirm" type="checkbox"> Tôi xác nhận gửi yêu cầu cho nhân viên</label>
        <div><button class="hta-chat-primary" type="submit">Tiếp tục</button> <button class="hta-chat-plain" type="button" data-order-close>Đóng biểu mẫu</button></div>
        <output role="status"></output>
      </form>
      <p class="hta-chat-feedback" role="status" hidden></p>
      <form class="hta-chat-compose">
        <label class="hta-chat-sr" for="hta-chat-input">Câu hỏi của bạn</label>
        <textarea id="hta-chat-input" name="question" rows="1" maxlength="500" required placeholder="Hỏi về tai nghe, giá, đơn hàng…"></textarea>
        <button class="hta-chat-primary" type="submit">Gửi</button>
      </form>
      <footer><a href="/chinh-sach/bao-mat">Quyền riêng tư</a><button class="hta-chat-plain" type="button" data-chat-delete>Xóa chat</button></footer>
    </section>`;
  document.body.append(root);
  const find = selector => root.querySelector(selector);
  const panel=find('.hta-chat-panel'), launch=find('.hta-chat-launch'), scroll=find('.hta-chat-scroll');
  const buybar=document.getElementById('product-buybar'), toast=document.getElementById('shop-toast');
  const cart=document.getElementById('cart-dialog'), cartButton=document.getElementById('cart-toggle');
  const positionKey='hta-chat-position';
  const defaultPosition={x:1,y:1};
  let position=defaultPosition, drag=null, suppressClick=false, layoutFrame=0;
  try {
    const saved=JSON.parse(localStorage.getItem(positionKey));
    if ([saved?.x,saved?.y].every(value=>Number.isFinite(value) && value>=0 && value<=1)) position=saved;
  } catch { /* The launcher still works when storage is blocked. */ }

  const messages=find('.hta-chat-messages'), compose=find('.hta-chat-compose'), input=compose.elements.question;
  const order=find('.hta-chat-order'), feedback=find('.hta-chat-feedback');
  const money=new Intl.NumberFormat('vi-VN');
  const titles={bot:'Sẵn sàng hỗ trợ',waiting:'Đang chờ nhân viên',human:'Nhân viên đang hỗ trợ'};
  let session='', after=0, timer, pending=false, syncing=false, lastActivity=0, action, retry, supportRetry;
  const state = (key,value) => { try { return value===undefined ? sessionStorage.getItem(key) : sessionStorage.setItem(key,value); } catch { return null; } };
  const hint = (text,typing=false) => {
    feedback.textContent=text;
    feedback.classList.toggle('is-typing',typing);
    feedback.hidden=!text;
  };

  async function api(path, method='GET', data) {
    const response = await fetch('/api/chat/'+path,{method,signal:AbortSignal.timeout(15000),
      ...(data ? {headers:{'content-type':'application/json'},body:JSON.stringify(data)} : {})});
    const result = await response.json();
    if (!response.ok) {
      const failure=new Error(result.message || 'Chưa kết nối được với trợ lý.');
      failure.status=response.status;
      throw failure;
    }
    return result;
  }

  function button(label, click) {
    const b=node('button',label);
    b.type='button';
    b.addEventListener('click',click);
    return b;
  }

  function showOrder(kind) {
    action=kind;
    supportRetry=null;
    order.reset();
    order.querySelector('strong').textContent=labels[kind];
    order.querySelector('.hta-chat-confirm').hidden=kind==='track';
    order.elements.confirm.required=kind!=='track';
    order.querySelector('output').textContent='';
    order.hidden=false;
    order.elements.id.focus();
  }

  function productCard(product) {
    const card=node('div'), link=node('a'), label=node('strong',product.name);
    link.href='/san-pham/'+encodeURIComponent(product.id);
    card.className='hta-chat-product';
    if (product.image && (/^\/(?!\/)/.test(product.image) || /^https:\/\//i.test(product.image))) {
      const image=node('img'); image.src=product.image; image.width=56; image.height=56; image.alt=''; image.loading='lazy';
      link.append(image);
    }
    link.append(label);
    const price=node('p',money.format(product.price)+' ₫'+(product.demo?' · Giá minh họa':''));
    card.append(link,price);
    if (!product.available) card.append(node('small','Tạm ngừng nhận đơn'));
    else if (window.HTA?.addChatProduct) {
      const buy = async (checkout, event) => {
        const control=event.currentTarget;
        control.disabled=true;
        try {
          await window.HTA.addChatProduct(product.id,product.price,checkout);
          if (checkout) toggle(false);
          else hint('Đã thêm '+product.name+' vào giỏ.');
        } catch(error) { hint(error.message); }
        finally { control.disabled=false; }
      };
      card.append(button('Thêm vào giỏ',event=>buy(false,event)),button('Mua ngay',event=>buy(true,event)));
    } else {
      const buy=node('a','Xem và mua');
      buy.href=link.href;
      card.append(buy);
    }
    return card;
  }

  function render(result) {
    if (result.id !== session) { messages.replaceChildren(); after=0; session=result.id || ''; }
    find('.hta-chat-state').textContent=titles[result.mode] || titles.bot;
    const nearBottom=scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<100;
    let added=false;
    for (const message of result.messages || []) {
      if (message.seq<=after) continue;
      const item=node('article');
      const author=node('strong',message.role==='customer'?'Bạn':message.role==='staff'?'Nhân viên':'HTA AI Assistant');
      item.className='hta-chat-bubble';
      item.dataset.role=message.role;
      item.append(author,node('p',message.text));
      for (const product of message.products || []) item.append(productCard(product));
      if (labels[message.action]) item.append(button(labels[message.action],()=>showOrder(message.action)));
      if (['/chinh-sach/bao-hanh','/chinh-sach/giao-hang'].includes(message.link)) {
        const link=node('a','Xem chính sách');
        link.href=message.link;
        item.append(link);
      }
      messages.append(item);
      after=message.seq;
      added=true;
    }
    while (messages.children.length>100) messages.firstElementChild.remove();
    if (added && (nearBottom || pending)) scroll.scrollTop=scroll.scrollHeight;
  }

  function schedule() {
    clearTimeout(timer);
    if (!panel.hidden && !document.hidden && session) {
      const mode=find('.hta-chat-state').textContent;
      const active=Date.now()-lastActivity<120000 || mode===titles.waiting || mode===titles.human;
      timer=setTimeout(sync,active?12000:45000);
    }
  }
  async function sync(showError=false) {
    if (pending || syncing) { schedule(); return; }
    syncing=true;
    try { const result=await api('session?after='+after); if(!pending) render(result); }
    catch { if (showError) hint('Kết nối đang gián đoạn. Bạn có thể thử gửi lại.'); }
    finally { syncing=false; schedule(); }
  }

  const clamp = (value,min,max) => Math.min(Math.max(min,value),Math.max(min,max));

  function bounds() {
    const viewport=window.visualViewport;
    const x=viewport?.offsetLeft || 0, y=viewport?.offsetTop || 0;
    const css=getComputedStyle(root);
    const right=Math.min(document.documentElement.clientWidth,x+(viewport?.width ?? innerWidth));
    const bottom=Math.min(document.documentElement.clientHeight,y+(viewport?.height ?? innerHeight));
    let floor=bottom;
    if (buybar?.classList.contains('is-visible') && buybar.offsetHeight) {
      floor=Math.min(floor,document.documentElement.clientHeight-buybar.offsetHeight);
    }
    if (toast && !toast.hidden && toast.offsetHeight) floor=Math.min(floor,toast.getBoundingClientRect().top);
    const size=parseFloat(css.getPropertyValue('--hta-launch-size'));
    const left=x+parseFloat(css.paddingLeft), top=y+parseFloat(css.paddingTop);
    return {left,top,right:right-parseFloat(css.paddingRight),
      bottom:Math.max(top+size,floor-parseFloat(css.paddingBottom)),size};
  }

  function layout() {
    const frame=bounds();
    const {left,top,right,bottom,size}=frame;
    const rangeX=Math.max(0,right-left-size), rangeY=Math.max(0,bottom-top-size);
    const rect=cartButton?.getBoundingClientRect();
    const cartVisible=rect?.height>0 && rect.bottom>top && rect.top<bottom;
    let x=left+rangeX*position.x, y=top+rangeY*position.y;
    if (cartVisible && x<rect.right+5 && x+size>rect.left-5 && y<rect.bottom+5 && y+size>rect.top-5) {
      if (rect.bottom+5<=top+rangeY) y=rect.bottom+5;
      else x=clamp(rect.left-size-5,left,left+rangeX);
    }
    launch.style.left=x+'px';
    launch.style.top=y+'px';
    if (panel.hidden) return;
    const ceiling=cartVisible && rect.bottom<top+110 ? Math.max(top,rect.bottom+8) : top;
    const width=Math.min(320,right-left);
    const height=Math.min(390,Math.max(0,bottom-ceiling));
    const above=y-ceiling-8, below=bottom-y-size-8;
    const alignedX=position.x<0.5 ? x : x+size-width;
    let panelX=alignedX, panelY=above>=below ? y-height-8 : y+size+8;
    if (Math.max(above,below)<height) {
      const nextRight=x+size+8, nextLeft=x-width-8;
      if (nextRight+width<=right) panelX=nextRight;
      else if (nextLeft>=left) panelX=nextLeft;
      if (panelX!==alignedX) panelY=y+(size-height)/2;
    }
    panel.style.left=clamp(panelX,left,right-width)+'px';
    panel.style.top=clamp(panelY,ceiling,bottom-height)+'px';
    panel.style.width=width+'px';
    panel.style.height=height+'px';
  }

  function scheduleLayout() {
    if (!layoutFrame) layoutFrame=requestAnimationFrame(()=>{
      layoutFrame=0;
      layout();
    });
  }

  function moveLauncher(x,y) {
    const {left,top,right,bottom,size}=bounds();
    const rangeX=Math.max(0,right-left-size),rangeY=Math.max(0,bottom-top-size);
    position={x:rangeX ? clamp((x-left)/rangeX,0,1) : position.x,
      y:rangeY ? clamp((y-top)/rangeY,0,1) : position.y};
    scheduleLayout();
  }

  function savePosition() {
    try { localStorage.setItem(positionKey,JSON.stringify(position)); }
    catch { /* Position remains available for this page. */ }
  }

  function toggle(open, restoreFocus=true) {
    panel.hidden=!open;
    launch.hidden=open;
    launch.setAttribute('aria-expanded',String(open));
    layout();
    state('hta-chat-open',open?'1':'0');
    if (open) {
      lastActivity=Date.now();
      sync(true);
      if (restoreFocus) find('[data-chat-min]').focus();
    } else {
      clearTimeout(timer);
      order.hidden=true;
      order.reset();
      if (restoreFocus) launch.focus();
    }
  }

  async function ensureSession() {
    if (!session) render(await api('session','POST'));
  }

  async function send(text) {
    if (pending || !text.trim()) return;
    pending=true;
    lastActivity=Date.now();
    compose.querySelector('button').disabled=true;
    hint('Trợ lý đang xử lý',true);
    if (retry?.text!==text) retry={text,clientId:crypto.randomUUID()};
    try {
      await ensureSession();
      render(await api('message?after='+after,'POST',retry));
      if (input.value.trim()===text) input.value='';
      hint('');
      retry=null;
    } catch(error) {
      if (!input.value) input.value=text;
      if (error.status===404) session='';
      hint(error.status ? error.message : 'Kết nối đang gián đoạn. Nhấn Gửi để thử lại.');
    } finally { pending=false; compose.querySelector('button').disabled=false; schedule(); }
  }

  for (const text of ['Tư vấn chọn tai nghe','Tai nghe dưới 250k','So sánh các mẫu','Tra cứu đơn','Gặp nhân viên']) {
    find('.hta-chat-suggestions').append(button(text,()=>text==='Tra cứu đơn'?showOrder('track'):send(text)));
  }
  compose.addEventListener('submit',event=>{event.preventDefault();send(input.value.trim());});
  input.addEventListener('keydown',event=>{
    if (event.key==='Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); compose.requestSubmit(); }
  });
  order.addEventListener('submit',async event=>{
    event.preventDefault();
    const output=order.querySelector('output'), submit=order.querySelector('button[type=submit]');
    const kind=action;
    const id=order.elements.id.value.trim();
    if(supportRetry?.id!==id || supportRetry?.action!==kind) supportRetry={id,action:kind,clientId:crypto.randomUUID()};
    const payload={...supportRetry,phone:order.elements.phone.value,confirm:order.elements.confirm.checked};
    submit.disabled=true;
    output.textContent='Đang xác minh…';
    try {
      await ensureSession();
      const result=await api('order?after='+after,'POST',payload);
      if (result.order) output.textContent=result.order.id+' · '+result.order.statusLabel;
      else { render(result); supportRetry=null; output.textContent='Yêu cầu đã được ghi nhận.'; }
    } catch(error) { output.textContent=error.message; }
    finally { order.elements.phone.value=''; order.elements.confirm.checked=false; submit.disabled=false; }
  });
  find('[data-order-close]').onclick=()=>{order.reset();order.hidden=true;input.focus();};
  find('[data-chat-min]').onclick=()=>toggle(false);
  find('[data-chat-close]').onclick=()=>{toggle(false);hint('');};
  launch.addEventListener('pointerdown',event=>{
    if (!event.isPrimary || event.button!==0 || drag) return;
    const rect=launch.getBoundingClientRect();
    suppressClick=false;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,left:rect.left,top:rect.top,moved:false};
    launch.setPointerCapture(event.pointerId);
  });
  launch.addEventListener('pointermove',event=>{
    if (drag?.id!==event.pointerId) return;
    const dx=event.clientX-drag.x, dy=event.clientY-drag.y;
    if (!drag.moved && Math.hypot(dx,dy)<7) return;
    drag.moved=true;
    launch.classList.add('is-dragging');
    moveLauncher(drag.left+dx,drag.top+dy);
  });
  const finishDrag=event=>{
    if (drag?.id!==event.pointerId) return;
    if (drag.moved) {
      suppressClick=true;
      savePosition();
    }
    drag=null;
    launch.classList.remove('is-dragging');
  };
  launch.addEventListener('pointerup',finishDrag);
  launch.addEventListener('pointercancel',finishDrag);
  launch.addEventListener('lostpointercapture',finishDrag);
  launch.addEventListener('click',event=>{
    if (suppressClick && event.detail!==0) {
      suppressClick=false;
      return;
    }
    toggle(true);
  });
  launch.addEventListener('keydown',event=>{
    const shifts={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if (!Object.hasOwn(shifts,event.key) && event.key!=='Home') return;
    event.preventDefault();
    if (event.key==='Home') {
      position=defaultPosition;
      scheduleLayout();
    } else {
      const {left,top}=launch.getBoundingClientRect(), [dx,dy]=shifts[event.key];
      const step=event.shiftKey?64:24;
      moveLauncher(left+dx*step,top+dy*step);
    }
    savePosition();
  });
  panel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();toggle(false);}});
  find('[data-chat-delete]').onclick=async ()=>{
    if (pending || !confirm('Xóa lịch sử trò chuyện trên thiết bị và máy chủ?')) return;
    try {
      await api('session','DELETE');
      render({messages:[],mode:'bot'});
      order.reset();order.hidden=true;input.value='';retry=null;
      hint('Đã xóa lịch sử trò chuyện.');
    } catch (error) { hint(error.message); }
  };
  document.addEventListener('visibilitychange',()=>document.hidden?clearTimeout(timer):(!panel.hidden && sync()));

  if (buybar) {
    new MutationObserver(scheduleLayout).observe(buybar,{attributes:true,attributeFilter:['class']});
    new ResizeObserver(scheduleLayout).observe(buybar);
  }
  if (cart) new MutationObserver(()=>{
    root.classList.toggle('is-checkout',cart.open);
    if (cart.open && !panel.hidden) toggle(false,false);
    scheduleLayout();
  }).observe(cart,{attributes:true,attributeFilter:['open']});
  if (toast) new MutationObserver(scheduleLayout).observe(toast,{attributes:true,attributeFilter:['hidden']});
  if (cartButton) window.addEventListener('scroll',scheduleLayout,{passive:true});
  window.addEventListener('resize',scheduleLayout);
  window.visualViewport?.addEventListener('resize',scheduleLayout);
  window.visualViewport?.addEventListener('scroll',scheduleLayout);
  if (state('hta-chat-open')==='1') toggle(true,false);
  else layout();
})();
