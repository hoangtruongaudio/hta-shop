(() => {
  const node = (tag,text) => { const e=document.createElement(tag); if(text) e.textContent=text; return e; };
  const labels = {track:'Tra cứu đơn',cancel:'Yêu cầu hủy đơn',address:'Đổi thông tin nhận hàng',warranty:'Yêu cầu bảo hành'};
  const root = node('aside');
  root.className = 'hta-chat';
  root.setAttribute('aria-label','HTA AI Assistant');
  root.innerHTML = `
    <button class="hta-chat-launch" type="button" aria-expanded="false" aria-controls="hta-chat-panel"><span aria-hidden="true">✦</span> <span>Trợ lý HTA</span></button>
    <section id="hta-chat-panel" class="hta-chat-panel" aria-labelledby="hta-chat-title" hidden>
      <header class="hta-chat-header">
        <span class="hta-chat-avatar" aria-hidden="true">HTA</span>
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

  function toggle(open, restoreFocus=true) {
    panel.hidden=!open;
    launch.hidden=open;
    launch.setAttribute('aria-expanded',String(open));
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
  launch.onclick=()=>toggle(true);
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

  const buybar=document.getElementById('product-buybar');
  if (buybar) {
    const offset=()=>root.style.setProperty('--hta-buybar',buybar.classList.contains('is-visible')?buybar.offsetHeight+'px':'0px');
    new MutationObserver(offset).observe(buybar,{attributes:true,attributeFilter:['class']});
    new ResizeObserver(offset).observe(buybar);
    offset();
  }
  const cart=document.getElementById('cart-dialog'), toast=document.getElementById('shop-toast');
  if (cart) new MutationObserver(()=>{
    root.classList.toggle('is-checkout',cart.open);
    if (cart.open && !panel.hidden) toggle(false,false);
  }).observe(cart,{attributes:true,attributeFilter:['open']});
  if (toast) {
    const offset=()=>root.style.setProperty('--hta-toast',toast.hidden?'0px':toast.offsetHeight+'px');
    new MutationObserver(offset).observe(toast,{attributes:true,attributeFilter:['hidden']});
  }
  if (state('hta-chat-open')==='1') toggle(true,false);
})();
