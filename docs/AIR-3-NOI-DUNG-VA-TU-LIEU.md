# Air 3 · Nội dung và tư liệu xem trước

> Ghi nhận đợt chỉnh ảnh cận cảnh. Xem [bản mô tả tính năng đang duyệt](AIR-3-TINH-NANG.md) để biết nội dung hiện tại của preview.

Bản chỉnh làm trên nhánh `feature/ap3-content-preview` từ `main` tại `c83abef`. Phần bổ sung nằm cuối `#detail-story`, dưới các khối mô tả hiện có của Air 3. Nền, header, footer, menu, Hero, atlas, chuyển động và giá/COD lấy nguyên từ bản đang bán. Bốn mẫu còn lại đang ở bước khảo sát.

## Khảo sát danh mục

| Mẫu | Điểm khác biệt đã ghi trong danh mục | Khoảng trống tư liệu |
| --- | --- | --- |
| Air 3 | Kiểu mở, Bluetooth 5.3, điều khiển cảm ứng, cảm biến tháo tai, mic ENC | Thiếu ảnh theo lô để xác minh các bộ phận, thao tác và cách đeo. Thiếu kết quả thử pin và mic. |
| Air 2 | Kiểu mở thân dài, ghép đôi Bluetooth | Chưa công bố phiên bản Bluetooth, thiếu ảnh thật theo lô và kiểm thử popup/pin. |
| Air 4 ANC | Kiểu mở, ANC và xuyên âm | Thiếu ảnh thật, ví dụ thao tác và đo kiểm ANC/mic/pin theo lô. |
| Pro Gen 2 | In-ear, chỉnh âm lượng 3 chạm, bản tiêu chuẩn không có ANC/xuyên âm | Thời lượng trong danh mục chưa có điều kiện/ngày đo. Cần ảnh riêng cho bản tiêu chuẩn. |
| Pro Gen 2 ANC | In-ear, ANC và xuyên âm | Hai bản Pro dùng chung ảnh minh họa. Tư liệu popup/video hiện gắn cần đối chiếu lại với đúng mẫu. |

Nội dung chọn mẫu và thông số đã có điểm riêng. Hướng dẫn Bluetooth, điều kiện popup, hỗ trợ mic và nhiều FAQ còn lặp giữa các mẫu. Bản này bổ sung cho Air 3 cách phân biệt ENC với ANC, thao tác khi ngắt quãng để trò chuyện, kỳ vọng phù hợp với kiểu đeo mở, điều kiện tương thích và giới hạn dữ liệu về pin.

## Ảnh đã xử lý cho Air 3

Dùng ảnh mẫu `design/originals/products/ap3/submitted.png` mà repository đã gắn cho Air 3. Bốn góc cắt gồm đầu tai/lưới, tai phải và thân, hộp mở và vùng khớp nắp. Chỉ cắt khung, đổi kích thước và nén WebP, giữ nguyên hình dáng và tỷ lệ các chi tiết trong ảnh. Tệp WebP cỡ nhỏ và lớn nằm trong `public/assets/products/ap3/details/`. Ảnh bối cảnh bàn làm việc là ảnh minh họa sẵn có của AP3, dùng các bản responsive hiện có. Các ảnh có alt tiếng Việt và chú thích nguồn. Bấm ảnh để mở hộp phóng lớn hiện có.

Ảnh mẫu cung cấp góc nhìn từ phía trước và hơi chéo. Chưa đủ chứng cứ để xác định vùng mic, chính xác vị trí cảm ứng hoặc cổng sạc từ hình. Bản xem trước không dùng ảnh dựng mới để thay thế tư liệu thật theo lô.

## Cần chủ shop bổ sung

- Ảnh macro Air 3 đúng lô: đầu và lưới, lỗ mic có ảnh chú thích nguồn, thân và vùng điều khiển, mặt trước/sau/cạnh, bản lề từ phía sau, đáy hộp và cổng sạc.
- Ảnh thực tế khi đeo, cầm hộp trên tay và ghép đôi với điện thoại. Có thể chụp thêm ngữ cảnh quán cà phê, làm việc, học tập, gọi điện và mang theo, với đúng mẫu đang bán.
- Bảng thao tác cảm ứng theo lô, điều kiện cảm biến tháo tai, hỗ trợ popup/hiển thị pin trên từng thiết bị và khả năng dùng mic máy tính.
- Tên cổng sạc, phương thức sạc, dung lượng, thời gian sạc, thời lượng nghe/gọi và sử dụng với hộp, kèm thiết bị, âm lượng, điều kiện và ngày đo. Bản thu mic cần ghi rõ điện thoại, ứng dụng gọi và tiếng nền.

## Cách xem

Mở [preview Air 3](https://c039960dafd48191b410624ff7922dd1--3000--preview.chatgpt.site/san-pham/ap3), thử **Xem lại** để kiểm tra chuyển động, sau đó cuộn qua phần mô tả cũ đến **Nhìn gần hơn. Hiểu rõ hơn.** Bản xem trước dùng D1 cục bộ ở chế độ đặt thử. Chưa phát hành production.

## Kiểm thử

- 43 bài `npm test` và `npm run check` đạt. Đóng gói Worker bằng Wrangler dry-run.
- Chromium đối chiếu Hero, header và giá với bản `main` tại 1440, 820, 390 và 320 px. Ảnh viewport ở 1440 px trùng pixel, ảnh ở 390 px có khác biệt nhỏ ở vùng hộp do trạng thái dựng hình. Kích thước các khối và giá trùng ở cả bốn viewport.
- Xác nhận trước khi cuộn chưa tải module và ảnh cận cảnh. Cuộn đến phần mới tải đủ 5 ảnh, dùng được phóng lớn. Kiểm tra phát lại atlas Air 3 đi từ trạng thái nằm hộp đến nhấc lên.
- Nút COD tạo được đơn thử trên D1 cục bộ. Bốn mẫu khác không có các khối mới.
