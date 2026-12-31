# Server

## Goals

`npm run dev` đọc cấu hình, mở thế giới, cho thế giới tự chạy và lưu lại. Luật chơi nằm ở [game-core.md](game-core.md). Lệnh gửi vào từ terminal khác bằng [cli.md](cli.md).

### In scope

**Cấu hình**

- Có hai file cấu hình, tách khỏi code: cài đặt thế giới và danh sách món. Đọc lúc chạy `npm run dev`, sửa thì chạy lại mới có tác dụng.
- Cài đặt thế giới gồm:
  - Tên nhân vật chính, theo luật tên ở [game-core.md#in-scope](game-core.md#in-scope).
  - Số tick mỗi giây: 1, 2, 4, 5, 10 hoặc 20. Mặc định 5, để theo dõi và biểu đồ chạy mượt. Tăng lên thì chỉ số nhích đều hơn, không nhanh hơn.
  - Tốc độ lúc mở thế giới: số nguyên từ 1 đến 3600, mặc định 1. Đặt 60 thì một phút trôi trong một giây.
  - Một ngày trong game dài bao nhiêu phút, số nguyên từ 1 đến 1440.
  - Giờ bắt đầu của thế giới mới.
  - Giờ bắt đầu ban ngày, giờ bắt đầu ban đêm. Ban ngày phải trước ban đêm.
  - Có kiểm tầm hay không, mặc định có. Tắt thì server in cảnh báo mỗi lần mở, xem [interactions.md#in-scope](interactions.md#in-scope).
- File cấu hình sai thì `npm run dev` báo lỗi kèm chỗ sai, không mở thế giới, không đụng file lưu.

**Lưu**

- Tắt `npm run dev` thì thế giới dừng, chạy lại thì tiếp từ chỗ cũ.
- File lưu bị hỏng thì báo lỗi kèm đường dẫn, không ghi đè.
- Chưa có thế giới đang chạy mà gõ CLI thì báo lỗi, nhắc chạy `npm run dev`. Chạy `npm run dev` lần hai cùng cổng thì báo lỗi, không đụng file lưu.

### Out of scope

- Nhiều người chơi qua mạng, đăng nhập, WebSocket: feature server cho nhiều người.

### Acceptance criteria

Mỗi tiêu chí dùng thế giới mới, chỉ có nhân vật chính, trừ khi ghi khác. Số tick mỗi giây là 1 và tốc độ là 1, trừ khi ghi khác. "Chờ" trong các tiêu chí là lệnh chờ, trừ khi ghi "giây thật".

**Hai terminal**

- [x] Khi `npm run dev` đang chạy và gõ một lệnh CLI ở terminal khác, thì lệnh tác động vào thế giới đó, in kết quả rồi thoát.
- [x] Khi chưa có thế giới chạy mà gõ CLI, thì báo lỗi nhắc chạy `npm run dev`. Khi chạy `npm run dev` lần hai cùng cổng, thì báo lỗi và thế giới đầu vẫn chạy bình thường. Khi chạy hai thế giới khác `PORT`, khác file, thì lệnh CLI có `PORT` nào chỉ tác động vào thế giới đó, và chọn nhân vật ở thế giới này không đổi người đang chọn ở thế giới kia.
- [x] Khi yêu cầu gửi tới server có header `Host` lạ hoặc không phải `application/json`, hoặc nội dung quá 16 KB, thì bị từ chối, thế giới không đổi.
- [x] Khi `cli` import `server`, hoặc `server` import `cli`, thì test báo lỗi.

**Cấu hình**

- [x] Khi đổi một ngày thành 24 phút và ban đêm từ 19:00, rồi mở thế giới mới, thì chờ 13 phút là `Day 1, 19:00, nighttime`.
- [x] Khi cài đặt sai, như một ngày 0 phút, giờ `25:00`, 3 tick mỗi giây hoặc tốc độ 0, thì `npm run dev` báo lỗi nêu đúng mục đó, không mở thế giới, file lưu không đổi.
- [x] Khi file cài đặt còn tên mục cũ `tickRate`, thì `npm run dev` báo `invalid tickRate: unknown key` và không mở thế giới.
- [x] Khi thêm món "Cam", 15 no, ngấm 5 phút vào các file cấu hình rồi chạy lại `npm run dev`, thì liệt kê thấy Cam, dùng xong thì hiện còn ngấm 15.
- [x] Khi file cấu hình có hai món trùng mã, món không có tác động nào, hoặc số phút là 0, thì `npm run dev` báo lỗi chỉ ra món đó và không mở thế giới.

**Lưu, nhật ký**

- [x] Khi tắt `npm run dev` lúc đang chạy và đang ngấm đồ ăn rồi mở lại, thì mọi thứ y như lần lưu cuối, kể cả phần chưa đủ 1 điểm.
- [x] Khi file lưu bị hỏng, thì `npm run dev` báo lỗi kèm đường dẫn và không ghi đè file đó.
- [x] Khi không có CLI nào đang theo dõi mà có sự kiện, thì file nhật ký vẫn có đủ, đúng thứ tự, mỗi sự kiện một dòng. Mở lại thế giới thì dòng cũ còn nguyên, sự kiện mới nối tiếp.

## Solution

### Approach

**Thư mục**

```text
data/settings.toml   Cài đặt thế giới, sửa bằng tay.
data/*/*.csv         Món, chỉ số, tương tác, sửa bằng bảng tính.
server/src/start.ts  Mở mọi thứ theo thứ tự rồi nối các phần dưới đây lại.
server/src/game/     Thế giới đang chạy: nhịp tick, trả lời lệnh, sự kiện gần đây.
server/src/http/     Nhận và kiểm yêu cầu.
server/src/storage/  Đọc cấu hình, lưu thế giới, ghi nhật ký.
```

- `game` không biết dữ liệu nằm ở file hay DB. Nó chỉ cần hai kiểu trong [ports.ts](../server/src/game/ports.ts): lưu thế giới, ghi sự kiện. Đọc thế giới là việc của `start.ts`, một lần lúc mở. `storage` làm theo hai kiểu đó, `start.ts` đưa vào. Đổi cách lưu thì chỉ sửa `storage` và một dòng ở [start.ts](../server/src/start.ts).
- `http` và `game` không biết nhau. Test kiểm các ranh giới này, xem [parts.test.ts](../e2e/parts.test.ts).

**Hai tiến trình**

```mermaid
sequenceDiagram
  participant T2 as Terminal 2, CLI
  participant T1 as Terminal 1, server
  participant core
  T1->>core: đọc cấu hình, mở hoặc tạo thế giới
  loop mỗi nhịp
    T1->>core: advance
  end
  T2->>T1: một lệnh, HTTP
  T1->>core: apply
  core-->>T1: thế giới mới, sự kiện, hoặc mã lỗi
  T1-->>T2: kết quả JSON
  T2->>T2: in chữ rồi thoát
```

- Server chỉ nghe ở `127.0.0.1`, cổng 4600, đổi bằng biến môi trường `PORT`. CLI cũng đọc `PORT` để biết gửi vào thế giới nào. Máy khác không vào được.
- Chỉ có một địa chỉ: `POST /command`. Mọi yêu cầu được kiểm trước khi dùng, sai thì từ chối:
  - Chỉ nhận `application/json`.
  - Header `Host` phải là `127.0.0.1` hoặc `localhost` kèm đúng cổng. Nhờ vậy trang web lạ mở trên cùng máy không gửi lệnh được.
  - Nội dung tối đa 16 KB. Quá thì trả mã 413 và cắt kết nối, không đọc tiếp.
- Mở cổng xong mới đọc ghi file lưu.
- Cổng bận thì báo cổng đang có chương trình khác dùng, có thể là một thế giới đang chạy, rồi thoát mã 1.
- Đổi `PORT` để chạy hai thế giới thì phải đổi cả `SAVE` và `EVENTS`. Quên `SAVE` thì báo lỗi. Quên `EVENTS` thì hai thế giới ghi chung một nhật ký, vì file đó không có khóa.
- Mỗi giây thật có `tick_rate` nhịp, mỗi nhịp gọi `advance` với `speed` tick. Nhịp trễ thì không bù. Tốc độ và việc dừng là của server, `core` không biết.
- Kiểu của yêu cầu và câu trả lời nằm ở [messages.ts](../protocol/src/messages.ts). CLI và server đều dùng.
- Server in mỗi sự kiện một dòng ở terminal 1, cùng mẫu với `game event`. Hàm đổi sự kiện ra chữ nằm ở [events.ts](../protocol/src/events.ts).
- Server giữ 1000 sự kiện gần nhất trong bộ nhớ, đánh số tăng dần. `game event --watch` hỏi như sau:
  - Lần đầu chỉ lấy số mới nhất làm mốc, không in gì.
  - Sau đó mỗi giây hỏi các sự kiện sau số cuối đã thấy.
  - Số bị nhảy cóc, vì có hơn 1000 sự kiện giữa hai lần hỏi, thì in một dòng số sự kiện bị lỡ.
- Mỗi lần mở, server có một mã phiên ngẫu nhiên, gửi kèm mọi câu trả lời. CLI đang theo dõi thấy mã đổi thì coi là mất kết nối.
- Server xử lý lần lượt từng lệnh và từng nhịp. Lúc đang chạy lệnh chờ thì lệnh khác phải đợi. Chờ 24 giờ ở 5 tick mỗi giây với 20 nhân vật mất khoảng 3 giây, ở 20 tick thì gấp bốn, chấp nhận được.

**Cấu hình, file lưu, nhật ký**

- Cấu hình: [settings.toml](../data/settings.toml). Danh sách món là file CSV, xem [database.md](database.md).
- File lưu là một DB SQLite, xem [database.md](database.md).
- Lưu sau mỗi lệnh làm đổi thế giới, mỗi giây thật, và khi bấm Ctrl+C.
- File nhật ký là `data/events.log`, đổi bằng biến môi trường `EVENTS`. Không đưa vào git. Mỗi dòng một JSON: giờ thật, ngày và giờ trong game, loại sự kiện, dữ liệu kèm theo. Không tự xóa bớt, vì sự kiện thưa; muốn dọn thì xóa file.
- Không ghi được file nhật ký thì in cảnh báo ở terminal 1, thế giới vẫn chạy.

Mẫu một dòng của file nhật ký:

```json
{"at":"2026-12-30T00:30:00Z","day":1,"time":"06:52","char":1,"kind":"out-of-stamina","to":"walk"}
```

### Decisions

- **Thế giới chạy riêng, CLI là lệnh gửi vào.** Why: thế giới sống liên tục như game online thật, và phần này là gốc của server sau này. Rejected: CLI tự giữ thế giới, vì tắt CLI là thế giới dừng. TUI, vì An muốn lệnh thường.
- **Server và CLI nói qua HTTP trên cùng máy.** Why: mỗi lệnh một yêu cầu là vừa, Node có sẵn, không thêm thư viện. Rejected: WebSocket ngay lúc này, vì chỉ cần khi client phải nhận tin liên tục. Thêm vào ở feature server.
- **Mặc định 5 tick mỗi giây, chỉnh được tới 20.** Why: An cần theo dõi mượt, có biểu đồ, mà vẫn nhẹ. Rejected: 1 tick, vì số nhảy giật từng giây. 20 tick như Minecraft, vì game đó phải tính vật lý và quái vật, còn ở đây từng bước chân là việc của app.
- **Số tick và tốc độ là hai cài đặt riêng.** Why: tăng số tick để mượt không được làm nhân vật đói nhanh hơn. Rejected: một cài đặt cho cả hai.
- **Lưu cả thế giới, không lưu chuỗi lệnh.** Why: mở nhanh, đổi con số trong luật không làm hỏng file cũ. Đổi dạng dữ liệu thì thêm một bước nâng cấp, xem [database.md](database.md). Rejected: phát lại chuỗi lệnh, vì đổi một con số là mọi file cũ ra kết quả khác.
- **Cài đặt viết bằng TOML.** Why: ghi chú được ngay trong file, dễ sửa tay, ít bẫy. Giá phải trả: thêm một thư viện nhỏ ở server. Rejected: JSON, vì không ghi chú được và dễ sai dấu phẩy. YAML, vì sai thụt dòng là sai nghĩa, và giờ như `06:00` có thể bị hiểu thành số. Sửa thẳng trong DB, xem [database.md#decisions](database.md#decisions).
- **Tên mục trong TOML viết snake_case, tên trong code vẫn camelCase.** Why: snake_case là kiểu quen dùng của TOML, camelCase là của TypeScript. Chỗ đổi tên duy nhất là hàm kiểm cấu hình. Giá phải trả: file cài đặt còn tên cũ thì `npm run dev` không mở thế giới và báo mục đó, như `invalid tickRate: unknown key`.
