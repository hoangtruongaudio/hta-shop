# Air 3 · Mô tả tính năng để duyệt

Preview trên nhánh `feature/ap3-content-preview`. Mở [Air 3](https://c039960dafd48191b410624ff7922dd1--3000--preview.chatgpt.site/san-pham/ap3), giữ nguyên trang đầu rồi cuộn đến **Tính năng theo cách bạn dùng**. Có thể dùng hai nút trên Hero để đến nhanh phần Popup hoặc Mic. Đặt hàng trong preview dùng D1 cục bộ và chế độ thử.

## Nội dung đã bổ sung

| Phần | Nội dung xuất hiện trong preview | Hình minh họa |
| --- | --- | --- |
| Âm thanh | Nghe nhạc, podcast, xem phim và kiểu đeo mở | Đồ họa sóng âm |
| Gaming và kết nối | Bluetooth 5.3 từ danh mục và lưu ý độ đồng bộ âm–hình tùy thiết bị/trò chơi | Đồ họa chơi game trên điện thoại |
| Cảm biến | Tạm dừng nhạc khi tháo tai, theo danh mục Air 3 | Ảnh cắt phần đầu và thân Air 3 |
| Popup và quản lý | Ghép đôi lần đầu, popup, đổi tên và hiển thị pin tùy thiết bị | Đồ họa giao diện chung, không dùng ảnh quảng cáo |
| Đàm thoại | Mic hỗ trợ ENC, giải thích khác biệt giữa ENC và ANC | Đồ họa micro và sóng âm, có chỗ cho bản thu khi chủ shop cung cấp |
| Điều khiển | Cảm ứng trên tai nghe. Thao tác cụ thể tùy phiên bản | Đồ họa thao tác chạm |
| Pin và sạc | Cất, sạc trong hộp và điều kiện ảnh hưởng thời lượng. Số đo chỉ hiện cùng ngày và điều kiện thử | Ảnh cắt hộp mở của Air 3 |
| Tương thích | Cách ghép đôi với điện thoại và yêu cầu Bluetooth âm thanh trên máy tính. Giải thích phần tiện ích phụ thuộc hệ điều hành | Đồ họa hai thiết bị ghép đôi |

Bảo hành 12 tháng và điều kiện hỗ trợ lỗi sản xuất tiếp tục hiển thị ở khu vực bảo hành hiện có. Ảnh thật, video, ảnh popup hoặc bản thu do chủ shop cung cấp tiếp tục được lấy từ dữ liệu quản trị nếu có cho Air 3.

## Chủ shop cần xác nhận trước khi công bố

| Thông tin từ danh sách tính năng quảng cáo | Cần xác nhận |
| --- | --- |
| Gaming độ trễ thấp | Phiên bản có chế độ Gaming riêng hay không. Thử với điện thoại, trò chơi và điều kiện cụ thể. Preview không ghi số đo hoặc cam kết độ trễ. |
| Phát hiện khi đeo lại | Dữ liệu hiện có ghi tạm dừng khi tháo. Test việc phát hiện lúc đeo và hành vi tự phát tiếp riêng. |
| Âm thanh lập thể | Thử file kiểm tra kênh trái/phải trên cặp tai đúng lô. |
| iOS, Android và máy tính | Ma trận điện thoại/máy tính, phiên bản hệ điều hành, ghép đôi, mic, popup, % pin của từng tai/hộp và đổi tên. |
| Định vị | Xác minh có chức năng hay không, thao tác và phạm vi của ứng dụng đi kèm. Cần phân biệt phát tiếng khi ở gần, vị trí lưu lần cuối, GPS và mạng tìm kiếm thiết bị. |
| Micro kép | Số mic trên mỗi tai và vị trí thực tế. ENC có trong danh mục nhưng không xác minh được số lượng mic từ ghi chú đó. |
| Thao tác và trợ lý ảo | Bảng thao tác, cách gọi trợ lý và môi trường hỗ trợ cho đúng phiên bản. |
| Sạc không dây; 6–7 giờ và 20–24 giờ | Kiểm tra hộp có nhận sạc trên đế hay không, loại đế/cổng tương thích. Đo riêng nghe nhạc, gọi và tổng thời lượng với hộp. Ghi ngày, thiết bị, âm lượng và chế độ. |

Tư liệu muốn thay đồ họa bằng ảnh thật gồm cảnh nghe nhạc hoặc chơi game trên điện thoại, tháo tai, ghép đôi/popup thật, cận cảnh mic và vùng điều khiển, hộp trên đế sạc nếu đã xác nhận. Ưu tiên đúng lô AP3.

## Tệp và kiểm thử

- `public/js/ap3-detail.js`, `public/js/product-details.js` và `public/css/product-details.css` cho tám phần tính năng. Tái sử dụng khung ảnh lớn và giữ các nút điều hướng nhanh. Nếu module mới gặp lỗi tải, AP3 trở về phần mô tả trước đó.
- `public/assets/products/ap3/details/features.svg` chứa 6 đồ họa navy. Dùng lại 2 khung cắt WebP có sẵn cho cảm biến và pin. `templates/storefront.html` cập nhật phiên bản cache của CSS/JS phần mô tả.
- Đã khảo sát Air 2, Air 4 ANC, Pro Gen 2 và Pro Gen 2 ANC. Bốn mẫu giữ phần mô tả đang có, chờ duyệt Air 3 để áp dụng nội dung riêng. Xem [khảo sát danh mục](AIR-3-NOI-DUNG-VA-TU-LIEU.md).
- 43 bài `npm test`, `npm run check` và đóng gói Wrangler dry-run đã đạt. Chromium kiểm tra 1440, 820, 390 và 320 px, tải muộn, vị trí nút dẫn, tám phần, phóng ảnh, phát lại chuyển động, đơn thử và khôi phục phần mô tả cũ khi chặn module.
- Chưa thử nghiệm chức năng tai nghe trên thiết bị thật và chưa triển khai production.
