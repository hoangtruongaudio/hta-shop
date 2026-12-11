# Kiến trúc HTA AI Assistant

Browser mở widget → Worker/Node xử lý `/api/chat/*` → D1/SQLite lưu phiên và tin nhắn. Cookie phiên chứa mã truy cập ngẫu nhiên, cơ sở dữ liệu chỉ lưu hash. Mã hội thoại được dùng trong quản trị và thông báo Telegram, tách riêng khỏi mã truy cập.

- `/api/chat/session` khôi phục hoặc xóa lịch sử của phiên hiện tại. Widget kiểm tra tin mới khi khung mở và tab đang hiển thị, bằng con trỏ tin nhắn.
- `/api/chat/message` giới hạn đầu vào theo IP và phiên. Khóa xử lý giới hạn việc trả lời đồng thời. Mã yêu cầu cho phép thử lại tin nhắn khi mạng gián đoạn.
- Tư vấn lấy sản phẩm từ danh mục hiệu lực và chính sách từ trình dựng trang. Các thẻ mua hàng gửi mã sản phẩm sang giỏ hiện có. Giỏ lấy lại giá trước khi thêm, API đơn hàng vẫn tính tổng và xác thực theo luồng đang dùng.
- `/api/chat/order` dùng chung logic xác minh với `/api/track`. Yêu cầu đổi thông tin, hủy hoặc bảo hành cần xác minh và xác nhận rồi mới chuyển nhân viên. Mã đơn dùng cho tiếp nhận được lưu trong hội thoại, điện thoại dùng để xác minh không được lưu trong chat.
- `/api/admin/chat*` dùng quyền quản trị hiện hành. Thay đổi chế độ hoặc trả lời trực tiếp hủy quyền ghi phản hồi tự động đang xử lý. Nội dung nhân viên đồng bộ về widget qua API phiên.
- Telegram gửi mã phiên, nhãn yêu cầu và liên kết đăng nhập quản trị bằng cấu hình bot hiện có. Hàng đợi thử lại thông báo lỗi tối đa bốn lượt. Telegram không hỗ trợ khóa chống lặp cho `sendMessage`; gián đoạn sau khi Telegram nhận tin có thể tạo thông báo lặp.
- Webhook tùy chọn xác thực header bí mật, người gửi đã cho phép, chat và tin nhắn gốc, rồi chống xử lý lặp theo `update_id`. Chỉ chấp nhận phản hồi cho phiên đang chờ hoặc do nhân viên phụ trách.
- Cron Cloudflare 15 phút/lần dọn các phiên hết hạn và chạy hàng đợi thông báo khi có `HTA_SITE_URL`. Hội thoại hết hạn sau 30 ngày không tương tác. Có thể xóa sớm từ widget hoặc quản trị. Số liệu thống kê theo ngày được giữ tối đa 90 ngày.
