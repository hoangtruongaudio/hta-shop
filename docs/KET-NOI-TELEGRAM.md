> V5: có thể cấu hình trực tiếp ở `/quan-tri` → Cấu hình shop → Telegram. Cấu hình lưu ở quản trị được ưu tiên hơn `.dev.vars`. Hàng đợi, gửi lại và quản lý đơn xem README.md và docs/AUTOMATIC-RETRY.md.

# Nhận đơn về Telegram

Khách chọn tai nghe → điền tên/SĐT/địa chỉ → máy chủ kiểm tra và tính lại tiền → lưu SQLite cục bộ / D1 trên hosting → bot gửi thông báo cho chủ shop. Bạn sao chép số điện thoại trong tin nhắn để chủ động liên hệ xác nhận. Không thu tiền trực tuyến; phí vận chuyển xác nhận sau.

## 1. Tạo bot riêng

Mở Telegram, tìm tài khoản chính thức [@BotFather](https://t.me/BotFather), gửi `/newbot`, đặt tên hiển thị và username theo hướng dẫn. BotFather cấp Bot Token. Giữ mã này riêng; không gửi vào nhóm, ảnh chụp hoặc mã JavaScript phía khách hàng.

## 2. Cấu hình trên máy

Chạy `npm run setup` nếu chưa chạy. Mở file `.dev.vars` vừa tạo ở gốc dự án:

```dotenv
TELEGRAM_BOT_TOKEN=điền_token_do_BotFather_cấp
TELEGRAM_CHAT_ID=
TELEGRAM_MESSAGE_THREAD_ID=
ORDER_TEST_MODE=false
```

Mở cuộc trò chuyện với **bot bạn vừa tạo** rồi bấm Start hoặc gửi `/start`. Trong terminal của dự án chạy:

```sh
npm run telegram:chatid
```

Chép Chat ID đúng tên tài khoản của bạn vào `TELEGRAM_CHAT_ID`, lưu file. Công cụ chỉ đọc các chat đã nhắn cho bot; không in token hay nội dung tin nhắn. Chạy tiếp:

```sh
npm run telegram:check
```

Nếu thấy đúng tên bot và nơi nhận đơn, khởi động lại `npm run dev`. Lệnh kiểm tra chỉ gọi `getMe`/`getChat`, không gửi tin nhắn.

Đặt một đơn thử bằng tên/SĐT/địa chỉ do bạn kiểm soát, rồi kiểm tra Telegram có đủ thông tin. Sau khi thành công bạn có thể nhận đơn thật ở máy chủ đã triển khai. Chỉ tắt `demoPricing` sau khi cập nhật đúng giá bán.

## 3. Nhận vào nhóm hoặc chủ đề

Thêm bot vào nhóm nhận đơn. Gửi một lệnh như `/start@username_bot` trong nhóm rồi chạy lại lệnh lấy Chat ID. ID nhóm thường là số âm; giữ nguyên dấu trừ. Bot cần quyền gửi tin nhắn tại nhóm đó. Với chủ đề trong nhóm, điền thêm `TELEGRAM_MESSAGE_THREAD_ID`; dùng đúng ID chủ đề của nhóm, nếu không dùng thì để trống.

Không cần dùng bot của người khác để lấy ID. Nếu bot đã gắn webhook hoặc đang chạy một ứng dụng khác, `getUpdates` có thể không đọc được; dự án không xóa webhook. Hãy dùng bot riêng cho website để tránh ảnh hưởng hệ thống cũ.

## 4. Khi đưa lên hosting

File `.dev.vars` chỉ dành cho máy của bạn. Trên máy chủ đặt các **biến môi trường phía server** cùng tên: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `ORDER_TEST_MODE=false`, và ID chủ đề nếu có. Với ChatGPT Sites, đặt chúng trong cấu hình môi trường của Site. Đừng chép token vào `public/`, JSON sản phẩm, HTML hay `.openai/hosting.json`.

Triển khai cả Worker/API và D1. Công cụ triển khai Sites áp dụng migration từ `drizzle/`. Với hosting Cloudflare riêng, tạo D1, gắn binding `DB`, cấu hình database ID/migration và áp dụng migration trước khi bật nhận đơn. Không đăng riêng thư mục `public` rồi kỳ vọng gửi đơn hoạt động.

Website hiện có thể chỉ cho chủ sở hữu xem nếu chưa mở quyền truy cập. Kiểm tra quyền người xem trước khi gửi link cho khách; xuất mã nguồn không tự thay đổi quyền của bản Sites.

## Thông báo và liên hệ khách

Mỗi tin nhắn có mã đơn, thời gian Việt Nam, sản phẩm/số lượng, tiền hàng, tên, SĐT, địa chỉ, ghi chú và hai nút sao chép SĐT/mã đơn. Telegram không tự biết tài khoản Telegram của khách từ số điện thoại. Bạn có thể gọi hoặc dùng số đó để tìm liên hệ qua ứng dụng phù hợp, tùy cài đặt của khách. Muốn nhắn khách ngay trong Telegram cần khách chủ động mở bot để có Chat ID riêng; tính năng đó chưa nằm trong bản này.

## Xử lý lỗi

| Hiện tượng | Cách kiểm tra |
| --- | --- |
| Web báo kênh đặt hàng chưa sẵn sàng | Kiểm tra đủ Token/Chat ID, `DB` và biến môi trường đúng nơi chạy; khởi động lại máy chủ |
| Không thấy Chat ID | Nhắn `/start` trực tiếp cho bot của bạn, rồi chạy lại `npm run telegram:chatid` |
| `telegram:check` bị từ chối | Kiểm tra token, ID có dấu trừ nếu là nhóm, quyền gửi và việc bot có bị chặn không |
| Đơn hiện “đặt thử”, Telegram không có tin | `ORDER_TEST_MODE=true`; đổi `false` và khởi động lại |
| Telegram ghi “giá minh họa” | Cập nhật giá và `demoPricing:false` trong JSON rồi triển khai lại |
| Web trả lỗi cơ sở dữ liệu | Chạy `npm run setup` để áp dụng migration cục bộ; trên hosting kiểm tra D1 và migration |

Máy chủ lưu đơn trước khi gửi. Nếu Telegram tạm lỗi, đơn vẫn được nhận với mã riêng, `notification_status=failed` và mã lỗi ngắn; không lưu Token vào bản ghi. Gửi lại cùng `requestId` sẽ thử lại thông báo mà không tạo đơn mới, tối đa 5 lần thử. Bản này chưa có tác vụ gửi lại định kỳ hoặc trang quản lý đơn; cần kiểm tra trạng thái D1 để khôi phục khi Telegram gián đoạn. Trên máy, bản V4.1 lưu tại `.data/orders.sqlite`, có thể xem bằng trình đọc SQLite; không chia sẻ bản xuất chứa thông tin khách. Với lượng đơn lớn nên bổ sung trang quản lý và hàng đợi gửi lại trước khi vận hành.

Nếu gửi thành công nhưng kết nối bị ngắt trước khi máy chủ ghi trạng thái, hệ thống có thể gửi lại cùng mã đơn; dùng mã đơn để nhận diện, tránh xử lý giao hàng hai lần.

## Tài liệu chính thức

- [Telegram: tạo bot](https://core.telegram.org/bots/features#creating-a-new-bot)
- [Telegram Bot API: sendMessage](https://core.telegram.org/bots/api#sendmessage)
- [Telegram Bot API: getUpdates](https://core.telegram.org/bots/api#getupdates)
- [Telegram Bot API: CopyTextButton](https://core.telegram.org/bots/api#copytextbutton)
