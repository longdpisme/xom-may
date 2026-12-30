# Foundation

## Goals

Game online 2D, nhìn từ trên xuống, giả lập đời sống trong một thành phố. Nhiều người chơi cùng sống trong một thế giới: ăn, uống, ngủ, đi lại, tán gẫu, chơi mini game. Việc mình làm ảnh hưởng tới người khác, như bỏ đi giữa chợ thì bị lục đồ. Ăn uống, tập luyện làm vóc dáng thay đổi theo ngày. Về sau thêm mua bán ở chợ, và bản đồ mở rộng ra ngoài thành phố.

Cảm hứng: thế giới chung có luật như đời thật của các server nhập vai GTA, và không khí dễ thương của game xã hội 2D ngày xưa. Chỉ lấy ý tưởng chung, không chép, xem [Constraints](#constraints).

Luật chơi nằm trong Game Core, tách hẳn khỏi giao diện.

### In scope

- Game Core: cơ chế sinh học và đồ ăn của nhân vật, không có giao diện. Chạy thành một thế giới sống trên máy, điều khiển bằng CLI từ terminal khác. Làm trước, xem [game-core.md](game-core.md).
- Cơ thể: làm ngay sau Game Core, mở rộng bộ máy sức khỏe đã có trong Game Core. Có ba lớp, cùng đổi ở mỗi tick như mọi chỉ số, chỉ khác nhanh hay chậm. Lớp chậm quyết định lớp nhanh:
  - Hơi, đổi nhanh nhất: có từ Game Core. Chạy tốn nhiều, đi bộ tốn ít, đứng yên thì hồi. Hết hơi thì chỉ đi bộ được.
  - No, khát, sức, đổi chậm hơn: có từ Game Core. Chạy thì giảm nhanh hơn, tập gym cũng vậy. Ngủ thì hồi sức dần, ăn uống thì ngấm dần.
  - Vóc dáng, đổi rất chậm, nhiều ngày trong game mới thấy rõ, gồm mỡ và cơ: bỏ ăn thì ốm, ăn nhiều mà ít vận động thì béo, tập gym thì to cơ. Người khác nhìn thấy.
  - Vóc dáng quyết định hơi dài hay ngắn, hồi nhanh hay chậm, và tốc độ đói, khát, mệt, hồi sức của từng người.
  - Các tốc độ này tự tăng giảm theo thói quen: giữ thói quen tốt thì hồi ngày càng nhanh, bỏ bê lâu thì tụt ngày càng nhanh. Có mức trần và mức sàn.
  - Đồng hồ sinh học: mỗi nhân vật có nhịp ngày đêm riêng, là phần nặng nhất của feature này.
    - Đến giờ ngủ của mình mà còn thức thì sức giảm nhanh hơn. Ngủ đúng giờ thì hồi nhanh hơn ngủ lệch giờ.
    - Nhịp dời dần theo giờ ngủ, thức thật của nhân vật, không đổi ngay trong một ngày. Tính theo giờ trong game.
  - Thoát game thì cả ba lớp đứng yên, trừ sức vẫn hồi nếu thoát lúc đang ngủ ở nhà. Đồng hồ game vẫn chạy.
- Thành phố: làm sau cơ thể. Nơi chốn, túi đồ, và luật khi thoát game:
  - Năm nơi: nhà, đường phố, chợ, ao cá, cổng bệnh viện. Đường phố thông với bốn nơi kia. Nhà là nơi chung.
  - Ngủ chỉ được ở nhà. Mỗi người có túi đồ, ăn uống thì bớt đồ trong túi. Chợ có quầy phát đồ ăn miễn phí.
  - Thoát kiểu nào cũng xỉu tại chỗ, trừ khi đang ngủ ở nhà. Vào lại trước khi xe tới thì tỉnh tại chỗ.
  - Xỉu đủ 5 phút thì xe cấp cứu chở vào bệnh viện, vào lại thì đứng ở cổng bệnh viện.
  - Người đang xỉu thì ai ở cùng nơi cũng lục soát được, mỗi lần lấy một phần của một món. Vào lại thì được báo ai đã lấy gì.
- Server cho nhiều người: mở rộng server nhỏ đã có từ Game Core. Chạy một thế giới duy nhất, lưu dữ liệu vào DB. Ai đăng nhập cũng vào chung thế giới đó, là thành phố.
- Client làm bằng Godot: đi lại trên bản đồ, thấy và chat với người khác. Là app điện thoại, iOS và Android. Có thêm bản chạy trên trình duyệt để thử nhanh.
- Một mini game.

Mỗi phần là một feature, có spec và PR riêng.

### Out of scope

- Chợ mua bán giữa người chơi: bản sau.
- Tài khoản, mật khẩu. Bản đầu vào chơi bằng biệt danh.
- Đưa app lên App Store, Google Play. Bản đầu cài thử trực tiếp.
- Bắn súng, đánh nhau, vũ khí.
- Nạp tiền.
- Chơi offline.
- Nhiều thế giới, chọn máy chủ hay chọn kênh.

### Later

- Trang web theo dõi trên máy người làm game: biểu đồ, nhiều nhân vật cùng lúc, cập nhật trực tiếp. Làm cùng kênh WebSocket của server.
- Bản nâng cấp cơ thể, thêm chỉ số sau khi An thử thấy bốn chỉ số đầu chạy hiệu quả. Chọn từ:
  - Tinh thần: ăn ngon, ngủ đủ, trò chuyện thì tăng, đói mệt thì giảm.
  - Vệ sinh: giảm dần, chạy thì giảm nhanh hơn, tắm thì hồi.
  - Bàng quang: uống vào thì đầy dần, làm nhẹ để không gây phiền.
  - Bệnh: đói khát lâu hoặc ở bẩn thì dễ ốm.
  - Nhiệt độ cơ thể: theo ngày đêm, quần áo, thời tiết.
  - Xã hội: lâu không gặp ai thì giảm.
- Bản đồ mở rộng ra ngoài thành phố, đi sang được bản đồ khác.
- Mỗi cung hoàng đạo là một thế giới, tổng cộng 12. Người chơi chọn cung khi đăng nhập.
- Nhân vật và đồ đạc chỉ thuộc một thế giới. Sang cung mới là làm lại từ đầu, đồ ở cung cũ vẫn còn đó.

### Constraints

- Game gốc. Không chép tên, nhân vật, bản đồ, hình, giao diện, nhạc của Avatar, Pokemon hay game khác. Không đưa ảnh game khác vào repo.
- Pixel art, màu tươi, nhân vật nhỏ đầu to. Màn hình gốc 480 x 270, ô bản đồ 16 x 16, khung nhân vật 24 x 32. Phóng to theo số nguyên.
- Game online. Server giữ trạng thái gốc và quyết định mọi kết quả, client chỉ gửi lệnh và vẽ.
- Đồng hồ trong game nhanh hơn ngoài đời: một ngày trong game dài 48 phút thật, chỉnh được trong file cài đặt. Dùng để hiện ngày đêm và cho các tính năng theo ngày đêm. Chung cho mọi người, vẫn chạy khi có người thoát, người chơi không tua được.
- Thoát kiểu nào nhân vật cũng xỉu tại chỗ và bị lục đồ được, trừ khi đang ngủ ở nhà. Chi tiết ở [In scope](#in-scope).
- Mọi chỉ số chạy theo một tick chung của thế giới, mặc định mỗi giây thật 5 tick, không chạy theo đồng hồ game. Số tick mỗi giây chỉnh được mà không làm chỉ số nhanh hơn. Người làm game có lệnh để thử: chỉnh tốc độ, dừng, nhảy qua một đoạn thời gian. Người chơi không có. Không chỉ số nào có đồng hồ riêng.
- Mọi chỉ số do một bộ máy sức khỏe riêng trong Game Core giữ, tăng giảm dần, không bị đặt thẳng thành một mức. Ngoại lệ: lúc tạo nhân vật, và lệnh để thử của người làm game. Phần khác chỉ báo nhân vật đang làm gì, ăn uống gì.
- Mọi chỉ số, kể cả hơi, mỡ và cơ, đều có thanh cho người chơi thấy mức hiện tại và đang tăng hay giảm.
- Game Core không biết giao diện hay DB nào đang dùng. Đổi giao diện không sửa luật chơi. Đọc ghi file, DB, mạng là việc của server.
- Một trạng thái của Game Core là trọn một thế giới, không dùng chung gì với bên ngoài. Sau này thêm thế giới là thêm trạng thái, không sửa luật chơi.

### Acceptance criteria

- [x] Khi clone mới và chạy các lệnh ở [AGENTS.md#commands](../AGENTS.md#commands), thì mở được thế giới, từ terminal khác cho nhân vật ăn bánh mì, chạy, ngủ, và theo dõi thấy chỉ số đổi đúng sau mỗi bước.
- [x] Khi mở PR, thì GitHub chạy lint, type check, test và build.
- [x] Khi code của Game Core import code giao diện, DB, mạng hoặc file, thì CI báo lỗi.

### Open questions

- Đồng hồ sinh học làm tới đâu. Tạm định: như ở [In scope](#in-scope), nhịp ban đầu là ngủ 22:00 đến 6:00 trong game, tức 16 phút thật theo cài đặt mặc định, dời tối đa 1 giờ mỗi ngày trong game, ảnh hưởng nhẹ. Một ngày chỉ 48 phút thật, nên phải xem nhịp này có còn hợp hay nên bỏ. Chốt ở feature cơ thể.
- Hết đồ ăn thì kiếm ở đâu. Cơ thể cần ăn đều mỗi ngày, mà chợ mua bán để bản sau. Tạm định: quầy miễn phí ở chợ phát mỗi người vài phần mỗi ngày trong game. Chốt ở feature thành phố.
- Chỉ có biệt danh thì ai gõ đúng tên cũng vào được nhân vật của người khác. Tạm định: máy người chơi giữ một mã bí mật cho nhân vật. Chốt ở feature server.
- Mạng chập chờn thì chờ bao lâu mới tính là thoát. Tạm định 30 giây, để rớt mạng ngắn không mất đồ. Chốt ở feature server.
- Tên game chưa đặt. Tài liệu gọi chung là "thành phố". Khi có tên thì tra nhãn hiệu, rồi An đổi tên repo.
- Mini game đầu tiên là gì. Tạm định: câu cá.
- App có mượt trên iPhone và máy Android rẻ không. Thử ngay ở PR đầu tiên của client.

## Solution

### Approach

Một repo, năm phần code và một thư mục cấu hình. Mỗi phần một thư mục, thư mục nào làm tới mới tạo:

```text
data/     Cấu hình: cài đặt thế giới, danh sách món. TOML.
core/     Game Core: luật chơi, hàm thuần. TypeScript.
protocol/ Kiểu tin nhắn giữa giao diện và server, phần chữ dùng chung. TypeScript.
cli/      Lệnh `game`, gửi vào server đang chạy. TypeScript.
server/   Giữ thế giới đang chạy, đọc cấu hình, lưu. TypeScript. Sau này thêm WebSocket, DB.
client/   App Godot. GDScript, sau này.
```

```mermaid
flowchart LR
  cli[cli] -- "một lệnh, HTTP cùng máy" --> server[server]
  server --> core[core]
  client[client Godot] -- "lệnh, JSON qua WebSocket" --> server
  server -- "trạng thái, sự kiện" --> client
  data[(data)] --> server
  server --> file[(file lưu, sau này SQLite)]
```

- Mũi tên giữa các thư mục code chỉ đi một chiều: `server` và `cli` dùng `protocol` và `core`, `protocol` dùng `core`, `core` không dùng ai. `server` và `cli` không dùng nhau. `cli` chỉ mượn kiểu và hằng số của `core`, không tự chạy luật.
- Client không chạy luật chơi. Nó gửi lệnh, nhận trạng thái và sự kiện, rồi vẽ. Muốn làm giao diện khác thì nói cùng giao thức với server.
- Tick: `core` không có đồng hồ. Server gọi `core` theo số tick mỗi giây trong cài đặt. Server tắt thì thế giới dừng, bật lại thì chạy tiếp từ tick đã lưu.
- Chữ người chơi thấy nằm ở `cli`, `protocol` và `client`. `core` chỉ trả mã, như `not-hungry`.
- Công cụ: Node 26 (bản LTS), npm workspaces, TypeScript, Vitest, Biome để lint và format. [.editorconfig](../.editorconfig) và [.vscode/](../.vscode/) đặt tab 8 cho editor, VS Code tự format khi lưu nếu cài extension Biome. `core` không có thư viện ngoài.
- CI chạy lint, type check, test, build trên Linux, ở mỗi PR và sau khi merge vào `main`.

### Decisions

- **TypeScript cho `core`, `protocol`, `cli`, `server`.** Why: một ngôn ngữ cho cả luật chơi và server, test nhanh, không cần mở Godot. Rejected: viết luật bằng GDScript, vì luật sẽ dính vào Godot và khó dùng cho giao diện khác. C#, vì Godot 4 chưa xuất được bản web khi dùng C#.
- **ADT và pattern matching, không theo OOP.** Dữ liệu là kiểu union có `kind`, luật chơi là hàm thuần dùng `switch` trên `kind`. Áp dụng cho `core`, `protocol`, `cli`, `server`. `class` chỉ để giữ tài nguyên, như kết nối ở server. Why: trạng thái sai không viết ra được, và thêm một nhánh mới thì type check chỉ ra mọi chỗ chưa xử lý. Rejected: OOP với `class Character` có hàm bên trong, vì dữ liệu và luật dính nhau, khó lưu và khó thử. Thư viện `ts-pattern`, vì `switch` đã đủ mà `core` không cần thư viện ngoài.
- **Client dùng Godot, viết bằng GDScript.** Why: xuất được iOS, Android và web, miễn phí không điều kiện, file dự án là chữ nên sửa và review được trong repo. Rejected: Unity, vì có điều kiện giấy phép theo doanh thu và nhiều bước phải làm tay trong Unity Editor.
- **Client nói với server bằng WebSocket, tin nhắn JSON.** Why: Godot có sẵn, chạy được cả trên web, đọc log dễ. Rejected: UDP, vì game sống chậm không cần, và trình duyệt không dùng được.
- **SQLite.** Why: một thế giới chạy trên một server, một file là đủ. Rejected: Postgres, vì thêm một máy chủ phải trông. Đổi khi cần nhiều server.
- **Tick theo giây thật, đồng hồ game suy ra từ số tick.** Why: chỉ có một nguồn thời gian, nên lưu và thử lại đều chính xác. Rejected: hai đồng hồ riêng, vì có thể lệch nhau.
