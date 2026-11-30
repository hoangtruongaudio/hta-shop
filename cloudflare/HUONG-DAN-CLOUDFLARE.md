# HOÀNG TRƯỜNG AUDIO — Cloudflare cho V15

Bộ bổ sung cho repository hoangtruongaudio/hta-shop. Không thay giá, ảnh hoặc cơ sở dữ liệu Site cũ.
Database: hta-shop — 4d698c36-ecfd-48bc-ac2d-bcc0e04d304e.

## 1. Tải thêm lên GitHub
Giải nén ZIP. Kéo nguyên thư mục cloudflare vào trang Upload files ở thư mục gốc repository hta-shop. Commit changes. Không đưa file bên trong cloudflare ra ngoài cùng. Không upload node_modules, .dev.vars hoặc .data.
Bộ bổ sung không cần thay package.json ngoài gốc. Nó dùng mã server/, templates/, public/ và drizzle/ đã tải lên ở bản V15.

## 2. Tạo bảng D1
Mở Cloudflare → Storage & databases → D1 → hta-shop → Console.
Mở cloudflare/D1-TAO-BANG.sql trên máy bằng VS Code hoặc Notepad, copy toàn bộ SQL, dán vào Console rồi Execute.
File chỉ tạo bảng/index nếu chưa có; không chứa DROP/DELETE. Dành cho DB hta-shop mới, không nhập vào DB shop khác. Có thể Execute lại trên chính DB mới này.

## 3. Tạo Worker nối GitHub
Cloudflare → Compute → Workers & Pages → Create application → nhập repository GitHub (Import a repository / Connect GitHub tùy giao diện).
Cho phép đúng repository hoangtruongaudio/hta-shop.
- Tên Worker: hta-shop
- Production branch: main
- Root directory / Path: cloudflare
- Build command: để trống (không dùng npm run build của V15)
- Deploy command: npx wrangler deploy
- Preview deploy command nếu có: npx wrangler versions upload
- Build variable: NODE_VERSION = 22
Lưu và Deploy. Wrangler đọc cấu hình cloudflare/wrangler.jsonc: Worker riêng + assets từ ../public; không dùng Vinext hay cấu hình Sites.
Không thêm thẻ hoặc bật gói trả phí để làm các bước này.

## 4. Khóa quản trị (Secrets)
Worker hta-shop → Settings → Variables and Secrets → Add → chọn Secret:
- HTA_ADMIN_PASSWORD: mật khẩu riêng do bạn tự đặt, ít nhất 16 ký tự, nên 24 ký tự ngẫu nhiên.
- HTA_SETTINGS_KEY: chuỗi ngẫu nhiên riêng ít nhất 32 ký tự, nên 64 ký tự. Giữ cố định để giải mã cấu hình Telegram đã lưu.
Không gửi hai giá trị này cho người khác, không đưa vào GitHub. Save/Deploy để áp dụng.
Mở địa chỉ workers.dev được Cloudflare cấp → /quan-tri. Dùng mật khẩu HTA_ADMIN_PASSWORD để đăng nhập.
Không dùng đăng nhập ChatGPT, không dùng mật khẩu .data trên máy.

## 5. Telegram
Trong /quan-tri → Cấu hình shop → Telegram, nhập Bot Token và Chat ID của bạn. Lưu cấu hình sẽ xác minh bot, chưa gửi tin thử. Mật khẩu/Token chỉ điền trong trang quản trị HTTPS.
Khi chưa cấu hình Telegram, web vẫn xem được nhưng chưa nhận đơn thật. ORDER_TEST_MODE=false đã đặt sẵn. Không dùng đơn khách để kiểm thử.
Đơn hàng của Site cũ không tự chuyển sang DB mới. Nút Gửi lại thông báo lỗi trong quản trị dành cho hàng đợi mới của Worker; bộ này không có lịch gửi lại tự động.

## 6. Chỉnh giá/video
Tiếp tục sửa public/data/products.json và public/data/store.json ở gốc repository. videoUrl rỗng giữ khung video chờ. Sau khi commit vào main, Cloudflare tự triển khai nếu đã nối GitHub.
Nếu đã chỉnh danh mục qua /quan-tri, dữ liệu D1 đã lưu sẽ ưu tiên hơn JSON. Chỉnh lại qua quản trị khi cần; không xóa bảng orders.

## Kiểm tra đã thực hiện
Đóng gói ES Module cục bộ thành công; 6 kiểm tra cục bộ đạt: schema chạy lại không xóa dữ liệu, HTML sản phẩm/giá/freeship, chặn quản trị giả mạo/updater công khai, mật khẩu/cookie Secure/cross-origin, đơn thử trong DB bộ nhớ tính đúng giá và không gọi Telegram, giới hạn body/DB chưa cấu hình.
Chưa kiểm tra trực quan trình duyệt hoặc triển khai thật trên tài khoản Cloudflare của bạn. Phép kiểm tra Wrangler bị duyệt tự động chặn do có thể truyền mã nguồn; đã dùng đóng gói cục bộ không gửi mã nguồn thay thế.
