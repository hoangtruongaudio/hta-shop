# Quyết định triển khai chatbot

- **Tồn kho.** Dùng trạng thái nhận đơn của danh mục. Hiển thị số lượng khi hệ thống có nguồn tồn kho định lượng được quản lý.
- **AI.** Mô hình Workers AI `@cf/google/gemma-4-26b-a4b-it` được phép chọn một câu trả lời hoặc một mục công khai đã duyệt. Máy chủ dựng nội dung khách nhận từ danh mục và chính sách. Mô hình không nhận quyền thao tác hoặc dữ liệu xác minh. AI mặc định tắt trong cấu hình Worker và quản trị. [Mô hình](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/) · [Giấy phép](https://ai.google.dev/gemma/docs/gemma_4_license)
- **Ngân sách.** Tối đa 200 lượt thử AI mỗi ngày UTC, một lần gọi cho mỗi câu cần phân loại, ngữ cảnh lọc kích thước nhỏ, đầu ra tối đa 240 token. Khi AI không khả dụng, ứng dụng tiếp tục bằng kịch bản hoặc chuyển nhân viên. Xác minh gói Cloudflare, hạn mức còn lại và chất lượng model trước khi bật. [Hạn mức](https://developers.cloudflare.com/workers-ai/platform/pricing/)
- **Ghi nhận chuyển đổi.** Đếm duy nhất các đơn thật nhận thành công có phiên chatbot đã tương tác. Chỉ số mô tả đơn được hỗ trợ và không suy ra quan hệ nhân quả. Đơn thử không tính vào chỉ số.
- **Nhân viên và Telegram.** Quản trị website là kênh phản hồi chính. Chỉ cấu hình webhook sau khi xác nhận quyền bot và kiểm tra webhook đang hoạt động, vì một bot có một webhook và có thể đang phục vụ ứng dụng khác.
