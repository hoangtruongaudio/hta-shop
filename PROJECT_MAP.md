# Sơ đồ mã nguồn

| Cần tìm | Điểm vào |
|---|---|
| Trang showroom, trang sản phẩm và hiệu ứng | `templates/storefront.html`, `public/js/showroom.js`, `public/css/motion.css` |
| Giao diện sản phẩm và giỏ hàng | `public/js/product-details.js`, `public/js/shop.js`, `public/css/shop.css` |
| Danh mục công khai và giá hiệu lực | `public/data/` là mặc định, `server/settings.mjs#getCatalog` áp dụng thay đổi quản trị từ D1/SQLite |
| Chính sách và tra cứu | `server/pages.mjs`, `server/order-tracking.mjs` |
| API đơn hàng và Telegram | `server/api.mjs`, `server/orders.mjs`, `server/d1-orders.mjs`, `server/operations.mjs` |
| Website Cloudflare riêng | `cloudflare/worker.mjs`, `cloudflare/wrangler.jsonc`, `cloudflare/admin.html` |
| Bản Node/SQLite | `scripts/local-server.mjs`, `server/local-database.mjs`, `public/admin.html` |
| Widget và quản trị hội thoại | `public/js/chatbot.js`, `public/js/admin-chatbot.js`, CSS cùng tên trong `public/css/` |
| API hội thoại, tư vấn và chuyển nhân viên | `server/chatbot.mjs`, `server/chatbot-advice.mjs`, `server/chatbot-store.mjs`, `server/chatbot-telegram.mjs` |
| Mô hình dữ liệu và kiểm thử | `db/schema.ts`, `drizzle/`, `tests/` |
