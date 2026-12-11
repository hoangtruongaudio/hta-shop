# HOÀNG TRƯỜNG AUDIO — V15 / VS CODE

Bản xuất từ mã nguồn V15 đã triển khai. Nội dung website và chuyển động giống bản V15; dữ liệu đơn, mật khẩu và cấu hình Telegram của Site không nằm trong gói.

## Mở trên Windows
1. Giải nén toàn bộ ZIP vào một thư mục, ví dụ D:\HOANG-TRUONG-AUDIO-V15. Không chạy ngay trong ZIP.
2. Cài Node.js 22.13 trở lên (khuyến nghị Node.js 24).
3. Bấm CHAY-WEB.bat. Giữ cửa sổ lệnh để website hoạt động. Trình duyệt tự mở; nếu không, mở địa chỉ Local hiện trong cửa sổ.
4. Để sửa mã: mở HOANG-TRUONG-AUDIO.code-workspace bằng VS Code.

Không cần npm install, Wrangler hay Cloudflare để chạy bản trên máy.
Có thể dùng Terminal trong VS Code:

    npm run setup
    npm run dev

Dừng bằng Ctrl+C. Không dùng Live Server cho website này vì có API và cơ sở dữ liệu Node.

## Sửa nội dung
- public/data/products.json: tên, giá, mô tả, thông số, FAQ và đường dẫn ảnh từng mẫu.
- public/data/store.json: thông tin shop và chế độ giá minh họa.
- public/assets/products/: ảnh sản phẩm. Muốn giữ chuyển động tai nghe rời hộp, giữ atlas motion và cấu hình motion; không thay atlas bằng một ảnh phẳng.
- public/css/product-mobile.css: bố cục mobile.
- public/js/product-details.js: phần mô tả, minh họa popup, mic và pin.
- templates/storefront.html: khung giao diện.
- docs/V15-NANG-CAP-NOI-DUNG.md: nội dung cần bổ sung và tiêu chuẩn tư liệu thật.

Sau khi sửa JSON, khởi động lại máy chủ rồi tải lại trang. Chỉnh CSS/JS thì tải lại trang (Ctrl+F5 nếu đang thấy bản cũ).

## Quản trị
Mở /quan-tri ở địa chỉ Local. Mật khẩu riêng được tạo trong .data/MAT-KHAU-QUAN-TRI.txt khi chạy lần đầu.
Có thể sửa giá, tên, trạng thái bán, ảnh thật, video, ảnh popup, đường dẫn bản thu mic, ghi chú thử mic và kết quả đo pin.
Kết quả pin cần điều kiện + ngày đo. Bản thu mic cần ghi chú điện thoại/môi trường. Chưa có dữ liệu thật thì để trống.

Lưu ý: chỉnh trong quản trị ghi vào cơ sở dữ liệu cục bộ và có thể ghi đè giá trị từ JSON. Khi một giá trị JSON không hiện, kiểm tra giá trị đã lưu trong quản trị trước.

## Telegram và dữ liệu
Cơ sở dữ liệu trên máy tách biệt hoàn toàn với Site online. Khi chạy lần đầu có thể ở chế độ thử; kiểm tra thông báo trong quản trị.
Điền Bot Token/Chat ID trong quản trị để dùng Telegram trên máy. Không đưa token vào public/ hay chia sẻ thư mục .data hoặc .dev.vars.
Không dùng đơn khách thật để thử giao diện.

## Kiểm tra
    npm run check
    npm test

Các lệnh dev:framework / build dành cho quy trình framework nâng cao, cần cài dependency. Hướng dẫn kỹ thuật gốc nằm ở README-HE-THONG.md.

## Giới hạn
Gói xuất dùng giá/nội dung mặc định từ mã nguồn. Nếu đã sửa giá hoặc tư liệu trong quản trị Site online, bạn cần nhập lại vào bản trên máy. Bản này không sao chép cơ sở dữ liệu khách hàng hoặc cấu hình bí mật của Site.

## Giá sale và video (mới)
Đọc docs/V15-GIA-SALE-VIDEO.md. Giá gốc originalPrice và giá bán price đã đặt theo yêu cầu chủ shop, giảm 46–48%. Video để videoUrl rỗng sẽ hiện khung trống. Miễn phí vận chuyển: public/data/store.json → freeShipping.

## HTA AI Assistant

Khung chat hỗ trợ chọn mẫu theo ngân sách, xem giá và tình trạng nhận đơn, mở giỏ, tra cứu và gửi yêu cầu cho nhân viên. Trang `/quan-tri` có mục **Hội thoại HTA AI Assistant** để xem, trả lời, tiếp quản, chỉnh FAQ và theo dõi lượt gọi AI. Mục **Xóa chat** trong widget xóa lịch sử phiên trên máy chủ. Kéo avatar nhân viên để đổi vị trí hoặc bấm để mở chat. Khi avatar có tiêu điểm, dùng phím mũi tên để di chuyển và phím Home để đưa về góc dưới bên phải.

Thử cục bộ bằng `npm run setup`, `npm run dev`, `npm test` và `npm run check`. Trên bản Worker dùng Wrangler ở thư mục `cloudflare/`. Áp dụng migration bằng `npx wrangler d1 migrations apply DB --local`, rồi chạy `npx wrangler dev --local --var ORDER_TEST_MODE:true`. Dùng cùng thư mục trạng thái Wrangler cho hai lệnh.

Khi chủ shop phê duyệt phát hành, kiểm tra lịch sử migration của D1 đang chạy và áp dụng migration hội thoại trước khi đưa Worker mới vào sử dụng. Dùng `HTA_SITE_URL` cho URL chính thức để Cron gửi lại thông báo hội thoại. Bot hiện tại tiếp tục dùng cấu hình Telegram đang lưu. AI mặc định tắt. Chỉ bật `HTA_CHAT_AI_ALLOWED` và công tắc AI trong quản trị sau khi xác nhận tài khoản và hạn mức miễn phí.

Phản hồi từ Telegram là tùy chọn. Kiểm tra webhook hiện tại bằng `getWebhookInfo` và phối hợp với mọi dịch vụ đang dùng bot trước khi nối `/api/chat/telegram`. Dùng giá trị `HTA_CHAT_WEBHOOK_SECRET` trong Cloudflare Secrets làm `secret_token` Telegram, rồi giới hạn người trả lời bằng danh sách Telegram user ID trong `HTA_CHAT_TELEGRAM_ADMIN_IDS`. Nhân viên trả lời đúng tin thông báo hội thoại để đồng bộ về website.

Tham khảo [PROJECT_MAP.md](PROJECT_MAP.md) và [ARCHITECTURE.md](ARCHITECTURE.md).
