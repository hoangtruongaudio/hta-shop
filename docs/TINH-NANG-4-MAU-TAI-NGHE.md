# Mô tả tính năng cho Air 2, Air 4 ANC và hai mẫu Pro Gen 2

Bản xem trước tiếp nối Air 3 đã được duyệt. Phần mới dùng cặp mô tả và hình minh họa như Air 3. Nguồn đối chiếu gồm danh mục sản phẩm trong repository, hướng dẫn đang có và dữ liệu công khai đã khảo sát. Chưa có kết quả thử thiết bị vật lý cho lần chỉnh sửa này.

| Mẫu | Nội dung để duyệt | Cần xác nhận trước khi mở rộng tuyên bố |
| --- | --- | --- |
| [Air 2](https://c039960dafd48191b410624ff7922dd1--3000--preview.chatgpt.site/san-pham/ap2) | Kiểu mở thân dài, ghép đôi từ menu Bluetooth, mic cơ bản và cất tai vào hộp giữa các lần nghe. | Phiên bản Bluetooth, popup và mức pin theo từng máy, thao tác theo lô, chức năng mic và thời lượng thực tế. |
| [Air 4 ANC](https://c039960dafd48191b410624ff7922dd1--3000--preview.chatgpt.site/san-pham/ap4-anc) | ANC và xuyên âm trên kiểu đeo mở, Bluetooth 5.3, popup/đổi tên có điều kiện, đàm thoại và IPX4 theo danh mục. | Thao tác chuyển chế độ, đo hiệu quả ANC, xác nhận IPX4 theo lô, ghép đôi và mic/pin trên từng thiết bị. |
| [Pro Gen 2](https://c039960dafd48191b410624ff7922dd1--3000--preview.chatgpt.site/san-pham/pro2) | Nút silicone kiểu in-ear, chỉnh âm lượng bằng 3 chạm theo danh mục, Bluetooth 5.3, mic, hộp sạc và IPX4. Bản tiêu chuẩn không có ANC/xuyên âm. | Phía tai và thao tác cụ thể, IPX4 theo lô, popup và mức pin, kết quả đo pin có ngày/điều kiện. Ước tính cũ trong bảng thông số sẵn có cần được chủ shop kiểm tra, và không được dùng làm kết quả thử trong phần mô tả mới. |
| [Pro Gen 2 ANC](https://c039960dafd48191b410624ff7922dd1--3000--preview.chatgpt.site/san-pham/pro2-anc) | Kiểu in-ear, ANC và độ vừa tai, xuyên âm, Bluetooth 5.3, popup, mức pin và đổi tên theo khả năng thiết bị. | Ảnh và video đúng mẫu, thao tác chuyển chế độ, hiệu quả ANC theo độ kín, bản thu gọi và đo pin có điều kiện. |

Có thể cuộn đến **Tính năng theo cách bạn dùng** hoặc chọn các nút Popup/Mic trên trang đầu. Ảnh studio hiện có của Air 2, Air 4 ANC và Pro Gen 2 được dùng ở đúng phần kiểu đeo và có chú thích minh họa. Bản Pro Gen 2 ANC dùng sơ đồ độ vừa tai thay cho việc lấy ảnh chung của hai bản Pro làm bằng chứng về phần cứng. Các hình ANC, xuyên âm, điều chỉnh âm lượng và hộp sạc là minh họa nguyên lý. Thời lượng chỉ hiện trong phần mô tả nếu có ngày đo, điều kiện và kết quả riêng. Một ảnh popup AirPods Pro và một video ZENZ ANC gắn với Pro Gen 2 ANC được loại khỏi phần trình bày của preview, dữ liệu lưu vẫn còn.

## Tệp thay đổi

- `public/js/product-feature-stories.js` chứa nội dung riêng của bốn mẫu.
- `public/js/ap3-detail.js` và `public/js/product-details.js` dùng chung cách dựng các phần và giữ nội dung Air 3 đã duyệt. Tải module khi cuộn đến phần mô tả hoặc dùng nút đi nhanh.
- `public/assets/products/ap3/details/features.svg` thêm năm sơ đồ navy dùng chung. `templates/storefront.html` đổi phiên bản cache cho script mô tả.
- Luồng Hero, hiệu ứng, giỏ, COD, mã sản phẩm, FAQ, giá, API và Cloudflare dùng như trước. Môi trường preview dùng D1 cục bộ ở chế độ đơn thử.
- 43 bài `npm test`, `npm run check` và Wrangler dry-run đều đạt. Chromium kiểm tra cả 5 mẫu ở 1440, 820, 390 và 320 px, nội dung riêng, ảnh/SVG tải theo phần mô tả, nút dẫn Popup/Mic, phát lại chuyển động và checkout thử.
- Chưa phát hành production.
