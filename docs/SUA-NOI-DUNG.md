> V5: tên/giá/mô tả có thể sửa ở `/quan-tri`; các trường đã lưu ở đó ưu tiên hơn JSON. PNG gốc nằm ở `design/originals/products/`, web dùng `product.webp`, `motion.webp`, và `lifestyle-1536.webp` (có thêm cỡ 640/1024). Khung HTML đã chuyển sang `templates/storefront.html`.

# Sửa sản phẩm, ảnh và chuyển động

## Bộ ảnh Air hiện tại

Ảnh khách gửi đã được gắn theo thứ tự: AP3 → **Air 3**, AP2 → **Air 2**, AP4 ANC → **Air 4 ANC**. Mã hàng và URL cũ được giữ để giỏ hàng và liên kết đã lưu tiếp tục hoạt động.

Ảnh nguyên bản nằm tại `design/originals/products/ap3/submitted.png`, `ap2/submitted.png`, `ap4/submitted.png`. Website dùng `product-air.webp` và atlas `motion-air.webp` trong thư mục sản phẩm tương ứng; các đường dẫn này được khai báo trong JSON. Atlas giữ riêng hộp mở, tai trái và tai phải để chuyển động độc lập.

Để tạo lại các lớp từ đúng bộ ảnh này, cài Pillow rồi chạy `python scripts/prepare-air-assets.py`. Nếu thay bằng ảnh có bố cục khác, cập nhật vùng cắt trong script và `motion.frontCut` trong JSON; không dùng vùng cắt cũ cho ảnh mới khác bố cục.

## Sửa giá / chữ

Mở `public/data/products.json`. Tìm sản phẩm theo `id`: `pro2-anc`, `ap4-anc`, `ap3`, `ap2`, `pro2`.

- `name`: tên đầy đủ; `shortName`: tên ngắn trên vòng trưng bày.
- `price`: giá bằng đồng, viết số nguyên không dấu chấm. Ví dụ `269000`.
- `tagline`, `description`: câu giới thiệu và mô tả ngắn cạnh sản phẩm.
- `features`: mỗi dòng gồm mã biểu tượng, tiêu đề và mô tả.
- `specs`: các cặp tên thông số / giá trị.
- `details.headline`: các dòng tiêu đề lớn trên ảnh; `details.intro`: đoạn mô tả bên dưới.
- `details.highlights`: ba thông tin nổi bật, gồm `value` và `label`.
- `details.designTitle`, `designText`: nội dung phần thiết kế.
- `details.connectionSteps`: hướng dẫn kết nối từng bước.
- `details.faqs`: câu hỏi và câu trả lời theo đúng phiên bản.

Giữ dấu phẩy, dấu ngoặc và dấu nháy kép theo cấu trúc JSON. VS Code sẽ báo vị trí sai cú pháp. Sau khi sửa chạy `npm run check` và tải lại trang; nếu đang build bản chạy thật hãy build/triển khai lại để máy chủ tính theo giá mới. Không sửa riêng chữ giá trong HTML vì tổng tiền được tính từ JSON ở máy chủ.

**Lưu ý dữ liệu:** Pro Gen 2 bản thường không có ANC/xuyên âm. Pro Gen 2 ANC và AP4 ANC có hai chế độ này. Thông số của AP3/AP2 cần xác minh theo đúng lô hàng; không sao chép thông số Apple chính hãng sang sản phẩm khác.

## Thay ảnh mô tả chuyên nghiệp

Mỗi dòng có thư mục tại `public/assets/products/`: `pro2`, `ap4`, `ap3`, `ap2`. Hai phiên bản Pro Gen 2 đang dùng chung hình thiết kế; có thể tạo thư mục riêng và đổi đường dẫn nếu hình khác nhau.

| File | Công dụng | Chuẩn ảnh đề xuất |
| --- | --- | --- |
| `product.png` | Ảnh sản phẩm tách nền trong mô tả / giỏ hàng | PNG hoặc WebP có nền trong suốt, sản phẩm không bị cắt |
| `lifestyle.png` | Ảnh bối cảnh lớn dưới phần đầu | 1536×1024 hoặc lớn hơn, ảnh ngang, để trống bên trái cho tiêu đề |
| `motion.png` | Các bộ phận chuyển động độc lập | Atlas PNG 2×2 có nền trong suốt; xem mục dưới |

Có thể ghi đè file cùng tên để giữ đường dẫn. Nếu đổi tên/định dạng, sửa cả `image`, `motion.atlas`, `media.product`, `media.lifestyle`, `media.gallery[].src` trong JSON tương ứng. Giữ ảnh sắc nét, không chèn đoạn chữ dài vào ảnh; chữ hiển thị bằng HTML sẽ rõ hơn trên điện thoại và sửa được sau này.

Để thêm ảnh gallery, thêm một mục gồm `src` và `alt` vào `media.gallery`. `alt` là mô tả ngắn nội dung ảnh. Có thể dùng ảnh thật đã chụp cho phần mô tả mà không cần làm lại chuyển động.

## Chuẩn ảnh để tai nghe bay khỏi hộp

Một ảnh chụp nguyên bộ chỉ cho phép di chuyển cả cụm. Để hai tai nghe bay lên độc lập như bản hiện tại, cần ba phần tách nền: **hộp mở rỗng, tai trái, tai phải**. Phần lòng hộp phải được hoàn thiện để sau khi tai bay lên không còn hình tai cũ trong hộp.

Atlas `motion.png` được chia thành bốn ô bằng nhau:

| Vị trí | Nội dung |
| --- | --- |
| Trên trái | Hộp mở rỗng |
| Trên phải | Tai trái tách riêng |
| Dưới trái | Tai phải tách riêng |
| Dưới phải | Để trống |

Mỗi phần có cùng góc chụp, ánh sáng, màu và tỉ lệ. Đặt giữa từng ô, chừa lề an toàn; toàn bộ atlas nên từ 2048×2048 px, định dạng PNG RGBA thật. Các atlas có sẵn là mẫu vị trí để bạn so khớp. Đừng ghép nền trắng vào atlas vì lớp trắng sẽ che bộ phận khác.

Trong `motion`, `model` chọn kiểu hình (`pro2`, `ap4`, `ap3`, `ap2`); `frontCut` quy định phần mặt trước hộp che thân tai khi còn trong hộp. Nếu thay sang thiết kế hộp khác hẳn, cần chỉnh vị trí/tỉ lệ các lớp trong `public/css/motion.css`. Biên độ nâng, nghiêng, độ trễ nằm trong `public/js/showroom.js`.

Đây là hiệu ứng chiều sâu bằng nhiều lớp ảnh và phối cảnh CSS; ảnh không tự sinh ra mặt sau khi xoay nhiều. Chỉ nghiêng nhẹ để giữ cảm giác thật. Muốn xoay 360° tự do cần mô hình 3D GLB riêng.

Khi chụp ảnh thật, dùng ánh sáng mềm cố định, máy cố định, chụp một ảnh nguyên bộ và các ảnh hộp mở rỗng / tai trái / tai phải cùng góc. Chụp rõ nét từ 2000 px trở lên, tránh phản chiếu gắt, không cắt mép. Có thể gửi các ảnh đó để tách nền và chuẩn bị đúng bộ lớp.

## Đổi thông tin shop / màu giao diện

Sửa `public/data/store.json` cho số điện thoại, email, địa chỉ và `demoPricing`. Nội dung chân trang/nhãn thương hiệu tĩnh sửa trong `templates/storefront.html`. Các biến màu ở đầu `public/css/base.css`; phần mô tả và giỏ hàng có file CSS riêng để dễ chỉnh.

Giữ `id` sản phẩm ổn định để giỏ hàng đã lưu và mã hàng trong đơn cũ không bị nhầm. Muốn thêm mẫu mới, sao chép một mục JSON, dùng `id` mới và điền đủ ảnh, thông số, chi tiết, FAQ; giao diện tự tạo thêm mục trong vòng trưng bày.

## Trang sản phẩm trên điện thoại

- `public/css/product-mobile.css`: khoảng cách, ảnh đầy đủ, thư viện vuốt ngang và các nút mua hàng trên điện thoại.
- `public/js/product-details.js`: mô tả, hướng dẫn kết nối bấm mở và thư viện ảnh.
- `public/data/products.json`: nội dung thông số. Những mục pin/mic chưa có số liệu được ghi rõ để khách hỏi shop; chỉ thay khi có thông tin thực tế của phiên bản đang bán.
- Ảnh/video thật vẫn chỉnh trong Quản trị hoặc các trường `realPhoto` và `videoUrl` của sản phẩm.

## Nội dung giúp khách chọn mua (V11)

Trong JSON, `purchaseGuide.fit` mô tả nhu cầu phù hợp, `purchaseGuide.reasons` là các lợi ích và `purchaseGuide.consider` nêu điểm cần cân nhắc. Phần này được hiển thị trước ảnh mô tả; sửa cách trình bày trong `public/css/product-mobile.css`. Không thêm đánh giá, số đơn, mức giảm giá hoặc thông số chưa được xác nhận. Giá minh họa vẫn giữ cho tới khi shop chốt giá bán.

## Popup, hiển thị pin, mic và bảng so sánh (V12)

Minh họa popup và đàm thoại dựng bằng HTML/CSS tại `public/js/product-details.js` và `public/css/product-mobile.css`; mức pin trên hình là ví dụ. Bảng so sánh có nút cuộn trái/phải, lời nhắc vuốt và tự cập nhật trạng thái ở `server/pages.mjs`, `public/js/enhancements.js`. Kiểm tra popup theo điện thoại/hệ điều hành và phiên bản tai nghe; dùng video thử mic thực tế khi shop cung cấp, không suy ra chất lượng thu âm từ hình minh họa.

## V13 — Chọn mẫu và thông tin trước khi mua

- Gợi ý chọn nhanh trong `server/pages.mjs`: kiểu đeo có nút + ANC, kiểu đeo mở + ANC, mẫu đang nhận có giá thấp nhất. Tên/giá/trạng thái lấy từ danh mục hiện hành, không ghi cứng giá khuyến nghị.
- `public/js/product-details.js`: popup, mic và pin xuất hiện đầu phần mô tả. Hai nút dưới mô tả ngắn cuộn đến đúng nội dung. Thông tin pin dùng lại trường thông số sản phẩm, không tự suy ra giờ sử dụng.
- Ảnh thực tế `realPhoto` và video `videoUrl` đã có trong quản trị sẽ hiện ngay sau khối tiện ích khi được điền. Chỉ dùng ảnh/video thật đúng mẫu; chưa có nội dung thì không hiện khối trống hay bằng chứng giả.
- Vẫn giữ giá minh họa cho đến khi chủ shop xác nhận giá thật trong quản trị; chưa xác minh pin/mic thì cần kiểm tra thực tế trước khi thay mô tả. Không biến hình popup ví dụ thành ảnh kiểm thử thực tế.
- `public/css/product-mobile.css`: lời nhắc kéo ngang và cuộn xuống nằm trong luồng bố cục; giữ chuyển động nhấc tai nghe và nút xem lại. Giá/nút đặt hàng cố định vẫn hoạt động khi cuộn.
