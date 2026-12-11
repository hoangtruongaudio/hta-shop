(() => {
  const root=document.querySelector('#admin-chatbot');
  if (!root) return;
  const find=selector=>root.querySelector(selector);
  const el=(tag,text)=>{ const item=document.createElement(tag); if(text) item.textContent=text; return item; };
  const status=find('[data-chat-admin-status]'), detail=find('[data-chat-detail]'), list=find('[data-chat-list]');
  const log=find('[data-chat-log]'), config=find('[data-chat-config]'), reply=find('[data-chat-reply]');
  const modes={bot:'Chatbot đang hỗ trợ',waiting:'Chờ nhân viên',human:'Nhân viên đang phụ trách'};
  const notices={none:'Chưa cần',pending:'Chờ gửi',sending:'Đang gửi',sent:'Đã gửi',unavailable:'Kênh chưa sẵn sàng',failed:'Gửi lỗi'};
  const topics={orders:'Tra cứu và hỗ trợ đơn',policy:'Chính sách',advice:'Tư vấn',catalog:'Giá và mẫu',compare:'So sánh',support:'Gặp nhân viên',features:'Tính năng',checkout:'Đặt hàng',ai_answer:'Trả lời bằng AI',faq:'Câu hỏi thường gặp'};
  const labels={staff:'Nhân viên',customer:'Khách',bot:'HTA AI Assistant'};
  const shown=new Set();
  let page=1,id='',after=0,before=0,timer,loading=false,selectedEpoch=0,replyKey;

  async function api(path='', method='GET', data) {
    const response=await fetch('/api/admin/chat'+path,{method,signal:AbortSignal.timeout(10000),
      headers:{'x-hta-admin':'1',...(data?{'content-type':'application/json'}:{})},
      ...(data?{body:JSON.stringify(data)}:{})});
    const result=await response.json();
    if (!response.ok) throw new Error(result.message || 'Chưa kết nối được với hội thoại.');
    return result;
  }

  function line(message) {
    const item=el('li'), label=el('strong',labels[message.role] || message.role);
    item.append(label,el('p',message.text));
    return item;
  }
  function render(result, older=false) {
    detail.hidden=false;
    find('[data-chat-mode]').textContent=(modes[result.mode] || result.mode)+' · Telegram: '+(notices[result.notice] || result.notice);
    const fragment=document.createDocumentFragment();
    for (const message of result.messages) {
      if(shown.has(message.seq)) continue;
      shown.add(message.seq);
      fragment.append(line(message));
    }
    if (result.messages.length) {
      const first=result.messages[0].seq,last=result.messages.at(-1).seq;
      before=before?Math.min(before,first):first;
      after=Math.max(after,last);
    }
    if (older) log.prepend(fragment);
    else log.append(fragment);
    if (!older) log.scrollTop=log.scrollHeight;
    if (older || result.messages.length>0 && log.children.length===result.messages.length) {
      find('[data-chat-older]').disabled=result.messages.length<60;
    }
  }

  async function conversations() {
    const result=await api('?page='+page);
    list.replaceChildren();
    for (const conversation of result.sessions) {
      const item=el('li'), button=el('button',(modes[conversation.mode] || conversation.mode)+' · '+new Date(conversation.updated_at).toLocaleString('vi-VN'));
      button.type='button';
      button.append(el('small',conversation.id));
      button.onclick=()=>{history.replaceState(null,'','#hoi-thoai='+conversation.id); choose(conversation.id);};
      item.append(button);
      list.append(item);
    }
    if (!list.children.length) list.append(el('li','Chưa có hội thoại.'));
    find('[data-chat-prev]').disabled=page===1;
    find('[data-chat-next]').disabled=!result.next;
  }
  async function choose(value) {
    const epoch=++selectedEpoch;
    id=value;after=0;before=0;shown.clear();log.replaceChildren();reply.reset();replyKey=null;detail.hidden=true;
    try { const result=await api('?id='+id); if (epoch===selectedEpoch) {render(result);status.textContent='';} }
    catch(error) { if(epoch===selectedEpoch) status.textContent=error.message; }
  }
  async function refresh(older=false) {
    if (!id || loading) return;
    const epoch=selectedEpoch;
    loading=true;
    try {
      const cursor=older?'&before='+before:'&after='+after;
      const result=await api('?id='+id+cursor);
      if(epoch===selectedEpoch) render(result,older);
    } catch(error) { if(epoch===selectedEpoch) status.textContent=error.message; }
    finally {loading=false;}
  }
  function update(data) {
    const epoch=selectedEpoch;
    return api('?id='+id+'&after='+after,'POST',data).then(result=>{
      if(epoch===selectedEpoch) {render(result);status.textContent='';}
    });
  }
  async function run(task) {
    try {await task();} catch(error) {status.textContent=error.message;}
  }

  const faqList=find('[data-chat-faqs]');
  function addFaq(entry={}) {
    if(faqList.children.length>=20) return;
    const row=el('div'), question=el('label','Câu hỏi'), answer=el('label','Câu trả lời');
    const q=el('input'), a=el('textarea'), remove=el('button','Xóa câu hỏi');
    q.required=a.required=true;
    q.maxLength=150;a.maxLength=600;
    q.value=entry.question || '';a.value=entry.answer || '';
    question.append(q);answer.append(a);
    remove.type='button'; remove.onclick=()=>row.remove();
    row.append(question,answer,remove);
    faqList.append(row);
  }
  async function loadConfig() {
    const result=await api('/config');
    config.elements.enabled.checked=result.config.enabled;
    config.elements.enabled.disabled=!result.aiReady;
    const model=config.elements.model;
    model.replaceChildren(...result.models.map(value=>new Option(value,value)));
    model.value=result.config.model;
    faqList.replaceChildren();
    result.config.faqs.forEach(addFaq);
    find('[data-chat-metrics]').textContent=`AI hôm nay ${result.today}/${result.limit} lượt. Đơn được hỗ trợ trong 30 ngày: ${result.assisted}.`+
      (result.aiReady?'':' Workers AI chưa được bật cho môi trường này.');
    find('[data-chat-topics]').replaceChildren(...result.metrics.filter(row=>row.metric.startsWith('topic:'))
      .map(row=>el('li',(topics[row.metric.slice(6)] || row.metric.slice(6))+' · '+row.total)));
  }

  find('[data-chat-add]').onclick=()=>addFaq();
  config.onsubmit=event=>{
    event.preventDefault();
    run(async()=>{
      const faqs=[...faqList.children].map(row=>({question:row.querySelector('input').value,answer:row.querySelector('textarea').value}));
      await api('/config','PUT',{enabled:config.elements.enabled.checked,model:config.elements.model.value,faqs});
      await loadConfig();status.textContent='Đã lưu cấu hình.';
    });
  };
  reply.onsubmit=event=>{
    event.preventDefault();
    const text=reply.elements.reply.value.trim(), epoch=selectedEpoch;
    if(!text) return;
    if(replyKey?.reply!==text) replyKey={reply:text,clientId:crypto.randomUUID()};
    const submit=reply.querySelector('button');
    submit.disabled=true;
    run(async()=>{
      try {
        await update(replyKey);
        if(epoch===selectedEpoch) {reply.reset();replyKey=null;}
        await conversations();
      } finally {submit.disabled=false;}
    });
  };
  find('[data-chat-take]').onclick=()=>run(()=>update({mode:'human'}).then(conversations));
  find('[data-chat-release]').onclick=()=>run(()=>update({mode:'bot'}).then(conversations));
  find('[data-chat-refresh]').onclick=()=>run(()=>Promise.all([conversations(),refresh()]));
  find('[data-chat-older]').onclick=()=>refresh(true);
  find('[data-chat-prev]').onclick=()=>{if(page>1){page--;run(conversations);}};
  find('[data-chat-next]').onclick=()=>{page++;run(conversations);};
  find('[data-chat-remove]').onclick=()=>run(async()=>{
    if(!confirm('Xóa hội thoại này?')) return;
    const epoch=selectedEpoch;
    await api('?id='+id,'DELETE');
    if(epoch===selectedEpoch) {id='';selectedEpoch++;detail.hidden=true;history.replaceState(null,'',location.pathname);}
    await conversations();
  });
  root.addEventListener('toggle',()=>{
    clearInterval(timer);
    if(root.open) {
      run(()=>Promise.all([conversations(),loadConfig()]));
      const deep=location.hash.match(/^#hoi-thoai=([a-f0-9-]{36})$/i)?.[1];
      if(deep && deep!==id) choose(deep);
      timer=setInterval(()=>{if(!document.hidden) refresh();},15000);
    }
  });
  const workspace=document.getElementById('admin-workspace');
  const followLink=()=>{if(!workspace.hidden && location.hash.startsWith('#hoi-thoai=')) root.open=true;};
  new MutationObserver(followLink).observe(workspace,{attributes:true,attributeFilter:['hidden']});
  followLink();
})();
