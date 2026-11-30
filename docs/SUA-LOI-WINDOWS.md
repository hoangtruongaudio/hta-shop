# Bản sửa khởi chạy V4.1 · 23/11/2026

## Nếu đang bị `write EOF`

Phần build của bản V4 đã chạy xong, lỗi xuất hiện khi khởi động Wrangler/workerd để tạo dữ liệu hoặc chạy web trên máy. Dòng lỗi này chưa đủ kết luận chính xác nguyên nhân trên từng máy. Bản V4.1 bổ sung máy chủ Node.js và SQLite cục bộ, dùng chung phần tính tiền, lưu đơn và gửi Telegram với bản hosting.

### Đang có thư mục V4

1. Đóng cửa sổ đang báo lỗi.
2. Giải nén `SUA-LOI-WRITE-EOF-WINDOWS.zip` **vào đúng thư mục chứa `CHAY-WEB.bat`**, chọn thay thế các file khi được hỏi. Không tạo thêm thư mục lồng bên trong.
3. Bấm đúp `CHAY-WEB.bat`. Website mở ở địa chỉ Local trong cửa sổ, mặc định `http://127.0.0.1:5173/`.

Bản vá không chứa `.dev.vars`, `.env`, ảnh hay dữ liệu khách. Nó giữ cấu hình Telegram và nội dung sản phẩm bạn đã sửa. Không xóa `node_modules`, không cần cài lại npm để chạy chế độ này.

### Nếu tải gói đầy đủ mới

Giải nén gói đầy đủ, bấm `CHAY-WEB.bat`. Chỉ cần Node.js từ 22.13 trở lên, khuyến nghị Node.js 24 đang có trên máy bạn. Không cần `npm install`, Wrangler hoặc tài khoản Cloudflare để xem web và đặt đơn cục bộ.

Trong VS Code vẫn dùng được:

```sh
npm run setup
npm run dev
```

Giữ cửa sổ chạy web mở; nhấn Ctrl+C để dừng. Nếu cổng 5173 bận, máy chủ chọn một trong các cổng kế tiếp và in địa chỉ chính xác. Khi sửa JSON sản phẩm, dừng và chạy lại để giá ở giao diện và máy chủ cùng cập nhật.

## Dữ liệu và Telegram

- Dữ liệu chạy bằng Node nằm trong `.data/orders.sqlite`. Khởi động lại hoặc chạy setup không xóa đơn cũ.
- `.dev.vars` được giữ nguyên; chỉ tạo từ mẫu khi chưa tồn tại.
- Đặt `ORDER_TEST_MODE=true` để gửi đơn thử mà không gửi Telegram; đặt `false` và điền Token/Chat ID để nhận thông báo thật.
- Dữ liệu D1 cũ trong `.wrangler/state` được giữ lại riêng và chưa tự chuyển sang SQLite mới. Nếu từng nhận đơn thật ở chế độ cũ, hãy giữ bản sao thư mục đó trước khi chuyển.
- URL localhost chỉ xem trên máy đang chạy. Bản hosting tiếp tục dùng Worker/D1; gói sửa máy Windows không tự mở công khai website.

## Kiểm tra bản sửa

Đã kiểm tra trên Node.js 24 trong môi trường Linux: máy chủ phục vụ giao diện/ảnh/JSON, tạo cơ sở dữ liệu, đặt đơn qua HTTP, tính giá ở server, chống gửi trùng, giới hạn nội dung, bảo vệ file cấu hình, giữ dữ liệu sau khi mở lại và gửi Telegram giả lập. Chưa chạy trực tiếp file BAT trên máy Windows của bạn, và chưa gửi thông báo Telegram thật vì chưa có thông tin bot.

Tham khảo: [yêu cầu hệ thống Wrangler](https://developers.cloudflare.com/workers/wrangler/install-and-update/), [SQLite trong Node.js 24](https://nodejs.org/download/release/v24.20.0/docs/api/sqlite.html).
