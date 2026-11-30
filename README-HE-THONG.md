# HOÀNG TRƯỜNG AUDIO · Showroom V5

Website bán tai nghe để chỉnh sửa lâu dài bằng VS Code. Giữ vòng trưng bày, chuyển cảnh phóng to sang bên và hai tai nghe nhấc khỏi hộp. V5 bổ sung font tiếng Việt tự lưu, bảng so sánh 5 mẫu, mua nhanh trên điện thoại, quản trị, tra cứu đơn, cấu hình Telegram và URL sản phẩm riêng.

## Mở trên Windows

1. Cài Node.js từ 22.13 trở lên (Node 24 phù hợp).
2. Giải nén toàn bộ dự án vào một thư mục riêng.
3. Bấm đúp **CHAY-WEB.bat**. Giữ cửa sổ chạy web mở.

Không cần `npm install`, build hay Wrangler để chạy bản cục bộ. Nếu dùng terminal VS Code:

```sh
npm run setup
npm run dev
```

Mở địa chỉ Local hiện trong terminal, thường `http://127.0.0.1:5173/`. Mở `HOANG-TRUONG-AUDIO.code-workspace` để chỉnh sửa bằng VS Code. Không mở HTML trực tiếp hoặc dùng Live Server: các trang, quản trị và đặt đơn cần máy chủ.

## Quản trị cửa hàng

Mở đường dẫn **/quan-tri** trên web đang chạy.

- **Bản cục bộ:** mật khẩu riêng được tạo khi khởi chạy, trong `.data/MAT-KHAU-QUAN-TRI.txt`. Không có mật khẩu mặc định dùng chung. Máy chủ chỉ nghe ở localhost.
- **Bản Sites:** dùng đăng nhập ChatGPT của chủ shop; máy chủ kiểm tra tài khoản trong `HTA_ADMIN_EMAIL`. Đăng nhập khách không được xem dữ liệu đơn.
- **Đơn hàng:** tìm theo mã/SĐT/tên, lọc trạng thái, mở chi tiết, gọi hoặc mở Zalo khách, cập nhật tiến độ, xem trạng thái Telegram và gửi lại. CSV xuất đúng trang đang lọc, tối đa 25 đơn, để thao tác trên điện thoại dễ hơn.
- **Sản phẩm:** sửa tên, giá, câu giới thiệu, mô tả; bật/tắt nhận đơn cho từng mẫu; điền đường dẫn ảnh thật/video MP4.
- **Cấu hình shop:** sửa SĐT, email, địa chỉ và nhãn giá minh họa. Chỉ tắt giá minh họa khi đã chốt giá tất cả mẫu.
- **Telegram:** nhập Bot Token/Chat ID ở mục cấu hình. Máy chủ kiểm tra bot và cuộc trò chuyện rồi lưu Token được mã hóa; nút lưu không gửi tin thử. Cấu hình qua giao diện được ưu tiên hơn biến môi trường Telegram.

Đơn có các trạng thái: Mới tiếp nhận → Đã xác nhận → Đang chuẩn bị → Đã bàn giao vận chuyển → Hoàn tất; có thể chuyển Đã hủy. Trạng thái do shop cập nhật, không phải theo dõi tự động từ hãng vận chuyển. Khách tra cứu ở **/tra-cuu**, bằng mã đơn cùng SĐT; kết quả không lộ địa chỉ/ghi chú.

Khi gửi đơn, server tính lại giá và kiểm tra mẫu còn nhận đơn. Nếu giá đổi sau khi khách mở web, form yêu cầu kiểm tra tổng tiền mới và xác nhận lại trước khi lưu. Hệ thống lưu đơn trước khi báo Telegram, giữ mã yêu cầu để chống gửi trùng.

## Telegram và tự thử lại

Xem `docs/KET-NOI-TELEGRAM.md`. Có thể nhập cấu hình ở trang quản trị hoặc `.dev.vars` (tạo từ `.env.example`). Khách không cần tài khoản Telegram. Thông báo chứa SĐT để shop chủ động gọi/nhắn; hệ thống không suy ra Telegram Chat ID khách từ SĐT.

Trên máy: hàng đợi kiểm tra mỗi 30 giây khi cửa sổ web đang chạy. Thông báo lỗi được đợi lâu dần giữa các lần gửi, tối đa 5 lần; chủ shop có thể gửi lại thủ công khi sửa cấu hình. Tắt máy thì tiến trình dừng, đơn và hàng đợi vẫn được lưu.

Trên Sites: xem `docs/AUTOMATIC-RETRY.md` về tác vụ nền liên kết Site riêng tư. Không mặc định coi lịch đã hoạt động chỉ vì đã có mã nguồn. Kiểm tra trạng thái lịch trong ChatGPT và bản ghi chạy cuối trước khi dựa vào thông báo tự động.

Chưa có Token/Chat ID thật trong gói mã nguồn. Khi thiếu cấu hình, web không báo đặt hàng thành công giả. Bật `ORDER_TEST_MODE=true` trong `.dev.vars` để thử; đơn thử có ghi rõ và không gửi Telegram. Khi bán thực tế, đổi về `false` và thử một đơn do shop kiểm soát.

## Thay nội dung bằng VS Code

| Nội dung | Đường dẫn |
| --- | --- |
| Dữ liệu mặc định, thông số, FAQ | `public/data/products.json` |
| Thông tin shop mặc định | `public/data/store.json` |
| Khung giao diện, header, form | `templates/storefront.html` |
| Chữ, bố cục mobile, bảng so sánh | `public/css/upgrade.css` |
| Bố cục gốc / các lớp chuyển động | `public/css/base.css`, `public/css/motion.css` |
| Chuyển cảnh vòng xoay | `public/js/showroom.js` |
| Nội dung mô tả bằng hình ảnh | `public/js/product-details.js`, `public/css/product-details.css` |
| Giỏ hàng, đặt đơn | `public/js/shop.js`, `public/css/shop.css` |
| Trang quản trị | `public/admin.html`, `public/js/admin.js`, `public/css/admin.css` |
| Chính sách, SEO và so sánh | `server/pages.mjs` |
| Xác thực / quản lý đơn / Telegram | `server/api.mjs`, `server/orders.mjs`, `server/operations.mjs` |
| Ảnh WebP đang sử dụng | `public/assets/products/` |
| Ảnh PNG gốc để chỉnh sửa | `design/originals/products/` |

**Dữ liệu đã lưu ở quản trị được ưu tiên hơn JSON mặc định.** Nếu đã sửa giá hoặc mô tả bằng quản trị, tiếp tục sửa tại đó; sửa riêng JSON không ghi đè các trường đã được quản trị lưu. Các phần thông số/FAQ chưa có trong trình quản trị vẫn lấy từ JSON. Sau khi sửa JSON, khởi động lại máy chủ và tải lại trang.

Thêm ảnh thật: chép ảnh vào `public/assets/real/`, điền đường dẫn `/assets/real/ten-anh.webp` trong quản trị. Video tương tự hoặc URL HTTPS trực tiếp đến MP4. Không dùng link trang YouTube/Facebook thay cho URL file. Ảnh thật/video sẽ xuất hiện ở phần mô tả của mẫu đó. Để thay lớp chuyển động, cần atlas tách hộp và hai tai theo tài liệu trong `docs/SUA-NOI-DUNG.md`; một ảnh nguyên khối không thể tự tách bay tai chính xác.

## Nâng cấp và giữ dữ liệu

Dừng bản cũ trước. Sao lưu **toàn bộ thư mục `.data`**, cùng `.dev.vars` nếu có. Khi thay mã nguồn bằng V5, giữ nguyên hoặc chép lại `.data` vào cùng gốc dự án rồi chạy `CHAY-WEB.bat`. Migration tự thêm bảng/cột mới, giữ đơn cũ. Không sửa/xóa file migration đã dùng.

Thư mục `.data` chứa cơ sở dữ liệu, khóa mã hóa và mật khẩu quản trị. Không chỉ chép riêng SQLite khi đã cấu hình Telegram qua giao diện: cần cả khóa để giải mã. Không chia sẻ `.data` cho khách hoặc đưa lên GitHub. Dữ liệu cục bộ và D1 trên hosting là hai nguồn riêng, không tự đồng bộ. Giữ `.wrangler/state` riêng nếu cần dữ liệu D1 cục bộ từ bản cũ.

## Hosting và SEO

URL mỗi mẫu có dạng `/san-pham/pro2-anc`, HTML/tiêu đề/mô tả riêng, canonical, Open Graph, Twitter và Product JSON-LD. Giá minh họa không được xuất thành Offer. Có `/robots.txt` và `/sitemap.xml`.

Bản trực tuyến hiện giữ quyền xem riêng cho chủ shop. Chỉ bật `HTA_PUBLIC_INDEXING=true` khi đã chủ động mở Site cho khách và tắt giá minh họa. Thay quyền truy cập là thao tác riêng, không tự mở công khai khi nâng cấp. Chưa thể khẳng định được Google lập chỉ mục hoặc hiển thị kết quả nâng cao chỉ từ việc thêm schema.

Các khóa hosting: `HTA_ADMIN_EMAIL`, `HTA_SETTINGS_KEY`, tùy chọn `HTA_SITE_URL`; `HTA_PRIVATE_UPDATER=true` chỉ dùng trong Site đã xác nhận riêng tư. Trước khi đổi đối tượng xem sang công khai, tắt updater riêng tư và lịch tương ứng, rồi thiết lập tác vụ nền có xác thực riêng. Không đặt bí mật trong `public/`, Git hoặc `.openai/hosting.json`.

Hosting cần frontend + backend Worker/D1. GitHub Pages chỉ phục vụ tĩnh nên không chạy được đặt đơn/quản trị của gói này. Để build hosting cần `npm install`, rồi `npm run build`; bản chạy Windows thông thường không cần bước đó.

## Kiểm tra

```sh
npm run check
npm test
npm run build
```

Kiểm tra tự động dùng SQLite và Telegram giả lập. Kiểm tra khởi chạy có bản sạch không `node_modules` và đường dẫn có dấu/khoảng trắng. Chưa chạy trực tiếp trên Windows, Safari/iPhone thật, 4G hoặc Lighthouse. Xem `docs/NANG-CAP-V5.md` để biết phạm vi đã cải thiện và phần còn cần ảnh/giá thật của shop.
