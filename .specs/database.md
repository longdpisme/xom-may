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

- Mỗi thế giới một DB, là một file. Món, nhân vật, và túi đồ sau này nằm chung file đó, để liên kết và lưu cùng lúc được. Tắt thế giới bằng Ctrl+C rồi chép hoặc xóa file đó là sao lưu hoặc làm lại. Sau này có nhiều thế giới thì mỗi thế giới một file riêng.
- File mặc định là `city.db` ở thư mục gốc, đổi bằng biến môi trường `SAVE`. Tắt rồi xóa `city.db` là có thế giới mới, kể cả khi file phụ cũ còn sót lại.
- `city.db` và mọi file phụ SQLite tạo cạnh nó không vào git.
- Game Core không biết có DB. Chỉ server đọc và ghi.

**Danh sách món**

- [items.toml](../data/items.toml) vẫn là bản gốc, để mọi thay đổi xem lại được trong PR. Sửa món ở file này, không sửa trong DB.
- Món có phần chung là mã, tên, loại, và phần riêng của từng loại. Bản này mới có một loại là đồ ăn uống, nên file cấu hình chưa cần ghi loại.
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

### Out of scope

- Sự kiện vào DB: PR sau. [server.md](server.md) giữ nguyên phần file nhật ký.
- Đọc `city.save.json` của bản cũ. Bản này mở thế giới mới và không đụng file cũ, vì mới là bản thử.
- Trang quản trị, sửa món lúc đang chạy.
- Túi đồ, và các loại món khác như đồ đạc: feature thành phố. Bảng ở đây chừa sẵn chỗ, chưa tạo bảng nào cho chúng.
- Nhiều thế giới cùng lúc: chưa thuộc feature nào, mới là ý sau này trong [foundation.md](foundation.md).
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
- [ ] Khi file lưu là SQLite đúng phiên bản hoặc cũ hơn, nhưng có dữ liệu sai như chỉ số âm, thì báo lỗi kèm đường dẫn và chỗ sai, file không đổi một byte.
- [ ] Khi mở file có số phiên bản cũ hơn, thì file được nâng cấp và thế giới còn nguyên. Chưa có bản cũ thật thì thử bằng một bước nâng cấp mẫu trong test.
- [ ] Khi thế giới đang chạy và sau khi tắt ngang, thì `git status` không hiện file lưu hay file phụ nào.
- [ ] Khi mở lần hai cùng file nhưng khác cổng, thì lần hai báo lỗi, thế giới đầu vẫn chạy và vẫn lưu. Có sửa file cấu hình món trước lần hai thì danh sách món của thế giới đầu cũng không đổi.
- [ ] Khi thế giới đang chạy, thì công cụ SQLite khác đọc được tên và chỉ số của Na.
- [ ] Khi code của Game Core import DB, thì CI báo lỗi.
- [ ] Khi chạy lại toàn bộ test cũ, thì vẫn qua. Chỉ sửa test đọc thẳng file `city.save.json`.

## Solution

### Approach

**Thư mục**

```text
server/src/storage/database.ts     Mở, khóa, nạp món, đọc và ghi thế giới.
server/src/storage/migrations.ts   Các bước tạo và nâng cấp bảng, theo thứ tự.
core/src/world/save.ts             Kiểm dữ liệu đọc lên có thành thế giới hợp lệ không. Không còn JSON.
```

- Dùng `node:sqlite` có sẵn trong Node 26. Không thêm thư viện.
- `core` nhận dữ liệu thường, trả thế giới hoặc chỗ sai. Nó không biết dữ liệu đến từ đâu.
- `game` vẫn chỉ biết kiểu đọc và lưu thế giới trong [ports.ts](../server/src/game/ports.ts). [start.ts](../server/src/start.ts) mở DB lúc đầu và đóng lúc cuối. Bảng trong [parts.test.ts](../e2e/parts.test.ts) cho thêm `node:sqlite`, chỉ cho `storage`.

**Bảng**

```mermaid
erDiagram
  items {
    text code PK
    text kind "loại, như consumable"
    text name
    int position "thứ tự trong items.toml"
  }
  consumables {
    text code PK, FK
    text kind "luôn là consumable"
    int food_points
    int water_points
    int minutes
  }
  world {
    int id PK "luôn là 1"
    int time "thời gian đã qua, phần 1/20 giây"
  }
  characters {
    text id PK
    int position "thứ tự tạo"
    text name
    text activity
    int food_parts
    int water_parts
    int energy_parts
    int stamina_parts
  }
  digesting {
    text character_id PK, FK
    int position PK "thứ tự ăn"
    text item "mã món lúc ăn"
    int food_parts
    int water_parts
    int duration
    int elapsed
  }
  items ||--o| consumables : "nếu là đồ ăn uống"
  characters ||--o{ digesting : "đang ngấm"
```

- Bảng nào cũng `STRICT`: sai kiểu là SQLite từ chối. Mọi cột `NOT NULL`.
- Chỉ số lưu bằng phần nhỏ, số nguyên, nên không mất phần lẻ.
- `digesting.item` không trỏ tới `items`, vì món đang ngấm phải còn dù món đã bị xóa khỏi file cấu hình.

**Món theo kiểu kế thừa**

`items` là cha, giữ phần món nào cũng có. Mỗi loại một bảng con, giữ phần riêng, dùng chung `code` với cha. Khớp một đối một với union trong `core`:

```ts
type ItemBase = { readonly code: string; readonly name: string };
type Consumable = ItemBase & {
	readonly kind: "consumable";
	readonly food: number;
	readonly water: number;
	readonly minutes: number;
};
type Item = Consumable; // later: Consumable | Furniture | ...
```

- Bảng con trỏ về cha bằng cả `code` và `kind`, và `kind` của bảng con bị chặn ở đúng một giá trị. Nhờ vậy không ghi nhầm cái ghế vào `consumables` được. Đã thử trên SQLite thật.
- SQLite không bắt được món thiếu dòng ở bảng con. `core` bắt lúc đọc lên, vì thiếu trường thì không thành `Consumable`.
- Thêm một loại: một bước nâng cấp tạo bảng con, một nhánh trong union. Type check chỉ ra mọi `switch` chưa xử lý. Không sửa bảng `items`.
- Bộ máy sức khỏe vẫn chỉ nhận mã, điểm no, điểm khát, số phút. Nó không biết có loại món.

Sau này túi đồ chỉ trỏ tới cha, nên chứa được mọi loại mà không phải sửa khi thêm loại. Phác thảo, không làm ở bản này:

```mermaid
erDiagram
  items ||--o| consumables : "là"
  items ||--o| furniture : "là"
  items ||--o{ inventory : "món nào"
  characters ||--o{ inventory : "của ai"
  inventory {
    int id PK
    text character_id FK
    text item_code FK
    int quantity
  }
```

**Mở thế giới**

```mermaid
flowchart TD
  toml[Đọc và kiểm hai file TOML] --> port[Mở cổng]
  port --> lock[Khóa]
  lock --> check[Kiểm file, chỉ đọc]
  check --> tx
  subgraph tx[Một giao dịch]
    migrate[Tạo hoặc nâng cấp bảng] --> items[Nạp món] --> load[Đọc và kiểm món, thế giới]
  end
  tx -- "sai: hủy hết" --> fail[Báo lỗi, file còn nguyên]
  tx -- "đúng: ghi" --> run[Chạy]
```

- Bước nào lỗi thì in lỗi, thoát mã 1, các bước sau không chạy. File cấu hình sai thì chưa đụng tới DB.
- **Khóa**: mở file `city.db-lock` cạnh DB và giữ giao dịch `EXCLUSIVE` trên đó tới khi tắt. Hệ điều hành tự nhả khi tiến trình chết, kể cả `kill -9`, nên không có khóa cũ còn sót. Khóa nằm ở file riêng để công cụ khác vẫn đọc được `city.db`. Bị khóa thì báo `Save file <path> is already in use by another world.`
- **Kiểm file**: chưa có file, hoặc file 0 byte, là thế giới mới. File phụ cũ còn sót cạnh nó thì SQLite tự bỏ, không phát lại: đã thử với `kill -9` rồi xóa `city.db`, tiêu chí ở trên giữ cho đúng mãi. Có file thì mở chỉ đọc, xem hai số trong đầu file:
  - `application_id` khác số của game: không phải file của game, từ chối.
  - `user_version` lớn hơn bản đang chạy: do bản mới hơn tạo, từ chối.
- **Nâng cấp**: `migrations.ts` là một danh sách. Bước thứ n đưa file từ phiên bản n-1 lên n. Lỗi thì file còn nguyên bản cũ. Bước đã vào `main` thì không sửa nữa, chỉ thêm bước mới.
- **Nạp món**: thêm hoặc sửa từng món theo `code`, rồi xóa món không còn trong file. Xóa món cha thì dòng ở bảng con mất theo (`ON DELETE CASCADE`). Không xóa hết rồi ghi lại, để sau này túi đồ trỏ tới món mà không bị gãy.
- **Đọc và kiểm**: dữ liệu đọc lên được `core` kiểm như bây giờ. Sai thì hủy cả giao dịch, báo `Save file <path> is corrupted at: <where>`.
- Nâng cấp, nạp món và kiểm nằm chung một giao dịch, nên file có dữ liệu sai không bị đổi một byte. Đã thử trên SQLite thật. Bật chế độ `WAL` sau khi giao dịch xong, vì bật là đã ghi vào file.

**Lưu**

- Một giao dịch: ghi `world.time`, xóa hết `digesting`, thêm hoặc sửa từng dòng `characters` theo `id`, xóa nhân vật không còn, rồi ghi lại `digesting`. Xóa `digesting` trước, vì nó trỏ tới nhân vật. Không xóa rồi tạo lại nhân vật, để sau này túi đồ trỏ tới nhân vật mà không bị mất theo. Thử cách xóa hết rồi ghi lại, nặng hơn cách này, trên máy này với 20 nhân vật, mỗi người 20 món đang ngấm: thường dưới 1 ms, chậm nhất 5 ms.
- Chế độ `WAL`, để công cụ khác đọc lâu cũng không chặn việc lưu. `synchronous = FULL`, để mất điện không mất lần đã lưu.
- Công cụ khác đang giữ quyền ghi thì chờ tối đa 200 ms, rồi in cảnh báo và để lần sau. Lâu hơn thì nhịp game bị khựng.
- Tắt bằng Ctrl+C thì lưu, đóng DB, gộp hết vào `city.db`. Sao lưu lúc này là chép một file. Đang chạy, hoặc vừa bị tắt ngang, thì đừng chép riêng `city.db`, vì dữ liệu mới có thể còn ở file phụ. Mở lại rồi tắt bằng Ctrl+C, sau đó mới chép. Ghi điều này vào [README.md](../README.md).
- [.gitignore](../.gitignore) bỏ qua `*.db` và `*.db-*`.

**Kiểm**

- Test chạy trên file thật trong thư mục tạm. Nhịp do test gọi.
- Tiêu chí `kill -9` và mở lần hai chạy bằng tiến trình thật, vì khóa là của tiến trình.
- Nạp món bị ngắt: test đưa vào danh sách mà món cuối có điểm lẻ 1,5. Bảng `STRICT` từ chối giữa giao dịch, rồi test xem danh sách cũ còn nguyên.
- Lưu một thế giới đã bớt một nhân vật đang ngấm đồ thì phải được. Chưa có lệnh nào xóa nhân vật, nên đây là test riêng của phần lưu, không phải tiêu chí.
- Nâng cấp: hàm mở DB nhận danh sách bước, test đưa vào danh sách có thêm một bước mẫu.

### Decisions

- **`node:sqlite`.** Why: có sẵn, không phải biên dịch gì khi cài. Giá phải trả: Node 26 mới xếp phần này là bản gần chính thức (release candidate), nên mọi lệnh gọi nằm gọn trong `database.ts`. Rejected: `better-sqlite3`, vì thêm một thư viện phải biên dịch theo từng máy. ORM, vì mới có năm bảng.
- **Một bảng cha, mỗi loại món một bảng con.** Why: loại nào cũng là món nên túi đồ chỉ cần biết `items`, mà mỗi loại vẫn có đúng cột của mình. Giá phải trả: đọc một món phải ghép hai bảng. Rejected: một bảng chung mọi cột, vì ghế có cột độ no luôn trống và không chặn được dữ liệu vô lý. Mỗi loại một bảng rời, vì túi đồ phải trỏ tới nhiều bảng. Cột thuộc tính JSON, vì SQLite không kiểm được bên trong.
- **Mỗi thứ một cột, không nhét JSON vào một ô.** Why: xem và tìm được bằng công cụ SQLite, sau này túi đồ trỏ tới nhân vật được. Rejected: một ô JSON cho cả thế giới, vì chỉ là file cũ đặt trong DB.
- **Mỗi lần lưu ghi cả thế giới.** Why: ít code, không thể quên một thay đổi, và đủ nhanh cho 20 nhân vật. Rejected: chỉ ghi phần đổi, vì phức tạp mà chưa cần. Xem lại ở feature thành phố, khi có túi đồ, và khi làm server nhiều người.
- **Khóa bằng file SQLite riêng.** Why: tự nhả khi tiến trình chết. Rejected: ghi mã tiến trình vào file, vì `kill -9` để lại khóa cũ. Khóa thẳng `city.db`, vì công cụ khác không đọc được nữa.
- **[items.toml](../data/items.toml) là bản gốc, DB là bản nạp.** Why: An chốt. Thay đổi món xem được trong PR, thế giới nào cũng chung một bộ món. Rejected: sửa thẳng trong DB, vì chưa có trang quản trị và phải sửa từng file. Xem lại khi có trang đó.
