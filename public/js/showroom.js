(async () => {
  'use strict';
  const { products: data, store } = await fetch('/api/catalog').then(r => { if (!r.ok) throw new Error('catalog'); return r.json(); });
  document.documentElement.classList.add('js-ready');
  const $ = (id) => document.getElementById(id);
  const stage = $('stage'), detail = $('detail'), home = $('home-content');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2, step = TAU / data.length;
  const currency = (n) => new Intl.NumberFormat('vi-VN').format(n) + '₫';
  const normalize = (n) => ((n + Math.PI) % TAU + TAU) % TAU - Math.PI;
  const nextFrame = () => new Promise(requestAnimationFrame);
  let angle = 0, front = -1, activeIndex = -1, userPaused = reducedMotion.matches;
  let hovered = false, focused = false, opening = false, closing = false;
  let manualUntil = performance.now() + 2400, lastFrame = 0, tween = null, drag = null;
  let ignoreClickUntil = 0, previousFocus = null;
  let queuedClose = null;
  const { createMotionPreference } = await import('./motion-preference.js?v=6');
  let preferenceStorage;
  try { preferenceStorage = localStorage; } catch {}
  const motionPreference = createMotionPreference(preferenceStorage, reducedMotion.matches);
  let motionEnabled = motionPreference.enabled;
  const sceneEffects = new Set();
  const buttons = [], dots = [];
  const textureLoads = new Map();
  const modelKind = (product) => product.motion?.model || (product.id.startsWith('pro2') ? 'pro2' : product.id.startsWith('ap4') ? 'ap4' : product.id);
  const textureKey = (product) => new URL(product.motion?.atlas || `assets/products/${modelKind(product)}/motion.webp`, document.baseURI).href;
  function createRig(product, target = document.createElement('div')) {
    if(product.motion?.type==='static'||product.realPhoto){
      target.className='earphone-rig rig-static';target.dataset.pose='docked';target.dataset.kind='static';target.setAttribute('role','img');target.setAttribute('aria-label',product.name);
      const img=document.createElement('img');img.src=product.realPhoto||product.media.product;img.alt='';img.draggable=false;target.replaceChildren(img);return target;
    }
    const kind = modelKind(product), atlas = textureKey(product);
    target.className = `earphone-rig rig-${kind}`;
    target.dataset.pose = 'docked'; target.dataset.kind = kind;
    target.setAttribute('role', 'img'); target.setAttribute('aria-label', `Tai nghe ${product.name} trong hộp sạc`);
    target.style.setProperty('--rig-atlas', `url("${atlas}")`);
    if (Number.isFinite(product.motion?.frontCut)) target.style.setProperty('--case-cut', `${product.motion.frontCut}%`);
    target.innerHTML = '<div class="rig-turntable" aria-hidden="true"><div class="rig-parts"><span class="rig-ground-shadow"></span><span class="rig-layer rig-case-back"><span class="rig-tile"></span></span><span class="rig-inner-shadow"></span><span class="rig-layer rig-bud rig-bud-left"><span class="rig-sway"><span class="rig-tile"></span></span></span><span class="rig-layer rig-bud rig-bud-right"><span class="rig-sway"><span class="rig-tile"></span></span></span><span class="rig-layer rig-case-front"><span class="rig-tile"></span></span></div></div>';
    if (!textureLoads.has(atlas)) {
      const preload = new Image(); preload.src = atlas;
      textureLoads.set(atlas, preload.decode().catch(() => {}));
    }
    return target;
  }
  const iconPaths = {
    sound: '<path d="M8 12v8m5-13v18m6-22v26m6-19v12m5-8v4"/>',
    bluetooth: '<path d="m12 7 12 16-7 5V3l7 6-12 16"/>',
    touch: '<path d="M12 16V7a2 2 0 0 1 4 0v8m0-2a2 2 0 0 1 4 0v2m0-1a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v5a8 8 0 0 1-8 8h-2a7 7 0 0 1-5.5-2.7L7 20a2 2 0 0 1 3-2.5l4 4"/>',
    battery: '<rect x="3" y="8" width="24" height="16" rx="4"/><path d="M30 13v6M8 13v6m5-6v6m5-6v6"/>',
    water: '<path d="M16 3S6 15 6 21a10 10 0 0 0 20 0C26 15 16 3 16 3Z"/><path d="M11 20a5 5 0 0 0 5 5"/>',
    shield: '<path d="m16 3 11 5v8c0 7-11 13-11 13S5 23 5 16V8l11-5Z"/><path d="m11 16 3 3 7-7"/>'
  };

  data.forEach((product, index) => {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'product'; button.dataset.index = index;
    button.setAttribute('aria-label', `Xem ${product.name}, ${currency(product.price)}, ${store.demoPricing ? 'giá minh họa' : 'tiền hàng'}`);
    const img = createRig(product); img.classList.add('product-art');
    const label = document.createElement('span'); label.className = 'product-label'; label.textContent = product.name;
    button.append(img, label); $('products').append(button); buttons.push(button);
    button.addEventListener('click', (event) => {
      if (performance.now() > ignoreClickUntil) openProduct(index);
    });
    const dot = document.createElement('button'); dot.type = 'button';
    dot.setAttribute('aria-label', `Đưa ra trước: ${product.name}`);
    dot.addEventListener('click', () => rotateTo(index, true));
    $('carousel-dots').append(dot); dots.push(dot);
  });

  function nearestIndex() { return ((Math.round(-angle / step) % data.length) + data.length) % data.length; }
  function setFront(index) {
    if (front === index) return;
    front = index;
    $('front-name').textContent = data[index].name;
    $('front-kicker').textContent = data[index].category;
    buttons.forEach((button, i) => {
      button.classList.toggle('is-front', i === index);
      button.setAttribute('aria-current', String(i === index));
      dots[i].setAttribute('aria-current', String(i === index));
    });
  }
  function render() {
    const width = stage.clientWidth, mobile = width <= 760;
    const radius = mobile ? width * .43 : Math.min(width * .31, 430);
    buttons.forEach((button, i) => {
      const a = i * step + angle, z = Math.cos(a), depth = (z + 1) / 2;
      const scale = .53 + depth * .47;
      const x = Math.sin(a) * radius;
      const y = (mobile ? 26 : 30) - (1 - z) * (mobile ? 39 : 48);
      button.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${scale.toFixed(4)}) rotateY(${(-Math.sin(a) * 16).toFixed(2)}deg)`;
      button.style.zIndex = String(Math.round(depth * 100));
      button.style.opacity = String(.48 + .52 * depth);
      button.style.filter = `blur(${((1 - depth) * 1.3).toFixed(2)}px)`;
    });
    setFront(nearestIndex());
  }
  function rotateTo(index, announce = false, duration = 650) {
    if (tween) tween.resolve();
    manualUntil = performance.now() + 7000;
    const target = angle + normalize(-index * step - angle);
    if (reducedMotion.matches) { angle = target; render(); return Promise.resolve(); }
    return new Promise((resolve) => {
      tween = { from: angle, to: target, start: performance.now(), duration, resolve: () => {
        if (announce) $('sr-announcement').textContent = `${data[index].name}. Bấm sản phẩm để xem chi tiết.`;
        resolve();
      } };
    });
  }
  function tick(time) {
    const dt = Math.min(time - (lastFrame || time), 50); lastFrame = time;
    if (tween) {
      const p = Math.min(1, (time - tween.start) / tween.duration);
      angle = tween.from + (tween.to - tween.from) * (1 - Math.pow(1 - p, 4));
      if (p >= 1) { const current = tween; tween = null; current.resolve(); }
      render();
    } else if (!document.hidden && detail.hidden && !userPaused && !hovered && !focused && !drag && !opening && time > manualUntil) {
      angle -= dt * .000105; render();
    }
    requestAnimationFrame(tick);
  }
  render(); requestAnimationFrame(tick);
  new ResizeObserver(render).observe(stage);

  stage.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || opening) return;
    if (tween) { tween.resolve(); tween = null; }
    drag = { x: event.clientX, y: event.clientY, startAngle: angle, moved: false, id: event.pointerId, index: event.target.closest('.product')?.dataset.index };
    stage.setPointerCapture(event.pointerId); manualUntil = performance.now() + 8000;
  });
  stage.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy)) drag.moved = true;
    if (!drag.moved) return;
    stage.classList.add('is-dragging');
    angle = drag.startAngle + dx / Math.max(150, stage.clientWidth * .24);
    render();
  });
  const endDrag = (event, cancelled = false) => {
    if (!drag || event.pointerId !== drag.id) return;
    const ended = drag; drag = null; stage.classList.remove('is-dragging');
    if (stage.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId);
    ignoreClickUntil = performance.now() + 400;
    if (ended.moved) rotateTo(nearestIndex(), true);
    else if (!cancelled && ended.index !== undefined) openProduct(Number(ended.index));
  };
  stage.addEventListener('pointerup', (event) => endDrag(event));
  stage.addEventListener('pointercancel', (event) => endDrag(event, true));
  stage.addEventListener('mouseenter', () => { hovered = true; });
  stage.addEventListener('mouseleave', () => { hovered = false; });
  stage.addEventListener('focusin', () => { focused = true; });
  stage.addEventListener('focusout', () => { focused = false; });
  stage.addEventListener('wheel', (event) => {
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY) || event.ctrlKey) return;
    event.preventDefault();
    if (tween) { tween.resolve(); tween = null; }
    angle -= event.deltaX * .002; manualUntil = performance.now() + 6500; render();
  }, { passive: false });
  $('previous').addEventListener('click', () => rotateTo((nearestIndex() - 1 + data.length) % data.length, true));
  $('next').addEventListener('click', () => rotateTo((nearestIndex() + 1) % data.length, true));
  stage.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    rotateTo((nearestIndex() + (event.key === 'ArrowRight' ? 1 : data.length - 1)) % data.length, true);
  });
  $('discover').addEventListener('click', () => openProduct(nearestIndex()));
  function syncPause() {
    $('pause').setAttribute('aria-pressed', String(userPaused));
    $('pause').setAttribute('aria-label', userPaused ? 'Tiếp tục vòng trưng bày' : 'Tạm dừng vòng trưng bày');
    $('pause').innerHTML = userPaused ? '<svg viewBox="0 0 20 20" aria-hidden="true" fill="none"><path d="m7 5 7 5-7 5V5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>' : '<svg viewBox="0 0 20 20" aria-hidden="true" fill="none"><path d="M7 5v10m6-10v10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  }
  $('pause').addEventListener('click', () => { userPaused = !userPaused; syncPause(); });
  reducedMotion.addEventListener('change', () => { userPaused = reducedMotion.matches; syncPause(); });
  syncPause();

  function setTitleWithBreaks(element, content) {
    element.replaceChildren();
    content.split('<br>').forEach((part, i) => { if (i) element.append(document.createElement('br')); element.append(document.createTextNode(part)); });
  }
  function populate(index) {
    const p = data[index];
    $('detail-category').textContent = p.kicker;
    $('detail-name').textContent = p.edition && p.name.endsWith(' '+p.edition) ? p.name.slice(0,-p.edition.length).trim() : p.name;
    if (p.edition && p.name.endsWith(' '+p.edition)) { const edition = document.createElement('span'); edition.textContent = p.edition; $('detail-name').append(edition); }
    $('detail-tagline').textContent = p.tagline;
    $('detail-price').textContent = currency(p.price);
    $('detail-description').textContent = p.description;
    $('availability-note').hidden=p.available!==false;
    $('availability-note').textContent=p.available===false?'Mẫu này đang tạm ngừng nhận đơn. Bạn có thể nhờ shop tư vấn mẫu khác.':'';
    $('detail-tags').replaceChildren(...p.tags.map((tag) => { const span = document.createElement('span'); span.textContent = tag; return span; }));
    createRig(p, $('detail-art'));
    $('detail-breadcrumb').textContent = `TAI NGHE / ${p.name.toLocaleUpperCase('vi')}`;
    $('detail-counter').textContent = `${String(index + 1).padStart(2, '0')} / ${String(data.length).padStart(2, '0')}`;
    $('specs-product-name').textContent = p.name;
    $('specs-table').replaceChildren(...p.specs.map(([label, value]) => {
      const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = label; dd.textContent = value; row.append(dt, dd); return row;
    }));
    $('next-product-name').textContent = data[(index + 1) % data.length].name;
    document.title = `${p.name} — HOÀNG TRƯỜNG AUDIO`;
    document.dispatchEvent(new CustomEvent('hta:product', { detail: { product: p } }));
  }

  const settleEase = 'cubic-bezier(.2,.75,.2,1)';
  function playScene(element, keyframes, options) {
    const animation = element.animate(keyframes, { fill: 'both', ...options });
    sceneEffects.add(animation);
    return animation.finished.catch(() => {});
  }
  function finishScene() {
    for (const animation of sceneEffects) {
      try { animation.finish(); } catch { animation.cancel(); }
    }
  }
  function clearScene() {
    for (const animation of sceneEffects) animation.cancel();
    sceneEffects.clear();
  }
  function sizeDetailRig() {
    const visual = detail.querySelector('.detail-visual');
    const side = Math.min(visual.clientWidth, visual.clientHeight);
    if (side > 0) Object.assign($('detail-art').style, { width: `${side}px`, height: `${side}px` });
  }
  function imageGeometry(rig) { return { ...rectValues(rig.getBoundingClientRect()), rotation: 0 }; }
  function setRigPose(rig, lifted, idle = true) {
    rig.dataset.pose = lifted ? 'lifted' : 'docked';
    rig.classList.toggle('is-idle', lifted && idle && motionEnabled);
    if(rig.dataset.kind==='static')return;
    rig.setAttribute('aria-label', lifted ? `Hai tai nghe ${data[activeIndex]?.name || ''} nhấc lên khỏi hộp sạc` : 'Hai tai nghe nằm trong hộp sạc');
  }
  function animateRig(rig, lifted, { delay = 0, duration = 1400 } = {}) {
    rig.classList.remove('is-idle');
    if(rig.dataset.kind==='static'){
      rig.dataset.pose=lifted?'lifted':'docked';return [playScene(rig.querySelector('img'),lifted?[{transform:'scale(.9) rotate(-3deg)'},{transform:'scale(1.06) rotate(3deg)'},{transform:'scale(1) rotate(0deg)'}]:[{transform:'scale(1)'},{transform:'scale(.96)'}],{duration:650,delay,easing:settleEase})];
    }
    const selectors = ['.rig-parts', '.rig-turntable', '.rig-bud-left', '.rig-bud-right', '.rig-inner-shadow', '.rig-ground-shadow'];
    const parts = selectors.map((selector) => rig.querySelector(selector));
    const origins = parts.map((element) => ({ transform: getComputedStyle(element).transform, opacity: getComputedStyle(element).opacity }));
    rig.dataset.pose = lifted ? 'lifted' : 'docked';
    return parts.map((element, i) => {
      const target = { transform: getComputedStyle(element).transform, opacity: getComputedStyle(element).opacity };
      const frames = lifted && (i === 2 || i === 3) ? [origins[i],
        { transform: `${target.transform} translateY(-2.5%) rotateZ(${i === 2 ? '-1.5' : '1.5'}deg)`, opacity: 1, offset: .78 }, target] : [origins[i], target];
      return playScene(element, frames, { duration, delay: delay + (i === 3 ? 120 : 0), easing: settleEase });
    });
  }
  function createFlight(image, origin) {
    const flight = image.cloneNode(true);
    flight.removeAttribute('id'); flight.classList.remove('product-art', 'is-idle'); flight.classList.add('product-flight');
    flight.setAttribute('aria-hidden', 'true');
    Object.assign(flight.style, { visibility: 'visible', width: `${origin.width}px`, height: `${origin.height}px`,
      transform: `translate3d(${origin.left}px,${origin.top}px,0) rotate(${origin.rotation || 0}deg)` });
    document.body.append(flight);
    return flight;
  }
  function flyProduct(flight, origin, destination, duration, returning = false) {
    const width = destination.width, height = destination.height;
    const ox = origin.left + origin.width / 2, oy = origin.top + origin.height / 2;
    const tx = destination.left + width / 2, ty = destination.top + height / 2;
    const startX = origin.width / width, startY = origin.height / height;
    const direction = tx >= ox ? 1 : -1;
    const arc = Math.min(returning ? 40 : 72, window.innerHeight * .085);
    const startRotation = origin.rotation || 0, endRotation = destination.rotation || 0;
    const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    const frames = Array.from({ length: 61 }, (_, i) => {
      const t = i / 60, travel = smooth(t);
      // Size leads the position: the product first lifts and grows, then settles to the side.
      const growth = smooth(Math.min(1, t * (returning ? 1 : 1.4)));
      const lift = Math.sin(Math.PI * t), bounce = (returning ? .018 : .055) * lift * lift;
      const x = ox + (tx - ox) * travel - width / 2;
      const y = oy + (ty - oy) * travel - arc * lift * lift - height / 2;
      const sx = startX + (1 - startX) * growth + bounce;
      const sy = startY + (1 - startY) * growth + bounce;
      const rotation = startRotation + (endRotation - startRotation) * travel
        + direction * (returning ? 5 : 11) * Math.sin(2 * Math.PI * t) * lift * lift;
      return { offset: t, transform: `translate3d(${x}px,${y}px,0) rotate(${rotation}deg) scale(${sx},${sy})`,
        opacity: (origin.opacity ?? 1) + (1 - (origin.opacity ?? 1)) * Math.min(1, t * 4) };
    });
    Object.assign(flight.style, { width: `${width}px`, height: `${height}px` });
    return playScene(flight, frames, { duration, easing: 'linear' });
  }
  function revealDetails() {
    const effects = [];
    [...detail.querySelector('.detail-info').children].forEach((element, i) => {
      effects.push(playScene(element, [
        { opacity: 0, transform: 'translate3d(-38px,16px,0)' },
        { opacity: 1, transform: 'translate3d(0,0,0)' }
      ], { duration: 650, delay: 680 + i * 60, easing: settleEase }));
    });
    effects.push(playScene(detail.querySelector('.detail-halo'), [
      { opacity: 0, transform: 'scale(.65) rotate(-22deg)' },
      { opacity: .9, transform: 'scale(1.045) rotate(-8deg)', offset: .75 },
      { opacity: 1, transform: 'scale(1) rotate(-10deg)' }
    ], { duration: 1100, easing: settleEase }));
    const accents = detail.querySelectorAll('.detail-toolbar,.visual-label,.visual-caption,.edge-teaser,.detail-scroll-cue');
    accents.forEach((element, i) => effects.push(playScene(element, [
      { opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }
    ], { duration: 440, delay: i === 0 ? 160 : 620, easing: settleEase })));
    return effects;
  }
  function resetArtwork() {
    const art = $('detail-art');
    art.style.visibility = ''; art.style.animation = ''; art.style.transform = ''; art.style.translate = '';
  }

  async function openProduct(index, { fromRoute = false } = {}) {
    if (opening || closing || index < 0 || index >= data.length) return;
    opening = true;
    const alreadyOpen = !detail.hidden, sourceImage = buttons[index].querySelector('.earphone-rig');
    let flight;
    try {
      // Freeze where the visitor clicked. There is no separate rotation before the zoom.
      if (tween) { tween.resolve(); tween = null; }
      if (!alreadyOpen) previousFocus = document.activeElement;
      manualUntil = performance.now() + 7000;
      await textureLoads.get(textureKey(data[index]));
      const origin = !alreadyOpen ? { ...rectValues(sourceImage.getBoundingClientRect()), rotation: 0,
        opacity: Number(getComputedStyle(buttons[index]).opacity) } : null;
      const motion = motionEnabled;
      if (origin && motion) flight = createFlight(sourceImage, origin);
      buttons.forEach((button, i) => button.classList.toggle('is-picked', i === index));
      activeIndex = index; populate(index);
      const art = $('detail-art');
      const productVisual = detail.querySelector('.detail-visual');
      productVisual.style.setProperty('--drift-x', '0px'); productVisual.style.setProperty('--drift-y', '0px');
      art.style.animation = 'none'; art.style.transform = 'none'; art.style.translate = 'none';
      art.style.visibility = motion ? 'hidden' : '';
      detail.classList.remove('is-exiting');
      detail.classList.toggle('is-entering', motion);
      detail.hidden = false; detail.classList.add('is-visible');
      sizeDetailRig();
      $('replay-animation').disabled = true;
      detail.style.scrollBehavior = 'auto'; detail.scrollTop = 0; detail.style.scrollBehavior = '';
      home.inert = true; home.setAttribute('aria-hidden', 'true');
      document.body.classList.add('detail-open');
      $('detail-scroll-cue').classList.remove('is-hidden'); $('next-product').classList.remove('is-visible');
      $('detail-edge-fade').classList.remove('is-hidden'); $('teaser-button').style.opacity = '';
      const effects = [];
      if (motion) {
        if (!alreadyOpen) effects.push(playScene(home, [
          { opacity: 1, transform: 'translate3d(0,0,0) scale(1)' },
          { opacity: 0, transform: 'translate3d(0,-18px,0) scale(.97)' }
        ], { duration: 620, easing: settleEase }));
        await nextFrame();
        sizeDetailRig();
        const destination = { ...imageGeometry(art), rotation: 0 };
        const start = origin || { width: destination.width * .67, height: destination.height * .67,
          left: window.innerWidth * .48 - destination.width * .335,
          top: destination.top + destination.height * .18, rotation: 4, opacity: 0 };
        if (!flight) flight = createFlight(art, start);
        effects.push(flyProduct(flight, start, destination, alreadyOpen ? 720 : 1080));
        effects.push(...animateRig(flight, true, { delay: alreadyOpen ? 100 : 280, duration: alreadyOpen ? 800 : 1300 }));
        effects.push(...revealDetails());
        if (queuedClose) finishScene();
        await Promise.all(effects);
      }
      detail.classList.remove('is-entering');
      setRigPose(art, true);
      resetArtwork();
      flight?.remove(); flight = null; clearScene();
      if (!fromRoute) {
        const hash = `/san-pham/${data[index].id}`;
        history[alreadyOpen ? 'replaceState' : 'pushState']({ product: data[index].id }, '', hash);
      }
      $('close-detail').focus({ preventScroll: true });
      $('sr-announcement').textContent = `Đang xem ${data[index].name}. ${currency(data[index].price)}, ${store.demoPricing ? 'giá minh họa' : 'tiền hàng'}. Cuộn xuống để xem thêm thông tin.`;
    } finally {
      flight?.remove(); clearScene(); detail.classList.remove('is-entering'); sizeDetailRig(); resetArtwork();
      opening = false; $('replay-animation').disabled = false;
      if (queuedClose) { const options = queuedClose; queuedClose = null; closeDetail(options); }
    }
  }
  function rectValues(rect) { return { left: rect.left, top: rect.top, width: rect.width, height: rect.height }; }

  async function closeDetail({ updateRoute = true, restoreFocus = true } = {}) {
    if (detail.hidden || closing) return;
    if (opening) { queuedClose = { updateRoute, restoreFocus }; finishScene(); return; }
    closing = true;
    let flight;
    try {
      const art = $('detail-art'), origin = imageGeometry(art);
      const destination = { ...rectValues(buttons[activeIndex].querySelector('.earphone-rig').getBoundingClientRect()), rotation: 0 };
      const motion = motionEnabled;
      const imageVisible = origin.top + origin.height > 100 && origin.top < window.innerHeight;
      if (motion && imageVisible) { flight = createFlight(art, origin); art.style.visibility = 'hidden'; }
      detail.classList.add('is-exiting');
      const effects = [];
      if (motion) {
        effects.push(playScene(home, [
          { opacity: 0, transform: 'translate3d(0,-12px,0) scale(.975)' },
          { opacity: 1, transform: 'translate3d(0,0,0) scale(1)' }
        ], { duration: 720, easing: settleEase }));
        effects.push(playScene(detail, [
          { backgroundColor: '#f8fafc' }, { backgroundColor: 'rgba(248,250,252,0)' }
        ], { duration: 580, easing: 'ease-in-out' }));
        const copy = detail.querySelectorAll('.detail-info,.detail-toolbar,.detail-halo,.visual-caption,.visual-label,.edge-teaser,.detail-scroll-cue,.detail-edge-fade,.next-product,.product-description,.product-faqs,.related-products,.specs-section,.detail-service,.detail-footer');
        copy.forEach((element) => effects.push(playScene(element, [
          { opacity: getComputedStyle(element).opacity, translate: '0 0' },
          { opacity: 0, translate: '-18px 8px' }
        ], { duration: 260, easing: 'ease-in' })));
        if (flight) { effects.push(...animateRig(flight, false, { duration: 680 })); effects.push(flyProduct(flight, origin, destination, 1000, true)); }
        await Promise.all(effects);
      }
      detail.hidden = true; detail.classList.remove('is-visible', 'is-exiting');
      document.body.classList.remove('detail-open');
      home.inert = false; home.removeAttribute('aria-hidden');
      buttons.forEach((button) => button.classList.remove('is-picked'));
      document.title = 'HOÀNG TRƯỜNG AUDIO — Chọn tai nghe của bạn';
      document.dispatchEvent(new CustomEvent('hta:home'));
      if (updateRoute) history.replaceState(null, '', '/#showroom');
      if (restoreFocus) (previousFocus && previousFocus !== document.body ? previousFocus : buttons[activeIndex]).focus({ preventScroll: true });
      manualUntil = performance.now() + 5000;
    } finally {
      flight?.remove(); clearScene(); resetArtwork(); setRigPose($('detail-art'), false, false); closing = false;
    }
  }
  // Mobile address bars change viewport height during a click/scroll. Do not
  // finish the product flight early unless the responsive width actually changes.
  let sceneViewportWidth = window.innerWidth;
  window.addEventListener('resize', () => {
    const widthChanged = Math.abs(window.innerWidth - sceneViewportWidth) > 2;
    sceneViewportWidth = window.innerWidth;
    if (widthChanged) { sizeDetailRig(); finishScene(); }
    else if (!opening && !closing) sizeDetailRig();
  });
  const visual = detail.querySelector('.detail-visual');
  visual.addEventListener('pointermove', (event) => {
    if (!motionEnabled || opening || closing || event.pointerType === 'touch') return;
    const rect = visual.getBoundingClientRect();
    visual.style.setProperty('--drift-x', `${((event.clientX - rect.left) / rect.width - .5) * 14}px`);
    visual.style.setProperty('--drift-y', `${((event.clientY - rect.top) / rect.height - .5) * 10}px`);
  });
  visual.addEventListener('pointerleave', () => {
    visual.style.setProperty('--drift-x', '0px'); visual.style.setProperty('--drift-y', '0px');
  });
  function syncMotion() {
    document.documentElement.dataset.productMotion = motionEnabled ? 'on' : 'off';
    $('motion-toggle').textContent = `Hiệu ứng: ${motionEnabled ? 'Bật' : 'Tắt'}`;
    $('motion-toggle').setAttribute('aria-pressed', String(motionEnabled));
    $('motion-toggle').title = !motionEnabled && reducedMotion.matches
      ? 'Máy đang giảm chuyển động. Bấm để bật hiệu ứng sản phẩm.'
      : 'Bật hoặc tắt hiệu ứng chuyển động sản phẩm';
  }
  $('motion-toggle').addEventListener('click', () => {
    motionEnabled = motionPreference.setEnabled(!motionEnabled); syncMotion();
    if (!motionEnabled) { finishScene(); $('detail-art').classList.remove('is-idle'); }
    else replayProductMotion();
  });
  syncMotion();
  reducedMotion.addEventListener('change', () => {
    motionEnabled = motionPreference.systemChanged(reducedMotion.matches); syncMotion();
    if (!motionEnabled) finishScene();
    if (!detail.hidden) setRigPose($('detail-art'), true);
  });
  async function replayProductMotion() {
    if (opening || closing || detail.hidden) return;
    // This explicit action opts into product motion even with system reduction.
    motionEnabled = motionPreference.setEnabled(true); syncMotion();
    opening = true; $('replay-animation').disabled = true;
    const art = $('detail-art');
    try {
      $('motion-toggle').focus({ preventScroll: true });
      await nextFrame();
      detail.style.scrollBehavior = 'auto'; detail.scrollTop = 0; detail.style.scrollBehavior = '';
      sizeDetailRig();
      await nextFrame();
      await Promise.all(animateRig(art, false, { duration: 560 })); clearScene();
      if (queuedClose) return;
      if (!motionEnabled) { setRigPose(art, true, false); return; }
      await Promise.all([...animateRig(art, true, { delay: 100, duration: 1500 }), ...revealDetails()]);
      clearScene(); setRigPose(art, true);
    } finally {
      clearScene(); sizeDetailRig(); opening = false; $('replay-animation').disabled = false;
      if (queuedClose) { const options = queuedClose; queuedClose = null; closeDetail(options); }
    }
  }
  $('replay-animation').addEventListener('click', replayProductMotion);
  $('close-detail').addEventListener('click', () => closeDetail());
  const scrollDetailTo = (id) => $(id).scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
  $('view-specs').addEventListener('click', () => scrollDetailTo('detail-specs'));
  $('teaser-button').addEventListener('click', () => scrollDetailTo('detail-story'));
  $('back-to-top').addEventListener('click', () => detail.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'auto' : 'smooth' }));
  $('next-product').addEventListener('click', () => openProduct((activeIndex + 1) % data.length));
  detail.addEventListener('scroll', () => {
    $('detail-scroll-cue').classList.toggle('is-hidden', detail.scrollTop > 55);
    $('detail-edge-fade').classList.toggle('is-hidden', detail.scrollTop > 55);
    $('next-product').classList.toggle('is-visible', detail.scrollTop > window.innerHeight * .55);
    $('teaser-button').style.opacity = String(Math.max(0, .85 - detail.scrollTop / 90));
  }, { passive: true });
  document.querySelectorAll('[data-home]').forEach((link) => link.addEventListener('click', async (event) => {
    event.preventDefault(); if (opening || closing) return;
    await closeDetail({ updateRoute: false, restoreFocus: false });
    const target = link.getAttribute('href'); history.replaceState(null, '', '/'+target);
    document.querySelector(target).scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  }));

  const contact = $('contact-dialog');
  function openContact(topic) {
    $('contact-context').textContent = !detail.hidden
      ? topic === 'popup'
        ? `Bạn đang dùng điện thoại nào? Shop kiểm tra popup kết nối, hiển thị mức pin và cách ghép đôi ${data[activeIndex].name} trên máy của bạn.`
        : topic === 'fit'
        ? `Shop giúp bạn chọn ${data[activeIndex].name} theo kiểu đeo, nhu cầu khử ồn và điện thoại đang dùng. Bạn có thể hỏi thêm pin, mic và ảnh thực tế trước khi đặt.`
        : topic === 'pin-mic'
        ? `Hỏi shop về popup, hiển thị pin trên điện thoại của bạn và video thử mic của ${data[activeIndex].name}.`
        : topic === 'real-media'
          ? `Nhắn shop để xem ảnh, video thực tế của ${data[activeIndex].name} trước khi chọn mua.`
          : `Shop tư vấn thêm về ${data[activeIndex].name} và giá bán hiện tại cho bạn nhé.`
      : 'Cùng chọn chiếc tai nghe phù hợp với bạn.';
    const subject = !detail.hidden ? `Tư vấn tai nghe ${data[activeIndex].name}` : 'Tư vấn tai nghe HOÀNG TRƯỜNG AUDIO';
    $('contact-email').href = `mailto:${store.email}?subject=${encodeURIComponent(subject)}`;
    if (!contact.open) contact.showModal();
  }
  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-contact]');
    if (trigger) openContact(trigger.dataset.contactTopic);
  });
  $('close-contact').addEventListener('click', () => contact.close());
  contact.addEventListener('click', (event) => { if (event.target !== contact) return; const r = contact.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) contact.close(); });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !document.querySelector('dialog[open]') && !detail.hidden) closeDetail();
  });
  async function route() {
    const id = location.pathname.startsWith('/san-pham/') ? location.pathname.split('/')[2] : location.hash.startsWith('#san-pham/') ? location.hash.slice(10) : null;
    const index = data.findIndex((p) => p.id === id);
    if (index >= 0 && (detail.hidden || activeIndex !== index)) await openProduct(index, { fromRoute: true });
    else if (index < 0 && !detail.hidden) await closeDetail({ updateRoute: false });
  }
  window.addEventListener('hashchange', route);
  window.addEventListener('popstate', route);
  document.addEventListener('click', event => { const link = event.target.closest('[data-product-link]'); if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.button) return; const index=data.findIndex(p=>p.id===link.dataset.productLink); if(index>=0){event.preventDefault();openProduct(index);} });
  window.HTA = { products: data, store, icons: iconPaths, createRig, openProduct, getActive: () => data[activeIndex < 0 ? nearestIndex() : activeIndex] };
  document.dispatchEvent(new CustomEvent('hta:ready', { detail: window.HTA }));
  route();
})().catch(() => {
  document.getElementById('front-name').textContent = 'Chưa tải được bộ sưu tập';
  document.getElementById('front-kicker').textContent = 'Vui lòng tải lại trang hoặc liên hệ shop';
});
