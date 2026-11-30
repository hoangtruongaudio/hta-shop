# Tự thử lại thông báo Telegram

## Bản cục bộ

Máy chủ Node kiểm tra hàng đợi mỗi 30 giây khi đang chạy. Mỗi lần xử lý tối đa 5 đơn đến hạn; khóa nhận việc ngăn hai tiến trình gửi cùng một thông báo. Lỗi được đợi lâu dần, tối đa 5 lần; sau đó quản trị có thể gửi lại từng đơn để bắt đầu một đợt thử mới. Đơn thử không gửi Telegram thật.

Telegram không có cơ chế idempotency cho sendMessage. Nếu Telegram đã nhận tin nhưng kết nối/ghi nhận DB bị gián đoạn đúng thời điểm đó, việc thử lại có thể tạo tin trùng. Mã đơn giữ nguyên để chủ shop nhận biết. Khóa chống gửi đồng thời không bảo đảm “exactly once” trước mọi sự cố mạng.

## Bản Sites riêng tư

Mã nguồn cung cấp endpoint POST `/api/maintenance/retry-notifications`, chỉ bật bằng runtime `HTA_PRIVATE_UPDATER=true` trong Site đã xác nhận owner-private. Endpoint dùng ranh giới truy cập dịch vụ của Sites; nó không thay thế đăng nhập quản trị. Nó chỉ thử lại các thông báo đã lưu, trả số lượng và thời điểm; không trả tên, điện thoại hay địa chỉ khách.

Tác vụ được liên kết với chính Site, không ghi Bot Token, khóa mã hóa hoặc token truy cập trong lịch hay mã nguồn. Mỗi lượt:

1. Đọc Site hiện tại bằng get_site, xác nhận Site còn riêng cho chủ sở hữu. Nếu quyền mở rộng hoặc không xác định được, dừng lượt và báo lỗi.
2. Lấy quyền gọi dịch vụ được get_site cung cấp trong bộ nhớ. Gọi đúng origin của Site với header `OAI-Sites-Authorization: Bearer <giá trị được cung cấp>`. Không ghi/hiển thị giá trị đó.
3. POST endpoint trên với `x-hta-background: 1`, JSON `{}`.
4. GET cùng endpoint và đối chiếu `lastRun.at`, số `sent`, `failed`, `skipped` vừa ghi. Không sửa nguồn hoặc triển khai lại trong lượt định kỳ.
5. Nếu Telegram chưa cấu hình, kết quả `skipped:true`; không tạo đơn hay gửi tin thử. Nếu còn lỗi, giữ hàng đợi và thông báo ngắn cho chủ shop.

Đường dẫn gọi chỉ dành cho Site owner-private. **Trước khi mở Site công khai:** tắt `HTA_PRIVATE_UPDATER`, dừng lịch này và thiết lập updater có xác thực riêng; không giữ endpoint dựa vào ranh giới riêng tư khi đổi đối tượng xem.

Lịch và quyền truy cập được lưu ở dịch vụ Sites, không nằm trong ZIP. Tải ZIP sang hosting khác không tự mang theo lịch. Kiểm tra kết quả tạo lịch và lượt chạy thực tế, không suy ra thành công chỉ từ tài liệu này.
