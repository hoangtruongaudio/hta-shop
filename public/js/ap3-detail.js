const stills = '/assets/products/ap3/details/';
const studio = '/assets/products/ap3/lifestyle-';

const stories = [
  {
    title: 'Thoáng tai với thiết kế mở',
    text: 'Air 3 không dùng nút silicone. Đây là lựa chọn phù hợp nếu bạn thích kiểu đeo mở để nghe nhạc, podcast hoặc xem video hằng ngày. Tai nghe ôm vừa đến đâu còn tùy hình dáng tai của bạn.',
    alt: 'Cận cảnh đầu tai nghe trái Air 3 với hai vùng lưới sẫm màu',
    caption: 'Cắt từ hình mẫu Air 3. Vị trí mic chưa được xác minh từ ảnh này.',
    file: 'grille', width: 410, height: 392
  },
  {
    title: 'Tháo tai khi cần trò chuyện',
    text: 'Khi có người hỏi chuyện, cảm biến tháo tai giúp tạm dừng nhạc mà bạn không phải tìm điện thoại. Air 3 cũng hỗ trợ thao tác cảm ứng trên tai nghe. Tổ hợp chạm cụ thể cần đối chiếu với hướng dẫn của phiên bản bạn nhận.',
    alt: 'Một tai Air 3 nhìn chéo từ phía trước, thấy rõ đầu tai và thân ngắn',
    caption: 'Hình mẫu nhìn chéo. Ảnh không đánh dấu vùng điều khiển.',
    file: 'stem', width: 448, height: 532
  },
  {
    title: 'Từ phát nhạc đến nhận cuộc gọi',
    text: 'Bluetooth 5.3 theo danh mục giúp Air 3 kết nối với thiết bị tương thích. Mic hỗ trợ ENC giúp giảm tiếng nền trong tín hiệu gửi đi khi gọi. Air 3 không có ANC để giảm tiếng ồn bạn nghe thấy. Nếu bạn cần khử ồn khi nghe mà vẫn thích kiểu đeo mở, có thể cân nhắc Air 4 ANC.',
    alt: 'Tai nghe Air 3 và hộp mở trên bàn, cạnh một thiết bị điện tử trong bối cảnh studio',
    caption: 'Ảnh bối cảnh minh họa có sẵn.',
    context: true
  },
  {
    title: 'Mở hộp, kiểm tra kết nối và mức pin',
    text: 'Lần đầu, hãy ghép đôi trong cài đặt Bluetooth. Điện thoại và máy tính cần hỗ trợ âm thanh Bluetooth. Popup hoặc phần trăm pin trên iOS và Android phụ thuộc thiết bị, hệ điều hành và phiên bản tai nghe. Mức pin hiển thị cho biết dung lượng còn lại, không quy đổi trực tiếp thành số giờ nghe.',
    alt: 'Cận cảnh hộp Air 3 mở nắp, thấy hai hốc đặt tai nghe và đèn báo phía trước',
    caption: 'Hình mẫu hộp sạc từ phía trước.',
    file: 'case', width: 900, height: 716
  },
  {
    title: 'Cất tai nghe giữa các lần sử dụng',
    text: 'Đặt lại hai tai vào đúng hốc trong hộp để cất và sạc giữa các lần nghe. Hiện chưa có kết quả đo có ngày và điều kiện thử cho thời lượng nghe, đàm thoại hoặc tổng thời gian dùng cùng hộp. Nếu bạn cần dùng liên tục trong thời gian dài, đây là thông tin nên xác nhận trước khi chọn.',
    alt: 'Cận cảnh phần khớp nối giữa nắp và thân hộp Air 3 trên hình mẫu',
    caption: 'Ảnh cắt vùng khớp nắp. Chưa có ảnh góc sau hoặc cổng sạc theo lô.',
    file: 'hinge', width: 560, height: 252
  }
];

const element = (tag,className,text) => {
  const node=document.createElement(tag);
  if (className) node.className=className;
  if (text) node.textContent=text;
  return node;
};

function sources(story) {
  if (story.context) return {src:studio+'640.webp',srcset:`${studio}640.webp 640w, ${studio}1024.webp 1024w`,width:1024,height:683};
  const largeWidth=Math.min(story.width,680);
  return {
    src:stills+story.file+'-360.webp',
    srcset:`${stills}${story.file}-360.webp 360w, ${stills}${story.file}-680.webp ${largeWidth}w`,
    width:story.width,height:story.height
  };
}

function link(href,text) {
  const anchor=element('a','pd-ap3-link',text);
  anchor.href=href;
  return anchor;
}

export function renderAir3Details(section,showPhoto) {
  const header=element('header','pd-ap3-heading');
  header.append(element('p','eyebrow','AIR 3'),element('h2','','Nhìn gần hơn. Hiểu rõ hơn.'),
    element('p','pd-body','Xem từng chi tiết để biết Air 3 có hợp với cách bạn đeo, nghe và gọi điện mỗi ngày.'));
  section.append(header);

  const rows=element('div','pd-ap3-rows');
  for (const story of stories) {
    const row=element('article','pd-ap3-row');
    const figure=element('figure','pd-ap3-figure'), zoom=element('button','pd-ap3-zoom'), img=element('img');
    const {src,srcset,width,height}=sources(story);
    Object.assign(img,{loading:'lazy',decoding:'async',width,height,alt:story.alt,
      sizes:'(max-width: 760px) 88vw, (max-width: 1300px) 43vw, 525px',srcset,src});
    zoom.type='button';
    zoom.setAttribute('aria-label','Phóng lớn: '+story.alt);
    const zoomCue=element('span','pd-ap3-zoom-cue','Phóng lớn +');
    zoomCue.setAttribute('aria-hidden','true');
    zoom.append(img,zoomCue);
    const full=story.context?studio+'1536.webp':stills+story.file+'-680.webp';
    zoom.addEventListener('click',()=>showPhoto(full,story.alt,story.caption));
    figure.append(zoom,element('figcaption','',story.caption));

    const copy=element('div','pd-ap3-copy');
    copy.append(element('h3','',story.title),element('p','pd-body',story.text));
    row.append(figure,copy);
    rows.append(row);
  }
  section.append(rows);
  const support=element('aside','pd-ap3-support');
  support.append(element('h3','','Hỗ trợ sau khi mua'),
    element('p','pd-body','Air 3 được bảo hành 12 tháng. Lỗi sản xuất được hỗ trợ 1 đổi 1 trong 6 tháng theo điều kiện bảo hành. Bạn có thể liên hệ để được hướng dẫn ghép đôi, thao tác và đối chiếu bằng mã đơn.'),
    link('/chinh-sach/bao-hanh','Xem điều kiện bảo hành'));
  section.append(support);
}
