# Database

## Goals

Danh sách món và thế giới nằm trong một file SQLite, thay cho `city.save.json`. Sau này túi đồ, đồ đạc, nhiều người chơi cần dữ liệu trỏ tới nhau và tìm được, file JSON không làm nổi. Lệnh `game` và luật chơi không đổi.

### In scope

**Dữ liệu nằm ở đâu**

| Dữ liệu | Nơi giữ |
| --- | --- |
| Danh sách món | DB, nạp từ các file CSV trong [data/](../data/) |
| Bảng chỉ số: khoảng, mức lúc đầu, tốc độ gốc, mốc | DB, nạp từ các file CSV trong [data/](../data/), xem [stats.md](stats.md) |
| Đồng hồ game, nhân vật, giá trị chỉ số, đồ đang ngấm | DB |
| Cài đặt thế giới | [settings.toml](../data/settings.toml), như cũ |
| Cổng, đường dẫn file | Biến môi trường, như cũ |
| Nhân vật đang chọn | File riêng của CLI, như cũ |
| Luật chơi, số nhân vật tối đa | Trong code, như cũ |

- Mỗi thế giới một DB, là một file. Món, nhân vật, và túi đồ sau này nằm chung file đó, để liên kết và lưu cùng lúc được. Tắt thế giới bằng Ctrl+C rồi chép hoặc xóa file đó là sao lưu hoặc làm lại. Sau này có nhiều thế giới thì mỗi thế giới một file riêng.
- File mặc định là `city.db` ở thư mục gốc, đổi bằng biến môi trường `SAVE`. Tắt rồi xóa `city.db` là có thế giới mới, kể cả khi file phụ cũ còn sót lại.
- `city.db` và mọi file phụ SQLite tạo cạnh nó không vào git.
- Game Core không biết có DB. Chỉ server đọc và ghi.

**Danh sách món**

- Không file nào có id số. Dòng nào cũng gọi bằng `code`, đã đặt thì không đổi. Id số do DB tự sinh, chỉ dùng trong DB. Lý do ở [stats.md#decisions](stats.md#decisions).
- Bản gốc là file CSV trong [data/](../data/), để sửa bằng bảng tính được, và mọi thay đổi xem lại được trong PR. Sửa món ở đây, không sửa trong DB:
  - [items.csv](../data/items.csv): phần chung, mỗi món một dòng. Cột `code`, `name`, `kind`, `weight`, `volume`, `durability_max`.
  - [consumables.csv](../data/consumables.csv): tính năng ăn uống được. Cột `item_code`, `action`, `digest_min`.
  - [item_effects.csv](../data/item_effects.csv): món tác động lên chỉ số nào. Cột `item_code`, `stat`, `mode`, `amount`. Ý nghĩa ở [health.md#in-scope](health.md#in-scope).
  - Số đo của món, đơn vị ghi ở đây, không nằm trong tên cột:
    - `weight`: kg, từ 0,01 đến 10000, tối đa 2 số lẻ. Tính cả vỏ chai, ly.
    - `volume`: lít, là chỗ món chiếm trong túi, từ 0,01 đến 10000, tối đa 2 số lẻ.
    - `durability_max`: số lần dùng của một cái mới, số nguyên 1 đến 10000. Để trống là không hao mòn, như đồ ăn. Độ bền còn lại của từng cái nằm ở `item_instances` sau này.
  - `item_code` trỏ tới `code` trong `items.csv`. `action` là `eat` hoặc `drink`, để giao diện chọn động tác.
- Ba file này thay `items.toml`.
- Các luật kiểm món đang có giữ nguyên. Thêm: `kind` phải là một loại game biết, bản này có `food` và `drink`, để trống hay khác là lỗi; `code` và `item_code` không được trùng trong `items.csv` và `consumables.csv`; tính năng phải trỏ tới món có trong `items.csv`, và món nào cũng phải có ít nhất một tính năng.
- Thiếu một trong ba file, file rỗng, hoặc danh sách không có món nào thì báo lỗi, không coi là xóa hết món.
- Món có phần chung là mã, tên, loại chính, cộng các tính năng. Bản này có loại `food`, `drink` và tính năng ăn uống được.
- Mỗi lần chạy `npm run dev`, DB được làm cho giống file: món mới thì thêm, món đổi thì sửa, món bị xóa khỏi file thì xóa. Sửa tay trong DB sẽ bị ghi đè.
- Nạp món cũng trọn vẹn: tắt ngang giữa chừng thì DB còn nguyên danh sách cũ, không nửa cũ nửa mới.
- Sau khi nạp, server chỉ dùng danh sách trong DB.
- Món đang ngấm giữ các tác động lúc ăn. Sửa hay xóa món không đổi phần đang ngấm.
- File sai thì báo tên file, số dòng, tên cột và lý do, không mở thế giới, DB không đổi. Ví dụ: `data/consumables.csv line 3, digest_min: must be an integer from 1 to 120`.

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
- Danh sách món viết bằng CSV. Cài đặt thế giới vẫn viết bằng TOML.
- File `city.db` có số phiên bản cũ hơn thì được nâng cấp, không còn bị từ chối.

### Out of scope

- Sự kiện vào DB: PR sau. [server.md](server.md) giữ nguyên phần file nhật ký.
- Đọc `city.save.json` của bản cũ. Bản này mở thế giới mới và không đụng file cũ, vì mới là bản thử.
- Trang quản trị, sửa món lúc đang chạy.
- Túi đồ, loại món khác như đồ đạc, tính năng khác như ném được: feature thành phố và sau đó. Bảng ở đây chừa sẵn chỗ, chưa tạo bảng nào cho chúng.
- Nhiều thế giới cùng lúc: chưa thuộc feature nào, mới là ý sau này trong [foundation.md](foundation.md).
- Nhiều người chơi, Postgres, sao lưu tự động.

### Acceptance criteria

- [x] Khi chạy `npm run dev` lần đầu, thì có file `city.db`, trong đó có đủ món của file cấu hình và nhân vật Na.
- [x] Khi đặt `SAVE`, thì file nằm đúng đường dẫn đó và không có `city.db` ở thư mục gốc.
- [x] Khi xóa `city.db` rồi chạy lại, dù còn file phụ của lần bị tắt ngang, thì có thế giới mới với Na ở chỉ số lúc đầu.
- [x] Khi thêm món "Cam", đổi điểm của phở và xóa xôi trong file cấu hình rồi chạy lại, thì `game item list` và DB đều đúng như file.
- [x] Khi Na đang ngấm phở mà đổi điểm hoặc xóa phở trong file cấu hình rồi chạy lại, thì phần đang ngấm không đổi.
- [x] Khi sửa tay một món trong DB rồi chạy lại, thì món đó trở về như file cấu hình.
- [x] Khi file cấu hình món sai, như điểm là chữ, trùng mã trong `items.csv` hay `consumables.csv`, `kind` để trống hay lạ, tính năng trỏ tới món không có, hoặc món không có tính năng nào, thì `npm run dev` báo tên file, số dòng, tên cột và lý do, không mở thế giới, DB không đổi.
- [x] Khi file món có BOM, xuống dòng kiểu Windows, đổi thứ tự cột, có dòng trống, hoặc tên món có dấu phẩy, thì vẫn đọc đúng.
- [x] Khi thiếu `items.csv`, `consumables.csv` hoặc `item_effects.csv`, file rỗng, hoặc chỉ có dòng tiêu đề, thì báo lỗi, không mở thế giới, và món trong DB còn nguyên.
- [x] Khi file món phân cách bằng dấu chấm phẩy, thiếu cột, thừa cột, trùng cột, hoặc không phải UTF-8, thì báo lỗi nói rõ lý do và không mở thế giới.
- [x] Khi chuyển sang CSV xong, thì `game item list` in ra y hệt trước đó.
- [x] Khi nạp món bị ngắt giữa chừng rồi mở lại, thì DB không bao giờ có danh sách nửa cũ nửa mới.
- [x] Khi có nhiều nhân vật đang chạy, ngủ, ngấm đồ ăn mà tắt rồi mở lại, thì mọi thứ y như lần lưu cuối, kể cả phần lẻ chưa đủ 1 điểm.
- [x] Khi tắt ngang bằng `kill -9` lúc đang chạy rồi mở lại, thì mở được, và thế giới đúng như lần lưu xong gần nhất. Test truyền nhịp vào, không chờ đồng hồ thật.
- [x] Khi đang chạy mà không lưu được, kể cả vì công cụ khác đang giữ quyền ghi, thì có cảnh báo ở terminal 1 và thế giới vẫn chạy. Hết lỗi thì lần lưu sau có đủ dữ liệu.
- [x] Khi file lưu hỏng, không phải SQLite, là SQLite của chương trình khác, hoặc có số phiên bản mới hơn, thì báo lỗi kèm đường dẫn, và file không đổi.
- [x] Khi file lưu là SQLite đúng phiên bản hoặc cũ hơn, nhưng có dữ liệu sai như chỉ số âm, thì báo lỗi kèm đường dẫn và chỗ sai, file không đổi một byte. Tính với file của lần tắt bình thường.
- [x] Khi mở file có số phiên bản cũ hơn, thì file được nâng cấp và thế giới còn nguyên. Chưa có bản cũ thật thì thử bằng một bước nâng cấp mẫu trong test.
- [x] Khi thế giới đang chạy và sau khi tắt ngang, thì `git status` không hiện file lưu hay file phụ nào.
- [x] Khi mở lần hai cùng file nhưng khác cổng, thì lần hai báo lỗi, thế giới đầu vẫn chạy và vẫn lưu. Có sửa file cấu hình món trước lần hai thì danh sách món của thế giới đầu cũng không đổi.
- [x] Khi thế giới đang chạy, thì công cụ SQLite khác đọc được tên và chỉ số của Na.
- [x] Khi tắt bằng Ctrl+C rồi chỉ chép `city.db` sang chỗ khác và mở bằng bản chép, thì thế giới y như lúc tắt. Sau khi tắt không còn file phụ `city.db-wal`.
- [x] Khi code của Game Core import DB, thì CI báo lỗi.
- [x] Khi chạy lại toàn bộ test cũ, thì vẫn qua. Chỉ sửa test vì hàm hay dạng file đổi, không đổi điều test kiểm: test đọc thẳng `city.save.json`, test đưa món bằng TOML, test của `encode`, `decode`, `parseItems`, và bảng các phần trong [parts.test.ts](../e2e/parts.test.ts).

## Solution

### Approach

**Thư mục**

```text
server/src/storage/database.ts      Khóa, mở, nâng cấp, giao dịch, đóng.
server/src/storage/migrations.ts    Các bước tạo và nâng cấp bảng, theo thứ tự.
server/src/storage/item-table.ts    Nạp và đọc món trong DB.
server/src/storage/world-table.ts   Ghi và đọc thế giới trong DB.
server/src/storage/csv.ts           Đọc một file CSV, kiểm dòng tiêu đề.
server/src/storage/stat-table.ts    Nạp và đọc chỉ số trong DB.
server/src/storage/rating-table.ts  Nạp và đọc chỉ số thẻ trong DB.
server/src/storage/space-table.ts   Nạp và đọc nơi, cửa, kiểu đi, việc trong DB.
server/src/storage/data-files.ts    Đọc các file CSV, đổi lỗi ra tên file và số dòng.
core/src/items/parse.ts             Kiểm món, ghép tính năng. Không biết CSV hay DB.
core/src/world/save.ts              Kiểm dữ liệu đọc lên có thành thế giới hợp lệ không, từng nhân vật do `characters` kiểm. Không còn JSON.
```

- DB dùng `node:sqlite` có sẵn trong Node 26, không thêm thư viện.
- `core` nhận dữ liệu thường, trả thế giới hoặc chỗ sai. Nó không biết dữ liệu đến từ đâu.
- `game` chỉ biết kiểu lưu thế giới trong [ports.ts](../server/src/game/ports.ts). [start.ts](../server/src/start.ts) mở DB và đọc thế giới lúc đầu, đóng lúc cuối. Bảng trong [parts.test.ts](../e2e/parts.test.ts) cho thêm `node:sqlite` và `csv-parse/sync`, chỉ cho `storage`.

**Bảng**

```mermaid
erDiagram
  items {
    int id PK "DB tự sinh"
    text code UK
    text kind "loại chính: food, drink"
    text name
    int position "thứ tự trong items.csv"
    real weight "kg"
    real volume "lít"
    int durability_max "trống: không hao mòn"
  }
  consumables {
    int item_id PK, FK
    text action "eat, drink"
    int digest_min
  }
  world {
    int id PK "luôn là 1"
    int time "thời gian đã qua, phần 1/20 giây"
  }
  characters {
    int id PK
    int position "thứ tự tạo"
    text name
    int height "cm"
    text activity
  }
  meals {
    int character_id PK, FK
    int position PK "thứ tự ăn"
    text item "mã món lúc ăn"
    int duration
    int elapsed
  }
  items ||--o| consumables : "nếu ăn uống được"
  characters ||--o{ meals : "đang ngấm"
```

- Nơi, cửa, kiểu đi, việc, và vị trí của nhân vật: [positions.md#approach](positions.md#approach).
- Tác động của món, của món đang ngấm, và chỉ số thẻ: bảng `item_effects`, `meal_effects`, `ratings` ở [health.md#approach](health.md#approach).
- Chỉ số, trạng thái sống, giờ ngủ và vết thương của nhân vật: các cột và bảng ở [body.md#approach](body.md#approach) và [stats.md#approach](stats.md#approach).
- Bảng nào cũng `STRICT`: sai kiểu là SQLite từ chối. Mọi cột `NOT NULL`, trừ các cột ghi "trống" ở [body.md#approach](body.md#approach) và [stats.md#approach](stats.md#approach).
- Chỉ số lưu bằng phần nhỏ, số nguyên, nên không mất phần lẻ.
- `meals.item` không trỏ tới `items`, vì món đang ngấm phải còn dù món đã bị xóa khỏi file cấu hình.

**Món: một loại chính, nhiều tính năng**

Game hướng tới đồ vật đa dạng. Một món thường làm được nhiều việc: chai bia vừa uống được vừa ném được. Nên chia ba lớp:

- `items`: phần món nào cũng có. `kind` là loại chính, để xếp nhóm và hiển thị, không quyết định món làm được gì.
- Tính năng: mỗi tính năng một bảng, khóa là id của món. Món có dòng ở bảng nào thì có tính năng đó, mỗi tính năng nhiều nhất một lần. Bản này chỉ có `consumables`.
- Trạng thái của từng cái cụ thể, như súng còn mấy viên: sau này, xem dưới.

Trong `core`, mỗi tính năng là một nhánh của union:

```ts
type Effect = {
	stat: StatCode;
	mode: "add" | "shift" | "boost";
	amount: number;
};
type Ability = {
	kind: "consumable";
	action: "eat" | "drink";
	effects: readonly Effect[];
	minutes: number;
};
// later: | { kind: "throwable"; damage: number } | { kind: "wearable"; slot: Slot } | ...

type Item = {
	readonly code: string;
	readonly name: string;
	readonly kind: "food" | "drink"; // later: | "weapon" | "furniture" | ...
	readonly weight: number;
	readonly volume: number;
	readonly durabilityMax: number | null;
	readonly abilities: readonly Ability[];
};
```

- Thêm một tính năng: một bước nâng cấp tạo bảng, một nhánh trong `Ability`. Type check chỉ ra mọi `switch` chưa xử lý. Không sửa bảng `items` và các bảng cũ.
- Lệnh `use` tìm tính năng dùng được của món, bản này là `consumable`. Món không có thì báo lỗi `not-usable`. Bản này chưa có món nào như vậy.
- Bộ máy sức khỏe vẫn chỉ nhận mã, các tác động, số phút. Nó không biết có loại hay tính năng.

Hướng cho túi đồ sau này. Không làm ở bản này, chi tiết chốt lúc làm:

```mermaid
erDiagram
  items ||--o| consumables : "ăn uống được"
  items ||--o| throwables : "ném được"
  items ||--o| firearms : "bắn được"
  characters ||--|| containers : "túi"
  containers ||--o{ item_stacks : "chứa"
  containers ||--o{ item_instances : "chứa"
  items ||--o{ item_stacks : "món nào"
  items ||--o{ item_instances : "món nào"
  item_instances ||--o| firearm_states : "còn mấy viên"
```

- `containers`: thứ gì đựng được đồ, như túi, cốp xe, tủ nhà. Chuyển đồ là đổi `container_id`.
- `item_stacks`: món cái nào cũng như cái nào, gộp theo số lượng, như đồ ăn.
- `item_instances`: món mỗi cái một khác, mỗi cái một dòng có mã riêng, như súng, xe, chìa khóa. Trạng thái riêng nằm ở bảng theo tính năng, như `firearm_states`.
- Túi chỉ trỏ tới `items`, nên không phải sửa khi thêm loại hay tính năng. Đã thử các bảng này trên SQLite thật: bia có hai tính năng cùng lúc, hai khẩu súng cùng loại có số đạn khác nhau, và DB chặn việc xóa món đang có người giữ. Khi đó bỏ món khỏi CSV thì không mở thế giới và báo tên món, để đồ của người chơi không tự mất. Bản này chưa có túi nên chưa gặp, spec của túi đồ sẽ chốt lại.

- Hình của món không nằm trong `core`, server hay DB. Mỗi giao diện tự giữ hình và tra theo `code`, chưa có hình thì hiện hình mặc định. Nhờ vậy mỗi giao diện vẽ một kiểu được.

**Đọc CSV**

- Dùng thư viện `csv-parse`, không kéo theo thư viện nào khác. Nó lo dấu phẩy và ngoặc kép trong tên, và cho biết số dòng.
- Nhận file lưu từ bảng tính: có BOM hay không, xuống dòng kiểu Windows hay Linux, thứ tự cột tùy ý. Bỏ qua dòng trống và cột thừa trống hoàn toàn.
- Server tự kiểm dòng tiêu đề, vì đã thử thấy thư viện bỏ qua hai lỗi này: thiếu cột, thừa cột có chữ, hay trùng cột thì báo lỗi. File phân cách bằng dấu chấm phẩy, Excel ở máy tiếng Việt hay lưu kiểu này, thì báo riêng: `must be separated by commas, not semicolons`.
- File không phải UTF-8 thì báo lỗi, không đoán. Đoán sai là hỏng dấu tiếng Việt trong tên món.
- Server đổi mỗi dòng thành các ô chữ. `core` kiểm ô và trả vị trí gồm bảng nào, dòng thứ mấy, cột nào. Server đổi vị trí đó ra tên file và số dòng.

**Mở thế giới**

```mermaid
flowchart TD
  config[Đọc và kiểm cài đặt, danh sách món] --> port[Mở cổng]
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
- **Khóa**: mở file `city.db-lock` cạnh DB và giữ giao dịch `EXCLUSIVE` trên đó tới khi tắt. Hệ điều hành tự nhả khi tiến trình chết, kể cả `kill -9`, nên không có khóa cũ còn sót. Khóa nằm ở file riêng để công cụ khác vẫn đọc được `city.db`. Tên khác nhau của cùng một file, như symlink, vẫn gặp đúng một khóa. Bị khóa thì báo `Save file <path> is already in use by another world.`
- **Kiểm file**: chưa có file, hoặc file 0 byte, là thế giới mới. File phụ cũ còn sót cạnh nó thì SQLite tự bỏ, không phát lại: đã thử với `kill -9` rồi xóa `city.db`, tiêu chí ở trên giữ cho đúng mãi. Có file thì mở chỉ đọc, xem hai số trong đầu file:
  - `application_id` khác số của game: không phải file của game, từ chối.
  - `user_version` lớn hơn bản đang chạy: do bản mới hơn tạo, từ chối.
- **Nâng cấp**: `migrations.ts` là một danh sách. Bước thứ n đưa file từ phiên bản n-1 lên n. Lỗi thì file còn nguyên bản cũ. Bước đã vào `main` thì không sửa nữa, chỉ thêm bước mới.
- **Nạp món và chỉ số**: thêm hoặc sửa từng món theo `code`, rồi xóa món không còn trong file. Không xóa hết món rồi ghi lại, để sau này túi đồ trỏ tới món mà không bị gãy. Dòng tính năng thì xóa hết rồi ghi lại, vì không gì trỏ tới nó. Đọc lên lại đi qua đúng hàm kiểm món của `core`.
- **Đọc và kiểm**: dữ liệu đọc lên được `core` kiểm như bây giờ. Sai thì hủy cả giao dịch, báo `Save file <path> is corrupted at: <where>`.
- Nâng cấp, nạp món và kiểm nằm chung một giao dịch, nên file có dữ liệu sai không bị đổi một byte. Đã thử trên SQLite thật. Bật chế độ `WAL` sau khi giao dịch xong và file được nhận, vì bật là đã ghi vào file.
- Ngoại lệ: lần trước bị tắt ngang thì SQLite được gộp phần đã lưu ở file phụ vào `city.db` khi mở, kể cả khi sau đó file bị từ chối. Đó là dữ liệu đã lưu từ trước, không phải thay đổi mới.
- Chữ in ra theo bảng từ ở [cli.md](cli.md). File lưu là `save file`.

**Lưu**

- Một giao dịch: ghi `world.time`, xóa hết `meal_effects`, `meals`, `injuries`, `character_stats`, thêm hoặc sửa từng dòng `characters` theo `id`, xóa nhân vật không còn, rồi ghi lại các bảng kia. Xóa các bảng đó trước, vì chúng trỏ tới nhân vật. Không xóa rồi tạo lại nhân vật, để sau này túi đồ trỏ tới nhân vật mà không bị mất theo. Thử cách xóa hết rồi ghi lại, nặng hơn cách này, trên máy này với 20 nhân vật, mỗi người 20 món đang ngấm: thường dưới 1 ms, chậm nhất 5 ms.
- Chế độ `WAL`, để công cụ khác đọc lâu cũng không chặn việc lưu. `synchronous = FULL`, để mất điện không mất lần đã lưu.
- Công cụ khác đang giữ quyền ghi thì chờ tối đa 200 ms, rồi in cảnh báo và để lần sau. Lâu hơn thì nhịp game bị khựng.
- Tắt bằng Ctrl+C thì lưu, đóng DB, gộp hết vào `city.db`. Sao lưu lúc này là chép một file. Đang chạy, hoặc vừa bị tắt ngang, thì đừng chép riêng `city.db`, vì dữ liệu mới có thể còn ở file phụ. Mở lại rồi tắt bằng Ctrl+C, sau đó mới chép. Ghi điều này vào [README.md](../README.md).
- [.gitignore](../.gitignore) bỏ qua `*.db` và `*.db-*`. Giữ dòng `*.save.json`, vì file lưu cũ còn nằm trên máy.
- [README.md](../README.md) đang dặn xóa `city.save.json` để làm lại từ đầu: đổi thành `city.db`.
- [README.md](../README.md) mô tả từng cột của các file CSV, thay cho ghi chú trong file cũ, và dẫn tới các file đó thay cho `items.toml`. Có dặn: lưu CSV bằng dấu phẩy và UTF-8.

**Kiểm**

- Test chạy trên file thật trong thư mục tạm. Nhịp do test gọi.
- Tiêu chí `kill -9`, Ctrl+C rồi chép file, và mở lần hai chạy bằng tiến trình thật, vì khóa là của tiến trình.
- Nạp món bị ngắt: test đưa vào danh sách mà món cuối có hai dòng cùng tính năng. Khóa của bảng từ chối giữa giao dịch, rồi test xem danh sách cũ còn nguyên.
- Lưu một thế giới đã bớt một nhân vật đang ngấm đồ thì phải được. Chưa có lệnh nào xóa nhân vật, nên đây là test riêng của phần lưu, không phải tiêu chí.
- Nâng cấp: hàm mở DB nhận danh sách bước, test đưa vào danh sách có thêm một bước mẫu.

### Decisions

- **`node:sqlite`.** Why: có sẵn, không phải biên dịch gì khi cài. Giá phải trả: Node 26 mới xếp phần này là bản gần chính thức (release candidate), nên mọi lệnh gọi nằm gọn trong `server/src/storage/`. Rejected: `better-sqlite3`, vì thêm một thư viện phải biên dịch theo từng máy. ORM, vì bảng còn ít.
- **Ghép tính năng, không kế thừa sâu.** Why: An muốn đồ vật đa dạng, và một món có thể làm nhiều việc cùng lúc. Giá phải trả: đọc một món phải ghép nhiều bảng, và DB không chặn được cách ghép vô lý như ghế ăn được, phải nhìn ra lúc review file cấu hình. Rejected: mỗi món đúng một loại con, vì chai bia không thể vừa là đồ uống vừa là đồ ném. Một bảng chung mọi cột, vì hầu hết cột sẽ trống. Cột thuộc tính JSON, vì SQLite không kiểm được bên trong.
- **Danh sách món viết bằng CSV, mỗi tính năng một file.** Why: An chọn. Sửa bằng bảng tính, nhìn một bảng là thấy hết, mỗi món một dòng trong PR, và mỗi file khớp một bảng trong DB. Giá phải trả: CSV không ghi chú được, nên ý nghĩa các cột nằm ở [README.md](../README.md), và một món nằm ở nhiều file. Rejected: TOML, vì dài và khó so các món với nhau. Một file CSV chung mọi cột, vì thêm tính năng là thêm nhiều cột trống.
- **`csv-parse` để đọc CSV.** Why: ngoặc kép, BOM và số dòng dễ viết sai. Rejected: tự cắt theo dấu phẩy, vì tên có dấu phẩy là hỏng.
- **Mỗi thứ một cột, không nhét JSON vào một ô.** Why: xem và tìm được bằng công cụ SQLite, sau này túi đồ trỏ tới nhân vật được. Rejected: một ô JSON cho cả thế giới, vì chỉ là file cũ đặt trong DB.
- **Mỗi lần lưu ghi cả thế giới.** Why: ít code, không thể quên một thay đổi, và đủ nhanh cho 20 nhân vật. Rejected: chỉ ghi phần đổi, vì phức tạp mà chưa cần. Xem lại ở feature thành phố, khi có túi đồ, và khi làm server nhiều người.
- **Khóa bằng file SQLite riêng.** Why: tự nhả khi tiến trình chết. Rejected: ghi mã tiến trình vào file, vì `kill -9` để lại khóa cũ. Khóa thẳng `city.db`, vì công cụ khác không đọc được nữa.
- **File CSV là bản gốc, DB là bản nạp.** Why: An chốt. Thay đổi món xem được trong PR, thế giới nào cũng chung một bộ món. Rejected: sửa thẳng trong DB, vì chưa có trang quản trị và phải sửa từng file. Giá phải trả: khi có túi đồ, không bỏ được món đang có người giữ khỏi CSV. Xem lại khi có trang đó.
