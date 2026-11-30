# HOÀNG TRƯỜNG AUDIO V3 — Tai nghe nhấc lên khỏi hộp

Website HTML, CSS và JavaScript thuần, dùng được trên máy tính và điện thoại.

## Mở trên máy tính

Mở thư mục `dist` bằng VS Code, chọn `index.html`, sau đó chọn **Open with Live Server**. Cũng có thể mở trực tiếp `dist/index.html` bằng trình duyệt. Không cần cài thư viện hay chạy lệnh build.

## Tương tác

- Vòng trưng bày tự xoay chậm. Kéo ngang bằng chuột hoặc vuốt ngang để chọn sản phẩm.
- Ban đầu, cả hai tai nghe nằm trong hộp đang mở.
- Bấm hình sản phẩm hoặc **Khám phá sản phẩm**: cụm sản phẩm phóng gần sang vùng chi tiết, sau đó tai nghe trái và phải nhấc lên khỏi hộp, xoay nghiêng theo hai góc riêng. Hộp vẫn ở phía dưới. Tên, giá và phần mô tả hiện rõ dần theo chuyển động.
- Nút **Xem lại chuyển động** đưa tai nghe về hộp rồi phát lại thao tác nhấc lên. Không cần quay lại trang đầu.
- Tên, giá và thông tin tóm tắt xuất hiện bên trái trên máy tính. Trên điện thoại, ảnh nằm phía trên thông tin.
- Chữ ở mép dưới mờ dần, kết hợp biểu tượng cuộn để gợi ý còn nội dung bên dưới.
- Cuộn để đọc tính năng, bảng thông số và hỗ trợ. Bấm **Xem thông số** để đến thẳng bảng thông tin.
- Nút **Bộ sưu tập** hoặc phím Escape đưa hai tai nghe vào hộp và thu nhỏ về vòng trưng bày. Nút Trước, Tiếp, các chấm chọn và hai phím mũi tên hỗ trợ đổi mẫu.
- Khi xem chi tiết bằng chuột, hình tai nghe và vùng sáng phản hồi nhẹ theo vị trí con trỏ. Chuyển động chính dùng transform và opacity để hạn chế giật hình.
- Có nút tạm dừng vòng trưng bày. Nút **Hiệu ứng: Bật/Tắt** điều khiển hiệu ứng khi chọn sản phẩm. Hiệu ứng chọn sản phẩm mặc định bật; nhịp chuyển động nhẹ sau khi mở và vòng quay tự động tôn trọng cài đặt giảm chuyển động của thiết bị.
- Nút liên hệ mở số điện thoại và email của shop. Không thu thập dữ liệu hay tạo đơn hàng tự động.

## Sửa sản phẩm

Sửa file `dist/products.js`. Mỗi mục có tên, giá, đường dẫn ảnh, phần giới thiệu, tính năng và bảng thông số. Giá trong bản này là **giá minh họa**, chưa phải báo giá bán của shop. Khi đưa vào bán chính thức, cập nhật giá và bỏ nhãn “Giá minh họa” trong `index.html` cùng ghi chú tương ứng trong `app.js` và chân trang.

V3 dùng hình minh họa gồm các bộ phận riêng trong `dist/assets/*-rig-v3.png`. Mỗi ảnh vuông được chia 4 ô bằng nhau: góc trên trái là hộp rỗng, trên phải là tai nghe trái, dưới trái là tai nghe phải; dưới phải để trống. Các ô có nền trong suốt. `rig.css` ghép các phần, che thân tai nghe bằng mặt trước hộp khi đang nằm trong hộp; `app.js` điều khiển từng bộ phận. Cần giữ đúng cấu trúc này khi thay hình để hiệu ứng tiếp tục hoạt động.

Pro Gen 2 tiêu chuẩn và ANC dùng chung hình kiểu dáng, thông tin tính năng tách riêng. Đây là hiệu ứng mô phỏng 3D bằng các lớp hình và phối cảnh; không phải mô hình có thể xoay xem mọi mặt. Không cần cài thư viện đồ họa hoặc tải mô hình nặng.

## Hình ảnh minh họa

- `assets/pro2-rig-v3.png`: Hộp Pro Gen 2 và hai tai in-ear có đầu silicone.
- `assets/ap2-rig-v3.png`: Hộp AP2 và hai tai kiểu mở có thân dài.
- `assets/ap3-rig-v3.png`: Hộp AP3 ngang và hai tai kiểu mở thân ngắn.
- `assets/ap4-rig-v3.png`: Hộp AP4 gọn và hai tai kiểu mở thân ngắn.
- Các file `pro2.png`, `ap2.png`, `ap3.png`, `ap4.png` giữ lại làm ảnh tham khảo từ bản trước.

Các ảnh minh họa được tạo bằng công cụ tạo ảnh tích hợp. Các prompt đầy đủ nằm trong `ASSET-PROMPTS.md`. Khi triển khai bán hàng, nên đối chiếu hình và thông tin với sản phẩm thực tế trước khi sử dụng.

## Thông tin liên hệ

Điện thoại `0985500095`, email `hoangtruongaudio@gmail.com`, địa chỉ Đường 428, Đại Xuyên, TP. Hà Nội. Các thông tin này nằm trong `dist/index.html` và `dist/app.js` để có thể thay đổi khi cần.
