# Kết quả hạng mục chatbot

- `npm test` kiểm tra cách ly phiên, dữ liệu danh mục, xác minh đơn và xác nhận yêu cầu, chuyển nhân viên, phản hồi Telegram, AI lỗi hoặc hết hạn mức, spam và xóa lịch sử. `npm run check` xác minh nội dung và tài nguyên hiện có.
- Đã chạy Wrangler với một cơ sở D1 giả lập mới. Đã kiểm tra Chromium ở 1440, 390 và 320 px cho widget, thẻ sản phẩm, giỏ, checkout thử, tra cứu, duy trì phiên khi chuyển trang và phục hồi lỗi mạng. Đã đăng nhập quản trị cục bộ và kiểm tra phản hồi nhân viên về cửa sổ chat cùng thao tác bật lại chatbot.
- Kiểm tra avatar kéo thả bằng chuột và cảm ứng, ghi nhớ vị trí khi chuyển trang, điều khiển bàn phím và khung chat thu gọn ở 1440, 390 và 320 px.
- Workers AI và Telegram được giả lập cho kiểm thử tự động. Xác nhận gói Cloudflare, hạn mức hiện có, chất lượng model trên tài khoản đích và webhook đang đăng ký là bước kiểm duyệt phát hành. Xem [README.md](../README.md#hta-ai-assistant).
