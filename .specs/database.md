# Database

## Goals

Danh sách món và thế giới nằm trong một file SQLite, thay cho `city.save.json`. Sau này túi đồ, đồ đạc, nhiều người chơi cần dữ liệu trỏ tới nhau và tìm được, file JSON không làm nổi. Lệnh `game` và luật chơi không đổi.

### In scope

**Dữ liệu nằm ở đâu**

| Dữ liệu | Nơi giữ |
| --- | --- |
| Danh sách món | DB, nạp từ [items.toml](../data/items.toml) |
| Đồng hồ game, nhân vật, chỉ số, đồ đang ngấm | DB |
| Cài đặt thế giới | [settings.toml](../data/settings.toml), như cũ |
| Cổng, đường dẫn file | Biến môi trường, như cũ |
| Nhân vật đang chọn | File riêng của CLI, như cũ |
| Tốc độ của chỉ số, chỉ số lúc đầu, số nhân vật tối đa | Trong code, như cũ |

- Mỗi thế giới một DB, là một file. Món, nhân vật, và túi đồ sau này nằm chung file đó, để liên kết và lưu cùng lúc được. Sao lưu hay làm lại thế giới chỉ là chép hoặc xóa một file. Sau này có nhiều thế giới thì mỗi thế giới một file riêng.
- File mặc định là `city.db` ở thư mục gốc, đổi bằng biến môi trường `SAVE`. Tắt rồi xóa `city.db` là có thế giới mới, kể cả khi file phụ cũ còn sót lại.
- `city.db` và mọi file phụ SQLite tạo cạnh nó không vào git.
- Game Core không biết có DB. Chỉ server đọc và ghi.

**Danh sách món**

- [items.toml](../data/items.toml) vẫn là bản gốc, để mọi thay đổi xem lại được trong PR. Sửa món ở file này, không sửa trong DB.
- Mỗi lần chạy `npm run dev`, DB được làm cho giống file: món mới thì thêm, món đổi thì sửa, món bị xóa khỏi file thì xóa. Sửa tay trong DB sẽ bị ghi đè.
- Nạp món cũng trọn vẹn: tắt ngang giữa chừng thì DB còn nguyên danh sách cũ, không nửa cũ nửa mới.
- Sau khi nạp, server chỉ dùng danh sách trong DB.
- Món đang ngấm giữ số điểm lúc ăn. Sửa hay xóa món không đổi phần đang ngấm.
- File sai thì báo lỗi kèm chỗ sai như bây giờ, không mở thế giới, DB không đổi.

**Lưu**

- Lưu vào những lúc như bây giờ: sau mỗi lệnh làm đổi thế giới, mỗi giây thật, và khi tắt.
- Mỗi lần lưu là trọn vẹn: tắt ngang giữa chừng thì còn nguyên lần lưu trước. Mất nhiều nhất một giây.
- Không lưu được, ví dụ đầy đĩa hay mất quyền ghi, thì in cảnh báo ở terminal 1, thế giới vẫn chạy, lần sau lưu lại. Như bây giờ.
- Mở lại thì mọi thứ y như lần lưu cuối, kể cả phần chưa đủ 1 điểm.
- File hỏng, không phải SQLite, hoặc do bản mới hơn tạo ra thì báo lỗi kèm đường dẫn và không ghi gì.
- File có số phiên bản. Từ bản này, đổi cấu trúc bảng thì phải tự nâng cấp file cũ, không mất thế giới.
- Một file chỉ một thế giới được mở. Mở lần hai, dù khác cổng, thì báo lỗi trước khi nạp món hay ghi gì, thế giới đầu vẫn chạy và DB không đổi.
- Đang chạy vẫn xem được dữ liệu bằng công cụ SQLite bất kỳ.

**Đổi so với bản đang chạy**

- File lưu là `city.db`, thay cho `city.save.json`.
- Đổi `PORT` mà quên đổi `SAVE` thì giờ báo lỗi, hai thế giới không còn ghi đè lên nhau. `EVENTS` vẫn phải đổi như cũ, vì file nhật ký không có khóa.
- DB được dùng cho dữ liệu, không thay TOML. File cấu hình vẫn viết bằng TOML.
- File lưu của bản cũ hơn thì được nâng cấp, không còn bị từ chối.
- [server.md](server.md) và [foundation.md](foundation.md) đang tả cách lưu cũ. Viết phần Solution của file này thì sửa luôn hai file đó, trong cùng PR.

### Out of scope

- Sự kiện vào DB: PR sau. [server.md](server.md) giữ nguyên phần file nhật ký.
- Đọc `city.save.json` của bản cũ. Bản này mở thế giới mới và không đụng file cũ, vì mới là bản thử.
- Trang quản trị, sửa món lúc đang chạy.
- Loại món, túi đồ, đồ đạc: feature thành phố.
- Nhiều thế giới cùng lúc, DB tài khoản dùng chung cho mọi thế giới: làm cùng server nhiều người.
- Nhiều người chơi, Postgres, sao lưu tự động.

### Acceptance criteria

- [ ] Khi chạy `npm run dev` lần đầu, thì có file `city.db`, trong đó có đủ món của file cấu hình và nhân vật Na.
- [ ] Khi đặt `SAVE`, thì file nằm đúng đường dẫn đó và không có `city.db` ở thư mục gốc.
- [ ] Khi xóa `city.db` rồi chạy lại, dù còn file phụ của lần bị tắt ngang, thì có thế giới mới với Na ở chỉ số lúc đầu.
- [ ] Khi thêm món "Chuối", đổi điểm của phở và xóa xôi trong file cấu hình rồi chạy lại, thì `game item list` và DB đều đúng như file.
- [ ] Khi Na đang ngấm phở mà đổi điểm hoặc xóa phở trong file cấu hình rồi chạy lại, thì phần đang ngấm không đổi.
- [ ] Khi sửa tay một món trong DB rồi chạy lại, thì món đó trở về như file cấu hình.
- [ ] Khi file cấu hình món sai, thì `npm run dev` báo lỗi nêu chỗ sai, không mở thế giới, DB không đổi.
- [ ] Khi nạp món bị ngắt giữa chừng rồi mở lại, thì DB không bao giờ có danh sách nửa cũ nửa mới.
- [ ] Khi có nhiều nhân vật đang chạy, ngủ, ngấm đồ ăn mà tắt rồi mở lại, thì mọi thứ y như lần lưu cuối, kể cả phần lẻ chưa đủ 1 điểm.
- [ ] Khi tắt ngang bằng `kill -9` lúc đang chạy rồi mở lại, thì mở được, và thế giới đúng như lần lưu xong gần nhất. Test truyền nhịp vào, không chờ đồng hồ thật.
- [ ] Khi đang chạy mà không lưu được, thì có cảnh báo ở terminal 1 và thế giới vẫn chạy. Hết lỗi thì lần lưu sau có đủ dữ liệu.
- [ ] Khi file lưu hỏng, không phải SQLite, hoặc có số phiên bản mới hơn, thì báo lỗi kèm đường dẫn, và file không đổi.
- [ ] Khi mở file có số phiên bản cũ hơn, thì file được nâng cấp và thế giới còn nguyên. Chưa có bản cũ thật thì thử bằng một bước nâng cấp mẫu trong test.
- [ ] Khi thế giới đang chạy và sau khi tắt ngang, thì `git status` không hiện file lưu hay file phụ nào.
- [ ] Khi mở lần hai cùng file nhưng khác cổng, thì lần hai báo lỗi, thế giới đầu vẫn chạy và vẫn lưu. Có sửa file cấu hình món trước lần hai thì danh sách món của thế giới đầu cũng không đổi.
- [ ] Khi thế giới đang chạy, thì công cụ SQLite khác đọc được tên và chỉ số của Na.
- [ ] Khi code của Game Core import DB, thì CI báo lỗi.
- [ ] Khi chạy lại toàn bộ test cũ, thì vẫn qua. Chỉ sửa test đọc thẳng file `city.save.json`.
