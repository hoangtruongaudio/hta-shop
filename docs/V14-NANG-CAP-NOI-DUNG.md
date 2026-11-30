# V14 — Kế hoạch và triển khai nội dung sản phẩm

## Phạm vi
Nâng các hạng mục còn dưới 8 ở V13: ảnh 7,5; mic và pin 7. Không biến thay đổi giao diện thành chứng nhận chất lượng sản phẩm.

## Thay ảnh nào
- Bỏ khối ảnh lifestyle lặp trong phần mô tả; thay bằng ảnh sản phẩm đúng mẫu, kiểu đeo, ANC/xuyên âm và kết nối lấy từ danh mục.
- Gallery bỏ ảnh lifestyle trùng; ưu tiên ảnh thật nếu có, tiếp đến ảnh sản phẩm và ảnh thiết kế khác.
- Ảnh popup thật (`popupPhoto`) thay minh họa điện thoại ngay khi chủ shop điền. Minh họa vẫn ghi rõ mức pin ví dụ nếu chưa có ảnh.
- Không sửa atlas hay chuyển động tai nghe; ảnh thật là tư liệu riêng, không thay atlas bằng ảnh phẳng.

## Thêm nội dung nào
- Mic: trình nghe bản thu thật `micAudioUrl`, ghi chú `micTestNotes` về máy/ứng dụng/môi trường/ngày thử, hướng dẫn khách nghe tiếng nền/độ rõ/ổn định. Chưa có file thì ghi chưa công bố bản thu, không tạo tiếng thử giả.
- Pin: ba trường `batteryMusic`, `batteryCalls`, `batteryCase`, kèm `batteryConditions` và `batteryTestDate`. Bắt buộc điều kiện và ngày đo khi nhập kết quả; không công bố giờ dùng suy đoán.
- Giải thích % pin là mức còn lại, khác số giờ nghe. Kết quả hiển thị là do shop công bố, không nói đã được bên độc lập kiểm định.
- Âm thanh/video dừng khi đổi sản phẩm hoặc về bộ sưu tập; media preload=none, không tự phát.

## Chủ shop chuẩn bị
1. Mỗi mẫu: ảnh hàng thật phía trước + bộ phụ kiện, nền sạch, không che chi tiết; ảnh popup kèm máy/hệ điều hành.
2. Bản thu mic không nhạc nền/khử nhiễu hậu kỳ, khoảng 15–30 giây, ghi rõ máy, ứng dụng, ngày và môi trường; nếu thường gọi ngoài trời nên có mẫu riêng.
3. Đo pin riêng nghe nhạc/đàm thoại, ghi âm lượng, ANC bật/tắt, điện thoại, lô hàng, ngày đo; trường nào chưa đo để trống.
4. Nhập đường dẫn file công khai /assets/... hoặc HTTPS ở Quản trị > Sản phẩm. Không đưa thông tin khách hàng vào file thử.

## Giới hạn nghiệm thu
Giao diện có thể kiểm tra bằng bản mobile và bài kiểm tra máy chủ. Chưa đủ tư liệu thì hạng mục bằng chứng mic/pin và ảnh thực tế vẫn chưa thể chấm >=8 chỉ bằng chỉnh mã.
