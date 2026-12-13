(() => {
  function init(hta) {
    const root = document.getElementById('detail-story'), faqRoot = document.getElementById('product-faqs');
    const gallery = document.getElementById('gallery-dialog');
    const node = (tag, className, text) => { const e = document.createElement(tag); if (className) e.className = className; if (text !== undefined) e.textContent = text; return e; };
    const image = (src, alt, className = '') => { const e = node('img', className); e.src = src; e.alt = alt; e.loading = 'lazy'; e.decoding = 'async'; e.width = src.includes('product.webp') ? 1254 : 1536; e.height = src.includes('product.webp') ? 1254 : 1024; if(src.includes('lifestyle-1536.webp')) { e.srcset = [640,1024,1536].map(w=>`${src.replace('1536',w)} ${w}w`).join(','); e.sizes='(max-width:760px) 100vw, 80vw'; } return e; };
    const title = (lines, className = '') => { const e = node('h2', className); lines.forEach((line, i) => { if (i) e.append(document.createElement('br')); e.append(document.createTextNode(line)); }); return e; };
    const small = (text) => node('p', 'eyebrow', text);
    const featuredProducts = new Set(['ap3','ap2','ap4-anc','pro2','pro2-anc']);
    let featureObserver;
    function showPhoto(src, alt, caption = alt) {
      const current = document.getElementById('gallery-image');
      current.src = src;
      current.alt = alt;
      document.getElementById('gallery-caption').textContent = caption;
      gallery.showModal();
    }

    function setQuickLinks(prepare = async () => {}) {
      const quickLinks = document.getElementById('detail-tags');
      quickLinks.replaceChildren(...[['Popup & xem pin','product-popup'],['Mic & thời lượng pin','product-mic']].map(([label,id]) => {
        const button = node('button','',label);
        button.type = 'button';
        button.dataset.featureTarget=id;
        button.addEventListener('click', async () => {
          await prepare();
          document.getElementById(id)?.scrollIntoView({
            behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block:'start'
          });
        });
        return button;
      }));
    }

    function featureDescription(product, append = false) {
      const section = node('section','pd-ap3-detail');
      section.setAttribute('aria-label',`Tính năng ${product.name}`);
      section.id='product-essentials';
      if (append) root.append(section);
      else root.replaceChildren(section);
      let loading;
      const load = () => {
        featureObserver?.disconnect();
        return loading ??= Promise.all([
          import('./ap3-detail.js?v=5'),
          fetch('/api/product-content?id='+encodeURIComponent(product.id),{signal:AbortSignal.timeout(3000)})
            .then(response=>response.ok ? response.json() : null).catch(()=>null)
        ]).then(([{renderProductFeatures,resolveProductFeatures}, saved]) => {
          if (!section.isConnected || (append && !saved?.content?.stories.length && !saved?.content?.intro)) return;
          const profile=resolveProductFeatures(product,saved?.content);
          renderProductFeatures(section,product,showPhoto,viewportVideo,profile);
          if (!append) {
            for (const button of document.querySelectorAll('#detail-tags [data-feature-target]')) {
              button.hidden=!profile.stories.some(story=>story.id===button.dataset.featureTarget);
            }
          }
        }).catch(() => {
          if (section.isConnected && !append) render(product,true);
        });
      };
      if (!append) setQuickLinks(load);
      if (!('IntersectionObserver' in window)) {
        load();
        return;
      }
      featureObserver = new IntersectionObserver(entries => {
        if (section.isConnected && entries.some(entry => entry.isIntersecting)) load();
      }, { root:document.getElementById('detail'),rootMargin:'0px 0px 60px' });
      featureObserver.observe(section);
    }

    function renderFaq(d) {
      const faqHeading = node('div', 'pd-faq-heading');
      faqHeading.append(small('TRƯỚC KHI BẠN CHỌN'), title(['Hỏi đáp thường gặp.']));
      const faqList = node('div', 'pd-faq-list');
      for (const faq of d.faqs) {
        const entry = node('details');
        entry.append(node('summary', '', faq.question), node('p', '', faq.answer));
        faqList.append(entry);
      }
      faqRoot.replaceChildren(faqHeading, faqList);
    }

    let videoCleanups=[];
    function stopVideos(){videoCleanups.forEach(clean=>clean());videoCleanups=[];root.querySelectorAll('audio,video').forEach(media=>media.pause());}
    function viewportVideo(video){
      video.muted=true;video.defaultMuted=true;video.setAttribute('muted','');video.setAttribute('playsinline','');
      if(!('IntersectionObserver' in window))return;
      let inView=false,userPaused=false,suppressPause=false,disposed=false;
      const canPlay=()=>inView&&!document.hidden&&!document.getElementById('detail').hidden&&video.isConnected&&!userPaused&&!video.ended;
      const pause=()=>{if(!video.paused){suppressPause=true;video.pause();}};
      const update=()=>{if(canPlay()){const pending=video.play();pending?.then(()=>{if(disposed||!canPlay())pause();}).catch(()=>{});}else pause();};
      const onPause=()=>{if(suppressPause){suppressPause=false;return;}if(inView&&!document.hidden)userPaused=true;};
      const onPlay=()=>{userPaused=false;if(!inView||document.hidden)pause();};
      const onEnd=()=>{userPaused=true;};
      const observer=new IntersectionObserver(entries=>{for(const entry of entries){const next=entry.isIntersecting&&entry.intersectionRatio>=.55;if(next!==inView){inView=next;update();}}},{threshold:[0,.55],rootMargin:'-100px 0px -80px 0px'});
      video.addEventListener('pause',onPause);video.addEventListener('play',onPlay);video.addEventListener('ended',onEnd);document.addEventListener('visibilitychange',update);observer.observe(video);
      videoCleanups.push(()=>{disposed=true;observer.disconnect();document.removeEventListener('visibilitychange',update);video.removeEventListener('pause',onPause);video.removeEventListener('play',onPlay);video.removeEventListener('ended',onEnd);pause();});
    }
    function render(product, useLegacyDescription = false) {
      featureObserver?.disconnect();
      stopVideos();
      const d = product.details, fragment = document.createDocumentFragment();
      if (!product.custom && featuredProducts.has(product.id) && !useLegacyDescription) {
        featureDescription(product);
        renderFaq(d);
        return;
      }
      if(product.custom){
        const block=node('section','pd-real-media');block.append(small('CHI TIẾT SẢN PHẨM'),title([product.name]),image(product.realPhoto||product.media.product,product.name),node('p','custom-description',product.description));
        const frame=node('section','pd-real-media');frame.append(title(['Video sản phẩm.']));
        if(product.videoUrl){const v=node('video','pd-product-video');v.src=product.videoUrl;v.controls=true;v.preload='none';v.setAttribute('playsinline','');viewportVideo(v);frame.append(v);}else{frame.append(node('div','pd-video-placeholder','Video sản phẩm · Chưa có video'));}
        root.replaceChildren(block,frame);faqRoot.replaceChildren();featureDescription(product,true);return;
      }
      const guide = product.purchaseGuide;
      if (guide) {
        const decision = node('section', 'purchase-guide');
        decision.append(small('CHỌN ĐÚNG NHU CẦU'), title(['Mẫu này dành cho bạn?']), node('p', 'purchase-fit', guide.fit));
        const reasons = node('ul', 'purchase-reasons');
        guide.reasons.forEach(reason => { const li = node('li'); li.append(node('h3', '', reason.title), node('p', '', reason.text)); reasons.append(li); });
        decision.append(reasons, node('p', 'purchase-consider', guide.consider));
        const question = node('button', 'outline-button', 'Nhờ shop chọn mẫu phù hợp'); question.type = 'button'; question.setAttribute('data-contact', ''); question.dataset.contactTopic = 'fit';
        decision.append(question); fragment.append(decision);
      }
      const confidence = node('section', 'purchase-confidence'); confidence.setAttribute('aria-label', 'Hỗ trợ sau khi mua');
      [['12 tháng', 'Bảo hành theo điều kiện'], ['6 tháng', '1 đổi 1 với lỗi sản xuất'], ['1:1', 'Hỗ trợ kết nối và sử dụng']].forEach(([value, label]) => { const item = node('div'); item.append(node('strong', '', value), node('span', '', label)); confidence.append(item); });
      fragment.append(confidence);
      const hero = node('section', 'pd-product-overview');
      const overviewArt=node('figure','pd-overview-art');
      overviewArt.append(image(product.realPhoto || product.media.product, `Thiết kế ${product.name}`, 'pd-overview-product'),node('figcaption','',product.realPhoto?'Ảnh do shop cung cấp':'Hình minh họa thiết kế · không phải ảnh chụp hàng thực tế'));
      const overviewCopy=node('div','pd-overview-copy');overviewCopy.append(small('NHÌN ĐÚNG MẪU BẠN CHỌN'),title([product.name]),node('p','pd-body',product.tagline));
      const overviewFacts=node('dl','pd-overview-facts');
      product.specs.filter(([key])=>['Kiểu tai nghe','Khử ồn / Xuyên âm','Kết nối'].includes(key)).forEach(([key,value])=>{const row=node('div');row.append(node('dt','',key),node('dd','',value));overviewFacts.append(row);});
      overviewCopy.append(overviewFacts);hero.append(overviewArt,overviewCopy);fragment.append(hero);

      const stats = node('section', 'pd-highlights'); stats.setAttribute('aria-label', `Điểm nổi bật của ${product.name}`);
      for (const stat of d.highlights) { const item = node('div'); item.append(node('strong', '', stat.value), node('span', '', stat.label)); stats.append(item); }
      fragment.append(stats);

      const everyday = node('section', 'pd-everyday'); everyday.id = 'product-essentials';
      const everydayHeading = node('div', 'pd-section-heading');
      everydayHeading.append(small('HAI TIỆN ÍCH BẠN QUAN TÂM'), title(['Kết nối dễ nhìn.', 'Trò chuyện tiện hơn.']));
      everyday.append(everydayHeading);
      const cards = node('div', 'pd-everyday-cards');
      const popupCard = node('article', 'pd-everyday-card'); popupCard.id = 'product-popup';
      const popupFigure = node('figure', 'pd-use-figure');
      const popupPhone = node('div', 'pd-popup-demo'); popupPhone.setAttribute('aria-hidden', 'true');
      popupPhone.append(node('span', 'pd-demo-camera'), node('span', 'pd-demo-device', 'Điện thoại tương thích'));
      const popupPanel = node('div', 'pd-popup-panel');
      popupPanel.append(node('strong', '', product.name), image(product.media.product, '', 'pd-demo-product'));
      const levels = node('div', 'pd-demo-batteries');
      [['Tai trái', '72%'], ['Tai phải', '68%'], ['Hộp', '85%']].forEach(([label, value]) => { const item = node('div'); item.append(node('span', 'pd-demo-battery'), node('strong', '', value), node('span', '', label)); levels.append(item); });
      popupPanel.append(levels, node('span', 'pd-demo-connect', 'Kết nối')); popupPhone.append(popupPanel);
      if(product.popupPhoto) popupFigure.append(image(product.popupPhoto,`Ảnh popup ${product.name} do shop cung cấp`,'pd-popup-photo'),node('figcaption','','Ảnh popup do shop cung cấp · giao diện tùy thiết bị'));
      else popupFigure.append(popupPhone, node('figcaption', '', 'Giao diện minh họa · mức pin ví dụ'));
      const popupHelp = node('button', 'pd-real-media-link', 'Kiểm tra điện thoại của tôi'); popupHelp.type = 'button'; popupHelp.setAttribute('data-contact', ''); popupHelp.dataset.contactTopic = 'popup';
      popupCard.append(popupFigure, node('h3', '', 'Popup tự hiện. Xem pin dễ hơn.'), node('p', '', 'Mở hộp gần điện thoại tương thích để xem popup và mức pin. Ghép đôi Bluetooth lần đầu; các lần sau kết nối lại với thiết bị đã ghép đôi.'), node('p', 'pd-use-note', 'Popup và hiển thị pin tùy điện thoại, hệ điều hành và phiên bản tai nghe. Hỏi shop tên máy để xác nhận.'), popupHelp);
      const micCard = node('article', 'pd-everyday-card'); micCard.id = 'product-mic';
      const micFigure = node('figure', 'pd-use-figure');
      const call = node('div', 'pd-call-demo'); call.setAttribute('aria-hidden', 'true');
      const microphone = node('span', 'pd-demo-microphone'); microphone.innerHTML = '<svg viewBox="0 0 40 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><rect x="13" y="3" width="14" height="25" rx="7"/><path d="M7 21v3a13 13 0 0 0 26 0v-3M20 37v8M12 45h16"/></svg>';
      const waveform = node('div', 'pd-demo-wave'); [18,30,45,26,38,52,32,20,40].forEach(height => { const bar = node('i'); bar.style.height = height + 'px'; waveform.append(bar); });
      call.append(node('span', 'pd-demo-device', 'Đàm thoại qua tai nghe'), microphone, waveform, image(product.media.product, '', 'pd-call-product'), node('span', 'pd-demo-call-label', 'Mic trên tai nghe'));
      micFigure.append(call, node('figcaption', '', 'Minh họa tính năng đàm thoại'));
      const micHelp = node('button', 'pd-real-media-link', 'Hỏi shop video thử mic'); micHelp.type = 'button'; micHelp.setAttribute('data-contact', ''); micHelp.dataset.contactTopic = 'pin-mic';
      micCard.append(micFigure, node('h3', '', 'Có mic. Gọi điện ngay khi đang đeo.'), node('p', '', 'Dùng tai nghe cho cuộc gọi hằng ngày. Muốn biết giọng thu thực tế, nhắn shop để xem video thử mic trước khi chọn mua.'), node('p', 'pd-use-note', 'Âm thanh đàm thoại phụ thuộc môi trường, kết nối và điện thoại đang dùng.'), micHelp);
      const micProof=node('div','pd-mic-proof');
      if(product.micAudioUrl && product.micTestNotes){
        micProof.append(node('h4','','Nghe bản thu mic của mẫu này'));
        const audio=node('audio');audio.controls=true;audio.preload='none';audio.src=product.micAudioUrl;audio.setAttribute('aria-label',`Bản thu thử mic ${product.name}`);audio.append(node('p','','Trình duyệt chưa hỗ trợ nghe bản thu.'));
        micProof.append(audio,node('p','pd-use-note',product.micTestNotes),node('p','pd-use-note','Bản thu do shop cung cấp; âm thanh có thể khác khi gọi qua ứng dụng khác.'));
        audio.addEventListener('error',()=>{micProof.append(node('p','pd-use-note','Chưa tải được bản thu. Bạn có thể nhắn shop để nhận mẫu thử.'));},{once:true});
      }else micProof.append(node('strong','', 'Chưa có bản thu thử được công bố'),node('p','pd-use-note','Hình sóng âm ở trên chỉ minh họa, không phải kết quả đo mic. Nhờ shop gửi mẫu thu trên điện thoại và môi trường gần với cách bạn dùng.'));
      const micTips=node('details','pd-proof-tips');micTips.append(node('summary','','Nghe thử mic nên chú ý điều gì?'),node('p','','Nghe độ rõ của từng từ, tiếng nền và độ ổn định. Nếu thường gọi ngoài đường, nên nghe thêm mẫu có tiếng xe hoặc gió; mẫu thu trong phòng chưa phản ánh tình huống này.'));
      micProof.append(micTips);micCard.append(micProof);
      cards.append(popupCard, micCard); everyday.append(cards);
      const battery = node('div', 'pd-battery-summary');
      battery.append(node('h3', '', 'Pin dùng được bao lâu?'),node('p','pd-use-note','% pin trên popup cho biết mức pin còn lại; không phải số giờ sử dụng.'));
      const batteryFacts=node('dl','pd-battery-facts');
      const hasTest=!!(product.batteryConditions&&product.batteryTestDate);
      [['Nghe nhạc',hasTest&&product.batteryMusic,'Thời gian nghe liên tục sau một lần sạc tai nghe.'],['Đàm thoại',hasTest&&product.batteryCalls,'Thời gian gọi điện; cần đo riêng với nghe nhạc.'],['Hộp sạc',hasTest&&product.batteryCase,'Số lần hộp nạp lại cho hai tai nghe.']].forEach(([label,value,explanation])=>{const row=node('div');row.append(node('dt','',label),node('dd','',value||(hasTest?'Chưa có số đo riêng':explanation)));batteryFacts.append(row);});battery.append(batteryFacts);
      if(hasTest)battery.append(node('p','pd-test-source',`Shop công bố kết quả đo ngày ${product.batteryTestDate}`),node('p','pd-use-note',product.batteryConditions));
      else battery.append(node('p','pd-use-note','Chưa có bộ kết quả đo kèm điều kiện và ngày thử. Thông số tham khảo: '+(product.specs.find(([label])=>/thời lượng pin/i.test(label))?.[1]||'Shop xác nhận theo lô.')));
      const batteryHelp = node('button', 'pd-real-media-link', 'Hỏi pin khi nghe nhạc / gọi điện'); batteryHelp.type='button'; batteryHelp.setAttribute('data-contact',''); batteryHelp.dataset.contactTopic='pin-mic';
      battery.append(node('p', 'pd-use-note', 'Thời gian thực tế thay đổi theo âm lượng, cuộc gọi và chế độ khử ồn. Shop xác nhận trước khi bạn đặt.'), batteryHelp); everyday.append(battery);
      fragment.prepend(everyday);

      const design = node('section', 'pd-design');
      const designArt = node('div', 'pd-design-art'); designArt.append(node('span', 'pd-design-orbit'), image(product.media.product, `Thiết kế ${product.name}`, 'pd-cutout'));
      const designText = node('div', 'pd-design-copy'); designText.append(small('GỌN GÀNG TRONG TỪNG CHI TIẾT'), title(d.designTitle), node('p', 'pd-body', d.designText));
      const details = node('div', 'pd-design-details'); product.tags.forEach((tag) => details.append(node('span', '', tag))); designText.append(details);
      design.append(designArt, designText); fragment.append(design);

      const connection = node('section', 'pd-connection');
      const connectionGuide = node('details', 'pd-connection-guide');
      const connectionSummary = node('summary');
      connectionSummary.append(node('span', '', 'Hướng dẫn kết nối tai nghe'), node('span', 'pd-connection-count', '3 bước'));
      const connectionContent = node('div', 'pd-connection-content');
      const connectionCopy = node('div', 'pd-connection-copy');
      const steps = node('ol', 'pd-steps');
      for (const step of d.connectionSteps) { const li = node('li'); li.append(node('h3', '', step.title), node('p', '', step.text)); steps.append(li); }
      connectionCopy.append(steps);
      const phoneScene = node('div', 'pd-phone-scene');
      const phone = node('div', 'pd-phone');
      const phoneContent = node('div', 'pd-phone-content');
      phoneContent.append(node('span', 'pd-phone-notch'), node('p', 'pd-phone-caption', 'Bluetooth'), node('p', 'pd-phone-on', 'Đang bật'));
      const device = node('div', 'pd-phone-device'); device.append(node('span', 'pd-device-symbol', '♪'), node('strong', '', product.name), node('span', '', 'Đã kết nối'));
      phoneContent.append(device, node('p', 'pd-phone-footnote', 'Hình minh họa thao tác kết nối')); phone.append(phoneContent);
      phoneScene.append(phone, image(product.media.product, `Tai nghe ${product.name} khi kết nối`, 'pd-phone-product'));
      connectionContent.append(connectionCopy, phoneScene);
      connectionGuide.append(connectionSummary, connectionContent); connection.append(connectionGuide); fragment.append(connection);

      const gallerySection = node('section', 'pd-gallery');
      const galleryHeading = node('div', 'pd-gallery-heading'); galleryHeading.append(small('NHÌN GẦN HƠN'), title(['Nhìn rõ từng chi tiết.']), node('p', 'pd-body', 'Chạm ảnh để phóng lớn. Vuốt ngang để xem tiếp trên điện thoại.'));
      gallerySection.append(galleryHeading);
      const grid = node('div', 'pd-gallery-grid');
      grid.tabIndex = 0; grid.setAttribute('role', 'region'); grid.setAttribute('aria-label', `Ảnh ${product.name}, vuốt hoặc cuộn ngang để xem tiếp`);
      const pictures=product.realPhoto?[{src:product.realPhoto,alt:`Ảnh ${product.name} do shop cung cấp`},...product.media.gallery.filter(p=>p.src!==product.media.lifestyle)]:[{src:product.media.product,alt:`Toàn bộ thiết kế ${product.name}`},...product.media.gallery.filter(p=>p.src!==product.media.lifestyle&&p.src!==product.media.product)];
      pictures.forEach((picture, index) => {
        const button = node('button', `pd-gallery-photo pd-gallery-photo-${index}`); button.type = 'button'; button.setAttribute('aria-label', `Xem ảnh lớn: ${picture.alt}`);
        button.append(image(picture.src, picture.alt), node('span', 'pd-gallery-zoom', 'Phóng lớn +'));
        button.addEventListener('click', () => showPhoto(picture.src,picture.alt)); grid.append(button);
      });
      const galleryNote = node('p', 'pd-media-note', 'Hình minh họa thiết kế. ');
      const realMediaContact = node('button', 'pd-real-media-link', 'Nhắn shop để xem ảnh, video thực tế');
      realMediaContact.type = 'button'; realMediaContact.setAttribute('data-contact', ''); realMediaContact.dataset.contactTopic = 'real-media';
      galleryNote.append(realMediaContact); gallerySection.append(grid, galleryNote); fragment.append(gallerySection);
      const actual=node('section','pd-real-media'); actual.id='product-video';
      actual.append(small('CẬN CẢNH SẢN PHẨM'),title(['Video thực tế.']));
      if(product.realPhoto) actual.append(image(product.realPhoto,`Ảnh thực tế ${product.name}`));
      if(product.videoUrl){
        const video=node('video','pd-product-video'); video.controls=true;video.preload='none';video.src=product.videoUrl;video.setAttribute('playsinline','');video.setAttribute('aria-label',`Video thực tế ${product.name}`);
        if(product.realPhoto) video.poster=product.realPhoto;
        video.append(node('p','','Trình duyệt chưa hỗ trợ phát video.'));
        viewportVideo(video);actual.append(video);
        video.addEventListener('error',()=>{const note=node('p','pd-media-note','Video hiện chưa tải được. Vui lòng thử lại sau.');actual.append(note);},{once:true});
      }else{
        const empty=node('div','pd-video-placeholder');empty.setAttribute('role','img');empty.setAttribute('aria-label',`Khung video ${product.name}, chưa có video`);
        empty.append(node('span','pd-video-frame-mark','▷'),node('span','','Video sản phẩm'),node('small','','Chưa có video'));actual.append(empty);
      }
      fragment.insertBefore(actual, everyday.nextSibling);
      root.replaceChildren(fragment);
      setQuickLinks();
      renderFaq(d);
    }
    document.addEventListener('hta:home',stopVideos);
    document.addEventListener('hta:product', (event) => render(event.detail.product));
    document.getElementById('gallery-close').addEventListener('click', () => gallery.close());
    gallery.addEventListener('click', (event) => { if (event.target === gallery) gallery.close(); });
    if (!document.getElementById('detail').hidden) render(hta.getActive());
  }
  if (window.HTA) init(window.HTA); else document.addEventListener('hta:ready', (event) => init(event.detail), { once: true });
})();
