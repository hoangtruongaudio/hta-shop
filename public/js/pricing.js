(() => {
  const money = n => new Intl.NumberFormat('vi-VN').format(n)+'đ';
  const node=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;};
  function price(p,compact=false){
    const box=node('span',compact?'price-stack price-compact':'price-stack','');
    const sale=Number.isInteger(p.originalPrice)&&p.originalPrice>p.price;
    box.append(node('strong','price-current',money(p.price)));
    if(sale){
      const old=node('del','price-original',money(p.originalPrice));old.setAttribute('aria-label','Giá gốc '+money(p.originalPrice));box.append(old);
      // Floor prevents advertising a larger discount than the actual price difference.
      const percent=Math.floor((p.originalPrice-p.price)*100/p.originalPrice);
      if(percent>0)box.append(node('span','sale-badge','SALE OFF '+percent+'%'));
    }
    return box;
  }
  function init(hta){
    function render(p){
      const target=document.getElementById('detail-price');target.replaceChildren(price(p));
      document.getElementById('buybar-price').replaceChildren(price(p,true));
    }
    const notice=hta.store.freeShipping===true?'Miễn phí vận chuyển':'Phí vận chuyển được shop xác nhận trước khi gửi.';
    document.querySelectorAll('[data-shipping-notice]').forEach(e=>{e.textContent=notice;e.classList.toggle('is-free-shipping',hta.store.freeShipping===true);});
    render(hta.getActive());document.addEventListener('hta:product',e=>render(e.detail.product));
  }
  if(window.HTA)init(window.HTA);else document.addEventListener('hta:ready',e=>init(e.detail),{once:true});
})();
