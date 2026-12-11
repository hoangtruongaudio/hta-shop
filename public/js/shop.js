(() => {
  function init(hta) {
    const $ = (id) => document.getElementById(id), products = new Map(hta.products.map((p) => [p.id, p]));
    const cartDialog = $('cart-dialog'), form = $('checkout-form'), detail = $('detail');
    const money = (value) => `${new Intl.NumberFormat('vi-VN').format(value)}đ`;
    const node = (tag, className, text) => { const e = document.createElement(tag); if (className) e.className = className; if (text !== undefined) e.textContent = text; return e; };
    let cart = [], active = hta.getActive(), submitting = false, requestId = null, toastTimer, testMode = false;
    try { cart = JSON.parse(localStorage.getItem('hta-cart-v4') || '[]'); } catch {}
    cart = Array.isArray(cart) ? cart.filter((item) => products.has(item?.id) && Number.isInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 10) : [];
    cart = [...new Map(cart.map((item) => [item.id, { id: item.id, quantity: item.quantity }])).values()];
    function save() { try { localStorage.setItem('hta-cart-v4', JSON.stringify(cart)); } catch {} requestId = null; }
    function totals() { return cart.reduce((total, item) => total + products.get(item.id).price * item.quantity, 0); }
    function hideError() { $('checkout-error').hidden = true; form.elements.phone.removeAttribute('aria-invalid'); }
    function productChanged(product) {
      active = product; document.querySelectorAll('[data-buy-now],[data-add-to-cart]').forEach(b=>{b.disabled=product.available===false;}); $('buybar-name').textContent = product.name; $('buybar-price').textContent = money(product.price);
    }
    function renderCart() {
      const count = cart.reduce((total, item) => total + item.quantity, 0);
      $('cart-count').textContent = String(count); $('cart-toggle').setAttribute('aria-label', `Mở giỏ hàng, ${count} sản phẩm`);
      $('cart-empty').hidden = count > 0; $('cart-bottom').hidden = count === 0;
      $('cart-mode-note').hidden = !hta.store.demoPricing && !testMode;
      $('cart-mode-note').textContent = [testMode ? 'Chế độ đặt thử · Không gửi thông báo thật.' : 'Bản mẫu đặt hàng.', hta.store.demoPricing ? 'Giá sản phẩm đang là giá minh họa.' : ''].filter(Boolean).join(' ');
      $('cart-items').replaceChildren(...cart.map((item) => {
        const product = products.get(item.id), row = node('article', 'cart-item');
        const art = node('img', 'cart-item-image'); art.src = product.media.product; art.alt = product.name; art.width = art.height = 90;
        const copy = node('div', 'cart-item-copy'); copy.append(node('h3', '', product.name), node('p', '', 'Màu trắng'), node('strong', '', money(product.price)));
        const controls = node('div', 'cart-item-controls'), qty = node('div', 'quantity-control');
        for (const [label, delta, text] of [['Giảm', -1, '−'], ['Tăng', 1, '+']]) {
          const button = node('button', '', text); button.type = 'button'; button.setAttribute('aria-label', `${label} số lượng ${product.name}`);
          button.disabled = delta > 0 && item.quantity === 10;
          button.addEventListener('click', () => {
            if (submitting) return;
            item.quantity += delta; if (item.quantity <= 0) cart = cart.filter((entry) => entry.id !== item.id);
            save(); renderCart();
          });
          if (delta < 0) qty.append(button, node('span', '', String(item.quantity))); else qty.append(button);
        }
        const remove = node('button', 'remove-item', 'Xóa'); remove.type = 'button'; remove.setAttribute('aria-label', `Xóa ${product.name} khỏi giỏ`);
        remove.addEventListener('click', () => { if (submitting) return; cart = cart.filter((entry) => entry.id !== item.id); save(); renderCart(); });
        controls.append(qty, remove); row.append(art, copy, controls); return row;
      }));
      $('cart-total').textContent = money(totals());
      const summary = node('div');
      cart.forEach((item) => { const p = products.get(item.id), line = node('div', 'checkout-summary-row'); line.append(node('span', '', `${p.name} × ${item.quantity}`), node('strong', '', money(p.price * item.quantity))); summary.append(line); });
      const shipping=node('div','checkout-shipping');shipping.append(node('span','','Vận chuyển'),node('strong','',hta.store.freeShipping===true?'Miễn phí':'Shop xác nhận'));summary.append(shipping);
      const total = node('div', 'checkout-summary-total'); total.append(node('span', '', hta.store.freeShipping===true?'Tổng thanh toán':'Tiền hàng'), node('strong', '', money(totals()))); summary.append(total);
      $('checkout-summary').replaceChildren(summary);
    }
    function openCart(checkout = false) {
      renderCart(); hideError(); $('order-success').hidden = true;
      $('cart-review').hidden = checkout && cart.length > 0; $('checkout-section').hidden = !checkout || !cart.length;
      $('cart-title').textContent = checkout && cart.length ? 'Thông tin đặt hàng' : 'Giỏ hàng của bạn';
      if (!cartDialog.open) cartDialog.showModal();
    }
    function closeCart() { if (!submitting) cartDialog.close(); }
    function add(product, buyNow = false) {
      const entry = cart.find((item) => item.id === product.id);
      if (entry) { if (!buyNow) entry.quantity = Math.min(10, entry.quantity + 1); } else cart.push({ id: product.id, quantity: 1 });
      save(); renderCart();
      if (buyNow) openCart(true);
      else { $('shop-toast-text').textContent = `Đã thêm ${product.name} vào giỏ.`; $('shop-toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('shop-toast').hidden = true; }, 3800); }
    }
    document.addEventListener('click', (event) => {
      if (active.available!==false && event.target.closest('[data-add-to-cart]')) add(active);
      if (active.available!==false && event.target.closest('[data-buy-now]')) add(active, true);
      if (event.target.closest('[data-open-cart]')) { $('shop-toast').hidden = true; openCart(); }
    });
    hta.addChatProduct = async (id, knownPrice, checkout) => {
      if (submitting) throw new Error('Đơn hàng đang được xử lý.');
      const response = await fetch('/api/catalog', {signal:AbortSignal.timeout(6000)});
      if (!response.ok) throw new Error('Chưa tải được giá hiện tại.');
      const catalog = await response.json();
      const latest = catalog.products.find(product => product.id === id);
      if (!latest || latest.available === false) throw new Error('Mẫu này đã tạm ngừng nhận đơn.');
      if (latest.price !== knownPrice) throw new Error('Giá vừa thay đổi. Hãy mở trang sản phẩm để xem và xác nhận giá mới.');
      if (!products.has(id)) products.set(id,latest); else Object.assign(products.get(id),latest);
      Object.assign(hta.store,catalog.store);
      add(products.get(id),checkout);
    };
    $('cart-toggle').addEventListener('click', () => openCart());
    $('cart-close').addEventListener('click', closeCart);
    $('cart-continue').addEventListener('click', closeCart);
    $('success-continue').addEventListener('click', closeCart);
    $('cart-checkout').addEventListener('click', () => openCart(true));
    $('checkout-back').addEventListener('click', () => openCart(false));
    cartDialog.addEventListener('cancel', (event) => { if (submitting) event.preventDefault(); });
    cartDialog.addEventListener('click', (event) => { if (event.target !== cartDialog || submitting) return; const r = cartDialog.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) closeCart(); });
    form.addEventListener('input', () => { if (!submitting) requestId = null; hideError(); });
    form.addEventListener('submit', async (event) => {
      event.preventDefault(); if (submitting || !cart.length || !form.reportValidity()) return;
      const input = new FormData(form), customer = Object.fromEntries(['name', 'phone', 'address', 'note'].map((key) => [key, String(input.get(key) || '').trim()]));
      const phone = customer.phone.replace(/[\s().-]/g, '');
      if (!/^(?:0\d{9,10}|\+84\d{9,10}|84\d{9})$/.test(phone)) {
        $('checkout-error').textContent = 'Vui lòng kiểm tra lại số điện thoại để shop liên hệ được với bạn.'; $('checkout-error').hidden = false; form.elements.phone.setAttribute('aria-invalid','true'); form.elements.phone.setAttribute('aria-describedby','checkout-error'); form.elements.phone.focus(); return;
      }
      requestId ||= crypto.randomUUID(); submitting = true; hideError();
      form.querySelectorAll('input, textarea').forEach((field) => { field.readOnly = true; });
      $('checkout-submit').disabled = true; $('cart-close').disabled = true; $('checkout-back').disabled = true;
      $('checkout-submit').textContent = 'Đang gửi yêu cầu…';
      try {
        const response = await fetch('/api/orders', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
          requestId, expectedTotal: totals(), items: cart.map(({ id, quantity }) => ({ id, quantity })), customer, website: String(input.get('website') || '')
        }), signal: AbortSignal.timeout(15000) });
        const result = await response.json().catch(() => ({}));
        if(result.catalogChanged) { const updated=await fetch('/api/catalog').then(r=>r.json()); updated.products.forEach(p=>{ if(products.has(p.id)) Object.assign(products.get(p.id),p); }); Object.assign(hta.store,updated.store); renderCart(); productChanged(products.get(active.id)); }
        if (!response.ok || !result.ok) { if (response.status === 409) requestId = null; throw new Error(result.message || 'Chưa gửi được yêu cầu. Bạn vui lòng thử lại hoặc gọi shop.'); }
        $('success-order-id').textContent = result.order.id;
        $('success-order-message').textContent = result.message;
        $('order-success').querySelector('h3').textContent = result.order.testMode ? 'Đã ghi nhận đơn đặt thử.' : 'Đã ghi nhận yêu cầu đặt hàng.';
        const summary = node('div');
        result.order.items.forEach((item) => { const line = node('div', 'checkout-summary-row'); line.append(node('span', '', `${item.name} × ${item.quantity}`), node('strong', '', money(item.subtotal))); summary.append(line); });
        const total = node('div', 'checkout-summary-total'); total.append(node('span', '', 'Tiền hàng'), node('strong', '', money(result.order.total))); summary.append(total);
        $('success-order-summary').replaceChildren(summary);
        $('cart-review').hidden = true; $('checkout-section').hidden = true; $('order-success').hidden = false;
        $('cart-title').textContent = 'Cảm ơn bạn';
        cart = []; save(); renderCart(); form.reset();
      } catch (error) {
        $('checkout-error').textContent = ['TimeoutError','AbortError'].includes(error.name) ? 'Kết nối đang chậm. Hãy gửi lại để kiểm tra cùng yêu cầu; mã yêu cầu được giữ để tránh trùng đơn.' : error.message === 'Failed to fetch' ? 'Chưa kết nối được với shop. Bạn hãy thử lại hoặc gọi số hỗ trợ bên dưới.' : error.message;
        $('checkout-error').hidden = false;
      } finally {
        form.querySelectorAll('input, textarea').forEach((field) => { field.readOnly = false; });
        submitting = false; $('checkout-submit').disabled = false; $('cart-close').disabled = false; $('checkout-back').disabled = false;
        $('checkout-submit').textContent = 'Gửi yêu cầu đặt hàng';
      }
    });
    document.addEventListener('hta:product', (event) => productChanged(event.detail.product));
    detail.addEventListener('scroll', () => $('product-buybar').classList.toggle('is-visible', detail.scrollTop > Math.min(600, innerHeight * .75)), { passive: true });
    document.querySelectorAll('[data-demo-label]').forEach((label) => { label.hidden = !hta.store.demoPricing; });
    document.querySelectorAll('a[href="tel:0985500095"]').forEach((link) => { link.href = `tel:${hta.store.phone}`; if (link.textContent.includes('0985')) link.textContent = hta.store.phoneDisplay; });
    document.querySelectorAll('a[href="mailto:hoangtruongaudio@gmail.com"]').forEach((link) => { link.href = `mailto:${hta.store.email}`; link.textContent = hta.store.email; });
    document.querySelectorAll('.contact-address,[data-shop-address]').forEach((entry) => { entry.textContent = hta.store.address; });
    fetch('/api/store-status').then((r) => r.json()).then((status) => { testMode = status.testMode === true; renderCart(); }).catch(() => {});
    productChanged(active); renderCart();
  }
  if (window.HTA) init(window.HTA); else document.addEventListener('hta:ready', (event) => init(event.detail), { once: true });
})();
