# Hướng dẫn làm việc với HTA Shop

- Bắt đầu với [PROGRESS.md](PROGRESS.md), [PROJECT_MAP.md](PROJECT_MAP.md) và `git status --short`. Đọc từng phần [ARCHITECTURE.md](ARCHITECTURE.md) hoặc [DECISIONS.md](DECISIONS.md) khi liên quan đến thay đổi.
- Tìm đúng điểm vào bằng `rg` và kiểm tra `git diff`. Dùng [README.md](README.md) để chạy máy chủ và bộ kiểm thử.
- Giữ tương thích luồng đặt hàng Node/SQLite và Worker/D1. Thêm migration mới, giữ nguyên nội dung migration đã sử dụng.
- Dùng D1 cục bộ, đơn thử và adapter Telegram/AI giả lập khi kiểm thử. Đặt bí mật môi trường trong Cloudflare Secrets hoặc tệp cục bộ đã được Git bỏ qua.
- Xem [.ai/TASK.md](.ai/TASK.md) và [.ai/RESULT.md](.ai/RESULT.md) để tiếp tục hạng mục chatbot.
