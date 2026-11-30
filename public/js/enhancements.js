(() => {
  const ready = hta => {
    const canonical=document.querySelector('[rel="canonical"]'),origin=new URL(canonical.href).origin;
    const set=(selector,value)=>document.querySelector(selector)?.setAttribute('content',value);
    const schema=document.querySelector('script[type="application/ld+json"]');
    document.querySelectorAll('[data-zalo]').forEach(a => { a.href='https://zalo.me/'+hta.store.phone; });
    document.querySelectorAll('[data-jump]').forEach(b=>b.addEventListener('click',()=>document.getElementById(b.dataset.jump)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'})));
    const compareScroll = document.getElementById('compare-scroll');
    const comparePrev = document.getElementById('compare-prev'), compareNext = document.getElementById('compare-next');
    if (compareScroll && comparePrev && compareNext) {
      const updateCompare = () => {
        const max = Math.max(0, compareScroll.scrollWidth - compareScroll.clientWidth);
        comparePrev.disabled = compareScroll.scrollLeft <= 2;
        compareNext.disabled = compareScroll.scrollLeft >= max - 2;
        document.querySelector('.compare-navigation').hidden = max <= 2;
        document.getElementById('compare-progress').textContent = compareNext.disabled ? 'Đã xem đến cuối bảng' : 'Còn mẫu bên phải';
      };
      const moveCompare = direction => compareScroll.scrollBy({left: direction * (compareScroll.querySelector('thead th:nth-child(2)')?.getBoundingClientRect().width || 180), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
      comparePrev.addEventListener('click', () => moveCompare(-1));
      compareNext.addEventListener('click', () => moveCompare(1));
      compareScroll.addEventListener('scroll', updateCompare, {passive: true});
      window.addEventListener('resize', updateCompare);
      document.addEventListener('hta:home', () => requestAnimationFrame(updateCompare));
      if (typeof ResizeObserver !== 'undefined') new ResizeObserver(updateCompare).observe(compareScroll);
      updateCompare();
    }
    const detail = document.getElementById('detail');
    const tabs = [...document.querySelectorAll('[data-jump]')];
    function updateProductTabs() {
      let active = tabs[0]?.dataset.jump;
      const top = detail.getBoundingClientRect().top + 84;
      for (const tab of tabs) {
        const section = document.getElementById(tab.dataset.jump);
        if (section && section.getBoundingClientRect().top <= top) active = tab.dataset.jump;
      }
      for (const tab of tabs) {
        if (tab.dataset.jump === active) tab.setAttribute('aria-current', 'location');
        else tab.removeAttribute('aria-current');
      }
    }
    let tabUpdateScheduled = false;
    detail.addEventListener('scroll', () => {
      if (tabUpdateScheduled) return;
      tabUpdateScheduled = true;
      requestAnimationFrame(() => { tabUpdateScheduled = false; updateProductTabs(); });
    }, { passive: true });
    document.addEventListener('hta:product', () => requestAnimationFrame(updateProductTabs));
    updateProductTabs();
    if(!hta.store.demoPricing) document.querySelectorAll('.demo-note,.detail-footer>span:nth-child(2)').forEach(e=>e.textContent='Hình ảnh minh họa thiết kế · Liên hệ shop để xem hàng thực tế');
    document.addEventListener('hta:product',({detail:{product:p}})=>{
      const url=origin+'/san-pham/'+p.id,title=p.name+' · HOÀNG TRƯỜNG AUDIO',image=new URL(p.media.product,origin).href;
      canonical.href=url;
      for(const selector of ['meta[name="description"]','meta[property="og:description"]','meta[name="twitter:description"]'])set(selector,p.description);
      for(const selector of ['meta[property="og:title"]','meta[name="twitter:title"]'])set(selector,title);
      set('meta[property="og:url"]',url);set('meta[property="og:type"]','product');
      for(const selector of ['meta[property="og:image"]','meta[name="twitter:image"]'])set(selector,image);
      if(schema)schema.textContent=JSON.stringify({'@context':'https://schema.org','@type':'Product',name:p.name,description:p.description,image:[image],sku:p.id,brand:{'@type':'Brand',name:hta.store.name},...(hta.store.demoPricing?{}:{offers:{'@type':'Offer',url,priceCurrency:'VND',price:p.price,availability:p.available===false?'https://schema.org/OutOfStock':'https://schema.org/InStock'}})});
    });
    document.addEventListener('hta:home',()=>{canonical.href=origin+'/';set('meta[property="og:url"]',origin+'/');set('meta[property="og:type"]','website');set('meta[property="og:title"]',document.title);if(schema)schema.textContent=JSON.stringify({'@context':'https://schema.org','@type':'Store',name:hta.store.name,url:origin+'/',telephone:hta.store.phone});});
  };
  if(window.HTA)ready(window.HTA);else document.addEventListener('hta:ready',e=>ready(e.detail),{once:true});
})();
