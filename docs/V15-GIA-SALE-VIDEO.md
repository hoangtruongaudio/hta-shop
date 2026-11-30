# Sửa giá và video trong VS Code

File chính: `public/data/products.json` (5 mẫu). Mỗi mẫu có:

```json
{"id":"pro2-anc","price":269000,"originalPrice":null,"videoUrl":""}
```

- `price`: giá bán thực tế, dùng tính giỏ hàng và đơn hàng.
- `originalPrice`: giá gốc trước giảm. Điền số cao hơn `price` để hiện giá gạch ngang và SALE OFF; `null` để không sale. Ví dụ minh họa 399000 → 269000 hiển thị SALE OFF 32% (lấy phần nguyên để không quảng cáo vượt tỷ lệ thực). Ví dụ này chưa áp vào giá bán.
- `videoUrl`: để trống hiển thị khung chờ 16:9. Chép video vào `public/assets/videos/`, rồi sửa thành `/assets/videos/pro2-anc.mp4`. Không cần sửa HTML. Video có điều khiển, phát trong trang trên mobile, không tự phát, không tải file trước khi khách bấm.
- Không dùng đường dẫn ổ D: hoặc đường dẫn file trên máy. Khuyên MP4 H.264 + AAC để dùng trên nhiều điện thoại.

Vận chuyển: `public/data/store.json`, `freeShipping: true` hiện miễn phí. Đổi false nếu cần tính phí theo xác nhận. Giao diện quản trị cũng có tùy chọn này và giá gốc.

Nếu từng lưu danh mục qua quản trị, dữ liệu đã lưu sẽ ưu tiên hơn JSON. Hãy chỉnh trong /quan-tri để cập nhật hoặc xóa ghi đè có chủ đích; không xóa cơ sở dữ liệu đơn hàng.

Giá bán đã cập nhật theo chủ shop: Pro 2 ANC 289.000đ, Pro 2 tiêu chuẩn 216.000đ, Air 4 ANC 289.000đ, Air 2 188.000đ, Air 3 213.000đ. Giá gốc được đặt theo yêu cầu giảm 46–48%. Đã tắt chế độ giá minh họa.
