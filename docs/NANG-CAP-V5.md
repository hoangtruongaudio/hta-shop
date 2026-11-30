# Các mục dưới 8 điểm đã cải thiện trong V5

Phạm vi dựa trên bản đánh giá V4.1 ngày 23/11/2026. Đây là bản ghi thay đổi và kiểm chứng, không phải điểm Lighthouse hoặc cam kết mọi hạng mục tự động đạt 8/10.

| Nhóm điểm cũ | Cải thiện |
| --- | --- |
| Bố cục 7,5 | Gọn phần ảnh/mô tả trên điện thoại; điều hướng Đặc điểm / Thông số / Hỏi đáp / Bảo hành; bảng so sánh đọc theo hàng. |
| Font 6,5 | Noto Sans có dấu tiếng Việt lưu cùng dự án, Noto Serif cho câu nhấn; tăng cỡ chữ phụ và tương phản. |
| Ảnh/nội dung 7,5 | WebP responsive, giữ lớp chuyển động trong suốt; thêm trường ảnh thật/video trong quản trị; phân biệt bản thường và ANC. Chưa có ảnh thật mới để đưa vào. |
| Điện thoại 7 | Thanh tên–giá–mua hiện ngay khi mở mẫu; sửa tên/nút ở 320px; tăng vùng chạm; đơn quản trị xếp thành thẻ trên điện thoại. |
| Giỏ hàng 7,5 | Giới hạn thời gian chờ, lỗi SĐT có aria-invalid; giữ yêu cầu khi thử lại; giá đổi phải xác nhận tổng mới trước khi lưu. |
| Tiện ích 5,5 | So sánh 5 mẫu, Zalo, tra cứu mã+SĐT; quản trị tìm/lọc/cập nhật đơn, xuất CSV và thử lại Telegram. |
| Tải trang 6 | 13.119.932 byte PNG chuyển thành 3.705.520 byte WebP, giảm 71,76% tổng kho ảnh kể cả ba cỡ lifestyle. Đây là dung lượng tài nguyên, không phải lượng tải đầu hay tốc độ mạng đo được. |
| Tiếp cận 6 | Tương phản chữ chính/phụ rõ hơn, viền focus, nút mua/số lượng/xóa cao ít nhất 44px; giảm chuyển động gắn với cả animation JS và CSS. |
| Tin cậy 5,5 | Trang bảo hành, đặt/giao/đổi trả, riêng tư; liên hệ lấy từ cấu hình; nhãn giá/ảnh minh họa tiếp tục rõ. Giá và bằng chứng thực tế cần shop cung cấp. |
| SEO 4 | URL thật, nội dung HTML ở server, canonical/OG/Twitter, Product schema, sitemap/robots. Mặc định chưa lập chỉ mục vì Site riêng và giá minh họa. |
| Chỉnh sửa 7,5 | Quản trị sản phẩm, giá, trạng thái nhận đơn và liên hệ; cấu hình Telegram được mã hóa; hướng dẫn vị trí mã nguồn và giữ dữ liệu khi nâng cấp. |

Nhận diện trắng–xanh và chuyển động hai tai nghe nâng khỏi hộp được giữ. PNG gốc được chuyển vào design/originals để chỉnh sửa sau này; tám WebP atlas/product có cùng 1254×1254 RGBA và pixel giải mã trùng hoàn toàn với PNG gốc. Font có giấy phép kèm dự án.

Chữ quan trọng sử dụng màu #506477 trên nền #f8fafc (5,85:1 theo phép tính sRGB; xem kiểm tra thực tế của phiên bản hiện tại). Màu trên ảnh/nền trong suốt vẫn cần kiểm tra theo từng vị trí; không khẳng định toàn bộ trang đã đạt chuẩn WCAG.

## Kiểm chứng

- Bộ kiểm tra server: 28 trường hợp về chuẩn hóa/tính tiền, lưu bền vững, chống trùng, hạn mức, auth/cookie, từ chối admin trái quyền/khác nguồn, mã hóa Token, kiểm tra cấu hình không gửi tin, quyền riêng tư tra cứu, đổi trạng thái, hàng đợi/backoff, CSV chống công thức, giá đổi yêu cầu xác nhận, và HTML/metadata.
- Bản Node sạch không cần node_modules vẫn khởi chạy; migration giữ dữ liệu; kiểm tra đường dẫn có dấu và khoảng trắng. Chưa chạy trực tiếp trên Windows.
- Browser QA dùng dữ liệu giả và Telegram không gửi thật. Kiểm tra các khung 320/360/390/768px và desktop; mở sản phẩm, giỏ/form, đơn thử, tra cứu, màn quản trị giả lập và trạng thái đơn.
- Không có Bot Token/Chat ID của shop nên chưa kiểm chứng tin nhắn Telegram thật. Giá vẫn là minh họa, ảnh vẫn là minh họa cho đến khi chủ shop thay.
- Chưa đo Lighthouse, Core Web Vitals, mạng 4G, Safari, iPhone/Android thật hay trình đọc màn hình. Chưa chấm lại toàn bộ điểm sau triển khai.
