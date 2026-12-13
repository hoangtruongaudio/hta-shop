import { productFeatureStories } from './product-feature-stories.js?v=1';

const assets='/assets/products/ap3/details/';
const features = [
  {id:'ap3-sound',icon:'audio',label:'Âm thanh',title:'Đắm mình trong từng giai điệu.',
    text:'Bật playlist, nghe podcast hoặc xem một tập phim trong giờ nghỉ. Kiểu đeo mở của Air 3 phù hợp nếu bạn thích nghe hằng ngày mà không dùng nút silicone.',
    alt:'Minh họa sóng âm tỏa hai phía của biểu tượng tai nghe.'},
  {id:'ap3-gaming',icon:'game',label:'Gaming và kết nối',title:'Bắt nhịp từng khoảnh khắc.',
    text:'Bluetooth 5.3 theo danh mục giúp bạn ghép đôi với điện thoại tương thích. Khi chơi game, âm thanh có thể theo sát hình ảnh khác nhau tùy máy và trò chơi. Nếu bạn thường chơi game cần phản xạ theo tiếng động, hãy thử trên chính thiết bị sẽ dùng.',
    alt:'Minh họa một trò chơi trên màn hình điện thoại. Hình không biểu thị số đo độ trễ.'},
  {id:'ap3-sensor',photo:'stem',label:'Cảm biến tháo tai',title:'Tháo tai. Nhạc tự dừng.',
    text:'Khi cần dừng nghe để trò chuyện, bạn có thể tháo tai nghe thay vì tìm nút tạm dừng trên điện thoại. Cảm biến tháo tai được ghi trong danh mục Air 3.',
    alt:'Một tai Air 3 nhìn chéo, thấy phần đầu và thân tai nghe trên ảnh mẫu.',
    caption:'Cận cảnh từ ảnh mẫu Air 3. Ảnh không đánh dấu vị trí cảm biến.'},
  {id:'product-popup',icon:'popup',label:'Popup và quản lý tai nghe',title:'Mở hộp. Sẵn sàng kết nối.',
    text:'Ghép đôi lần đầu trong cài đặt Bluetooth. Air 3 có tiện ích popup và đổi tên theo danh mục. Trên thiết bị hỗ trợ, popup giúp nhận ra tai nghe khi mở hộp và xem phần trăm pin. Giao diện, cách đổi tên và mức pin hiển thị có thể khác theo điện thoại, hệ điều hành và phiên bản tai nghe.',
    alt:'Minh họa thẻ kết nối Bluetooth và biểu tượng pin, không dùng giao diện của một hệ điều hành.'},
  {id:'product-mic',icon:'mic',label:'Đàm thoại',title:'Trò chuyện thuận tiện hơn.',
    text:'Bạn có thể nhận cuộc gọi ngay khi đang đeo tai nghe. Mic hỗ trợ ENC theo danh mục, giúp giảm tiếng nền trong tín hiệu gửi tới người nghe. ANC là tính năng khác, dùng để giảm tiếng ồn môi trường mà bạn nghe thấy.',
    alt:'Sơ đồ micro và các vạch sóng âm minh họa cuộc gọi. Đây không phải sơ đồ linh kiện hay kết quả đo.'},
  {id:'ap3-controls',icon:'touch',label:'Điều khiển cảm ứng',title:'Mọi thao tác trong tầm tay.',
    text:'Air 3 hỗ trợ điều khiển trực tiếp bằng cảm ứng, thuận tiện khi điện thoại đang ở trong túi. Khi nhận tai nghe, hãy đối chiếu hướng dẫn của phiên bản mình dùng để biết từng thao tác chạm.',
    alt:'Sơ đồ ngón tay chạm vào một điểm minh họa. Sơ đồ không chỉ vị trí hoặc tổ hợp chạm trên Air 3.'},
  {id:'ap3-battery',photo:'case',label:'Pin và sạc',title:'Thêm thời gian cho điều bạn yêu thích.',
    text:'Đặt lại hai tai vào đúng hốc trong hộp để sạc giữa các lần nghe. Thời lượng thực tế phụ thuộc vào âm lượng, tỷ lệ nghe nhạc và gọi điện, cùng điều kiện sử dụng.',
    alt:'Hộp Air 3 mở nắp, thấy hai hốc đặt tai nghe và đèn báo.',
    caption:'Hình mẫu hộp sạc từ phía trước.'},
  {id:'ap3-compatibility',icon:'devices',label:'Khả năng tương thích',title:'Kết nối với thiết bị bạn yêu thích.',
    text:'Với iPhone (iOS) hoặc Android, hãy kiểm tra Air 3 trong danh sách thiết bị Bluetooth. Để dùng với máy tính, máy cần hỗ trợ âm thanh Bluetooth. Ghép đôi để nghe và các tiện ích như popup, hiển thị pin hoặc dùng mic là những khả năng riêng, tùy thiết bị và phần mềm.',
    alt:'Hai điện thoại nối bằng biểu tượng Bluetooth, minh họa ghép đôi với thiết bị tương thích.'}
];

const element = (tag, className='', text='') => {
  const node=document.createElement(tag);
  if (className) node.className=className;
  if (text) node.textContent=text;
  return node;
};

function diagram(icon, alt) {
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 360 190');
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label',alt);
  const use=document.createElementNS(ns,'use');
  use.setAttribute('href',`${assets}features.svg?v=2#${icon}`);
  svg.append(use);
  return svg;
}

function photo(src, alt, sizes='(max-width: 760px) 88vw, 500px') {
  return Object.assign(element('img'),{loading:'lazy',decoding:'async',alt,sizes,src});
}

export const defaultFeatureHeading = 'Tính năng theo cách bạn dùng.';

export function featureFigure(story, product, showPhoto) {
  if (!story.photos?.length && story.hideDefaultImage) return null;
  const figure=element('figure','pd-ap3-figure');
  if (story.photos?.length) {
    figure.classList.add('pd-feature-photos');
    for (const {src,alt} of story.photos) {
      const zoom=element('button','pd-ap3-zoom');
      zoom.type='button';
      zoom.setAttribute('aria-label','Phóng lớn: '+alt);
      zoom.append(photo(src,alt));
      zoom.addEventListener('click',()=>showPhoto(src,alt));
      figure.append(zoom);
    }
  } else if (story.id==='product-popup' && featurePopupPhoto(product)) {
    figure.append(photo(featurePopupPhoto(product),`Ảnh popup ${product.name} do Hoàng Trường Audio cung cấp`),
      element('figcaption','','Ảnh do cửa hàng cung cấp. Giao diện tùy điện thoại và phiên bản.'));
  } else if (story.photo || story.lifestyle) {
    const stem=story.photo==='stem';
    const base=story.lifestyle ? `/assets/products/${story.lifestyle}/lifestyle-` : `${assets}${story.photo}-`;
    const smallWidth=story.lifestyle?640:360;
    const width=story.lifestyle?1024:stem?448:680;
    const height=story.lifestyle?683:stem?532:541;
    const small=`${base}${smallWidth}.webp`, large=`${base}${story.lifestyle?1024:680}.webp`;
    const full=story.lifestyle?`${base}1536.webp`:large;
    const caption=story.caption ?? 'Ảnh bối cảnh minh họa kiểu dáng.';
    const zoom=element('button','pd-ap3-zoom');
    zoom.type='button';
    zoom.setAttribute('aria-label','Phóng lớn: '+story.alt);
    const img=Object.assign(photo(small,story.alt),{width,height,srcset:`${small} ${smallWidth}w, ${large} ${width}w`});
    const cue=element('span','pd-ap3-zoom-cue','Phóng lớn +');
    cue.setAttribute('aria-hidden','true');
    zoom.append(img,cue);
    zoom.addEventListener('click',()=>showPhoto(full,story.alt,caption));
    figure.append(zoom,element('figcaption','',caption));
  } else if (story.icon) {
    const frame=element('div','pd-ap3-diagram');
    frame.append(diagram(story.icon,story.alt));
    figure.append(frame,element('figcaption','','Minh họa tính năng.'));
  }
  return figure.childElementCount ? figure : null;
}

function addEvidence(copy, id, product) {
  if (id==='product-mic' && product.micAudioUrl && product.micTestNotes) {
    const clip=Object.assign(element('audio'),{controls:true,preload:'none',src:product.micAudioUrl});
    clip.setAttribute('aria-label',`Bản thu thử mic ${product.name}`);
    copy.append(clip,element('p','pd-use-note',product.micTestNotes));
  }
  if (id==='ap3-battery' || id==='feature-battery') {
    if (!product.batteryTestDate || !product.batteryConditions) {
      copy.append(element('p','pd-use-note',`Chưa có kết quả đo pin kèm ngày và điều kiện thử cho ${product.name}.`));
      return;
    }
    const values=[['Nghe nhạc',product.batteryMusic],['Đàm thoại',product.batteryCalls],['Cùng hộp sạc',product.batteryCase]].filter(([,v])=>v);
    if (!values.length) return;
    const facts=element('dl','pd-battery-facts');
    for(const [label,value] of values) {
      const row=element('div');
      row.append(element('dt','',label),element('dd','',value));
      facts.append(row);
    }
    copy.append(facts,element('p','pd-use-note',`Đo ngày ${product.batteryTestDate}. ${product.batteryConditions}`));
  }
}

const air3 = {label:'AIR 3',intro:'Từ lúc ghép đôi, nghe và gọi cho tới khi cất tai nghe vào hộp.',stories:features};

export function defaultProductFeatures(product) {
  if (product.id==='ap3') return air3;
  if (Object.hasOwn(productFeatureStories,product.id)) return productFeatureStories[product.id];
  return {label:product.name,intro:'',stories:[]};
}

export function resolveProductFeatures(product,content) {
  const profile = defaultProductFeatures(product);
  if (!content) return profile;
  const original = new Map(profile.stories.map(story => [story.id,story]));
  return {...profile,heading:content.heading,intro:content.intro,stories:content.stories.map(story => ({...original.get(story.id),...story}))};
}

const mismatchedProMedia = new Set([
  '/media/9d04fd64-3b35-4b70-9a78-09d2f9669ac2', // Generic AirPods Pro pairing artwork.
  '/videos/0f94facb-9292-444e-af6b-c0f7665e0b49.mp4' // ZENZ ANC video.
]);
function reviewedMedia(url) {
  return url && !mismatchedProMedia.has(new URL(url,document.baseURI).pathname) ? url : '';
}

function featurePopupPhoto(product) {
  return product.id==='pro2-anc' ? reviewedMedia(product.popupPhoto) : product.popupPhoto;
}

export function renderProductFeatures(section, product, showPhoto, viewportVideo, profile=defaultProductFeatures(product)) {
  if (product.id==='pro2-anc') product={...product,videoUrl:reviewedMedia(product.videoUrl)};
  const header=element('header','pd-ap3-heading');
  header.append(element('p','eyebrow',profile.label),element('h2','',profile.heading || defaultFeatureHeading),
    element('p','pd-body',profile.intro));
  const rows=element('div','pd-ap3-rows');
  for (const story of profile.stories) {
    const row=element('article','pd-ap3-row');
    row.id=story.id;
    const copy=element('div','pd-ap3-copy');
    if (story.label) copy.append(element('p','eyebrow',story.label));
    copy.append(element('h3','',story.title));
    if (story.text) copy.append(element('p','pd-body pd-feature-text',story.text));
    addEvidence(copy,story.id,product);
    const figure=featureFigure(story,product,showPhoto);
    if (figure) row.append(figure);
    else row.classList.add('pd-feature-text-only');
    row.append(copy);
    rows.append(row);
  }
  section.replaceChildren(header,rows);
  if (!product.custom && (product.realPhoto || product.videoUrl)) {
    const media=element('section','pd-ap3-support');
    media.id='product-video';
    media.append(element('h3','','Hình ảnh và video do cửa hàng cung cấp'));
    if(product.realPhoto) media.append(photo(product.realPhoto,`Ảnh thực tế ${product.name} do Hoàng Trường Audio cung cấp`));
    if(product.videoUrl) {
      const video=Object.assign(element('video','pd-product-video'),{controls:true,preload:'none',playsInline:true,src:product.videoUrl});
      if(product.realPhoto) video.poster=product.realPhoto;
      viewportVideo(video);
      media.append(video);
    }
    section.append(media);
  }
}
