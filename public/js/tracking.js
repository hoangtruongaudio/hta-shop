(() => {
  const form=document.getElementById('tracking-form'),message=document.getElementById('tracking-message'),result=document.getElementById('tracking-result');
  form.elements.id.value=new URLSearchParams(location.search).get('id')||'';
  form.addEventListener('submit',async event=>{
    event.preventDefault();const button=form.querySelector('button');button.disabled=true;message.textContent='Đang tra cứu…';result.replaceChildren();
    try {
      const response=await fetch('/api/track',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form))),signal:AbortSignal.timeout(12000)});
      const data=await response.json();if(!response.ok||!data.ok)throw new Error(data.message||'Chưa tra cứu được đơn.');
      const o=data.order,head=document.createElement('h2');head.textContent=o.statusLabel;result.append(head);
      for(const text of [o.id,new Date(o.createdAt).toLocaleString('vi-VN'),...o.items.map(i=>`${i.name} × ${i.quantity}`),'Tiền hàng: '+new Intl.NumberFormat('vi-VN').format(o.total)+'đ'+(o.demoPricing?' · Giá minh họa':'')]) { const p=document.createElement('p');p.textContent=text;result.append(p); }
      message.textContent='Đã tìm thấy đơn. Liên hệ shop nếu cần hỗ trợ giao hàng.';
    }catch(e){message.textContent=['TimeoutError','TypeError'].includes(e.name)?'Chưa kết nối được. Bạn vui lòng thử lại.':e.message;}finally{button.disabled=false;}
  });
})();
