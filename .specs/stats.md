# Chỉ số

## Goals

Mỗi chỉ số của cơ thể là một thứ có tên, mức và tốc độ riêng, ghi trong bảng, không nằm trong code. Người làm game chỉnh số bằng bảng tính, sau này bằng trang quản trị. Kèm hai việc: sức giờ có tác dụng thật, và tên trong code rõ hơn.

Luật ngấm, xỉu, chết ở [game-core.md](game-core.md), [body.md](body.md) và [health.md](health.md). File này nói chỉ số là gì và chỉnh ở đâu.

### In scope

**Chỉ số và giá trị**

- Chỉ số là định nghĩa chung cho mọi người, như món. Có đúng mười hai: `satiety`, `hydration`, `energy`, `stamina`, `blood`, `heart_rate`, `temperature`, `fat`, `muscle`, `hygiene`, `alcohol`, `toxin`. Năm mã `heart_rate`, `temperature`, `hygiene`, `alcohol`, `toxin` có luật ở [health.md](health.md). Hai mã đầu là no và khát: mã gọi tên trạng thái của người, không gọi tên thứ ăn vào.
- Giá trị là mức hiện tại của một chỉ số ở một nhân vật. Nhiều nhân vật, nhiều chỉ số, nối với nhau qua bảng giá trị.
- Số chỉnh được trong bảng. Luật vẫn là code: tiêu hóa, mất máu, xỉu, giờ ngủ, ảnh hưởng của mỡ và cơ. Vì vậy thêm một chỉ số mới vẫn phải viết code.

**Bảng [stats.csv](../data/stats/stats.csv)**, mỗi chỉ số một dòng, thứ tự dòng là thứ tự hiện ra:

| Cột | Ý nghĩa |
| --- | --- |
| `code` | Mã, một trong mười hai mã trên |
| `name` | Tên hiện ra, 1 đến 16 ký tự. Khung theo dõi chỉ hiện 11 ký tự đầu |
| `unit` | Đơn vị, 1 đến 3 ký tự, như `%`, `kg`, `bpm`. Chỉ để hiện ra, luật không đọc |
| `decimals` | Số lẻ hiện trên thanh, 0 hoặc 1. Mốc so với số đang hiện |
| `enabled` | `yes` hoặc `no` |
| `min`, `max` | Mức thấp nhất, cao nhất. Số nguyên 0 đến 999, cách nhau ít nhất 10 |
| `start` | Mức của nhân vật mới. Với mỡ và cơ, đây cũng là mức bình thường |
| `respawn` | Mức sau hồi sinh. Để trống là giữ nguyên |
| `stand`, `walk`, `run`, `sleep`, `train` | Tốc độ gốc ở từng hoạt động, mỗi phút, theo đơn vị của chỉ số, -500 đến 500, tối đa 2 số lẻ |
| `pull` | Mỗi phút chỉ số tự về `start` bao nhiêu phần trăm quãng đường, số nguyên 0 đến 600. 0 là không tự về. Xem [health.md#in-scope](health.md#in-scope) |

- Mỡ và cơ đo bằng kg, nhịp tim bằng bpm, thân nhiệt bằng °C, còn lại bằng %. Một "điểm" ở mọi spec là một đơn vị của chỉ số đó: 1%, 1 kg, 1 bpm hay 1°C.
- Trên màn hình, đơn vị viết liền sau số: `61.8kg`, `72bpm`, `37.0°C`. Cột `unit` chỉ có trong CSV và DB, `game stat list` không có cột riêng cho nó.
- Mã không kèm đơn vị: `fat`, không phải `fat_kg`.
- Chiều cao, cân nặng, BMI, phần trăm mỡ, và ba chỉ số thẻ không phải chỉ số. Xem [body.md#in-scope](body.md#in-scope) và [health.md#in-scope](health.md#in-scope).

**Bảng [thresholds.csv](../data/stats/thresholds.csv)**, mỗi mốc một dòng, cột `stat`, `code`, `points`:

| Chỉ số | Mốc, từ thấp lên cao |
| --- | --- |
| `satiety` | `fed` 50: đủ no để mỡ, cơ hồi về mức bình thường |
| `energy` | `tired` 20: dưới mốc là mệt |
| `fat` | `thin` 6: dưới mốc là gầy. `heavy` 24: từ mốc là béo |
| `muscle` | `faint` 18: hết no, hết mỡ mà dưới mốc thì xỉu. `thin` 21, `muscular` 43 |
| `blood` | Dưới `dead` 50 thì chết, dưới `faint` 60 thì xỉu. Cứu tới `wake` 65 thì xong. Dưới `weak` 70 là yếu, dưới `dizzy` 85 là choáng |
| `heart_rate` | `dizzy` 180: từ mốc là choáng, kéo dài thì xỉu |
| `temperature` | Dưới `cold` 35 là lạnh, từ `overheated` 39 là nóng quá |
| `hygiene` | `smelly` 30: dưới mốc là hôi |
| `alcohol` | Từ `drunk` 30 là say, từ `faint` 70 thì xỉu, từ `dead` 95 thì chết |
| `toxin` | Từ `sick` 20 là đau bụng, từ `severe` 50 thì mất máu, từ `faint` 70 thì xỉu, từ `dead` 95 thì chết |

- Mọi mốc nằm trong `min` đến `max` của chỉ số. Trong một chỉ số, mốc sau phải cao hơn mốc trước. `wake` không được cao hơn mức lúc đầu và mức sau hồi sinh, để không ai vừa tạo đã xỉu. Với nhịp tim, rượu, độc thì mốc đầu phải cao hơn hai mức đó.
- Thiếu dòng, thừa mã lạ, trùng, hay số ngoài khoảng: báo tên file, số dòng, tên cột, lý do, không mở thế giới, DB không đổi. Như file món.
- Sửa file rồi chạy lại `npm run dev` là có tác dụng. Giá trị đã lưu nằm ngoài khoảng mới thì về mức gần nhất.
- Mọi luật nói chỉ số "bằng 0", "về 0" hay "đầy 100", ở đây và ở các spec khác, là nói số mặc định: đổi `min`, `max` thì tính theo `min`, `max` mới.
- `enabled` là `no`: chỉ số đứng ở `start`, không hiện, không luật nào đổi được nó. Lệnh đặt chỉ số báo lỗi. Luật nào đọc nó thì đọc thấy mức `start`, không có luật riêng cho từng chỉ số. Với số của bản này nghĩa là:
  - Tắt no hay khát: không bao giờ đói hay khát, coi như đủ no. Món chỉ cộng chỉ số đã tắt thì báo đã đủ.
  - Tắt sức: không bao giờ mệt. Tắt hơi: chạy, tập không bao giờ hết hơi.
  - Tắt mỡ hay cơ: luôn ở mức bình thường, không làm nhanh hay chậm tốc độ nào, không xỉu vì đói.
  - Tắt nhịp tim, thân nhiệt, độ sạch, rượu, độc: không bao giờ có nhãn hay hậu quả của nó.

**Món tác động lên chỉ số nào**

- Món tác động được lên mọi chỉ số, mỗi tác động một dòng trong [item_effects.csv](../data/items/item_effects.csv). Các kiểu tác động ở [health.md#in-scope](health.md#in-scope).
- Khối lượng, thể tích, độ bền là số đo của món, không phải chỉ số của người. Chúng là cột trong [items.csv](../data/items/items.csv), xem [database.md#in-scope](database.md#in-scope).

**`code` và id**

- Áp dụng cho mọi file CSV: không có cột id số. Mỗi dòng có `code` duy nhất, đã đặt thì không đổi. Dòng nối tới dòng khác bằng `code`.
- DB tự sinh id số, chỉ dùng bên trong DB. CSV, lệnh, giao diện, trang quản trị sau này gọi bằng `code`.
- Mỗi lần mở thế giới, DB được làm cho giống CSV theo `code`, id số giữ nguyên.

**Sức**

- Thức thì sức giảm 0,9 điểm mỗi phút. Từ 100, thức khoảng 2 ngày trong game là cạn, trước đây hơn 6 ngày. Chạy giảm 1,8, tập giảm 3. Ngủ hồi 3 mỗi phút, một đêm 16 phút trong khung giờ ngủ hồi 72.
- Sức dưới 20 là `tired`: hơi hồi chậm đi 50%, cộng chung vào phần trăm hồi hơi rồi mới chặn 50% đến 150%. Ngủ vẫn hồi sức như thường.
- Sức bằng 0, tức chạm `min`, là `exhausted`: không chạy, không tập được. Đang chạy hay tập thì tự chuyển sang đi bộ, có sự kiện. Vẫn đi, ăn, ngủ được. Không ngất vì mệt.

**Tên**

- Tên nói thứ đó là gì, đủ chung để dùng lại cho thú nuôi hay NPC sau này. Một khái niệm một từ, trong lệnh, code và DB:

| Trước | Giờ | Lý do |
| --- | --- | --- |
| `Stat` là mã | `Stat` là chỉ số, `StatCode` là mã | Giống `Item` và `code` của món |
| `character_vitals` | `character_stats` | Đúng là nhân vật nối với chỉ số |
| `Digesting`, bảng `digesting` | `Meal`, bảng `meals` | Gọi tên vật, không gọi tên việc |
| Lệnh `hurt` | `injure` | Cùng từ với `injury`, `injured` |
| `aided` | `reviving` | Cùng từ với lệnh `revive` |

- `energy`, `stamina`, `use` giữ nguyên: đã chung sẵn.

**Lệnh**

- `game stat list`: mọi chỉ số, khoảng, mức lúc đầu, tốc độ từng hoạt động, `pull`, các mốc. Số nào cũng kèm đơn vị.

### Out of scope

- Trang quản trị. Khi có, trang sửa thẳng trong DB, lúc đó chốt lại bản gốc là CSV hay DB.
- Tài khoản, tên và tag, một tài khoản nhiều nhân vật: làm cùng server và đăng nhập.
- Thêm chỉ số mới như tâm trạng, bàng quang.
- Chỉnh các hằng số của luật: hệ số giờ ngủ 1,5, thời gian khát, tốc độ cứu, phần trăm của mỡ và cơ, mức nôn và sốt.

### Acceptance criteria

- [x] Khi sửa mức lúc đầu, tốc độ, mốc trong CSV rồi mở lại, thì nhân vật và nhãn theo số mới, không sửa code.
- [x] Khi đổi `min`, `max` của no thành 10 và 200, thì no 100 vẫn ăn phở được, no dừng ở 10 và hiện `hungry`, đặt 9 thì báo lỗi.
- [x] Khi đổi `min` của sức thành 10, thì sức 10 là `exhausted` và chạy báo lỗi. Khi mốc `tired` thấp hơn `min`, thì báo lỗi.
- [x] Khi tắt máu, thì không có thanh máu, bị thương không mất máu, người đang ít máu không xỉu, đặt máu báo lỗi.
- [x] Khi tắt từng chỉ số còn lại rồi vừa chạy vừa chờ 10 phút, thì nó đứng ở `start`, không có trong danh sách thanh, không sinh nhãn. Tắt hơi thì vẫn đang chạy. Tắt no thì ăn phở báo đã đủ.
- [x] Khi giảm `max` dưới mức đã lưu, thì giá trị về đúng `max`.
- [x] Khi file có tên trống, khoảng sai, tốc độ sai, mã lạ, mã trùng, thiếu chỉ số, thiếu mốc, mốc không tăng dần, thì báo đúng bảng, dòng, cột.
- [x] Khi file mốc sai, thì `npm run dev` báo tên file, số dòng, tên cột, DB không đổi một byte.
- [x] Khi sửa CSV rồi mở lại, thì id số của chỉ số trong DB giữ nguyên.
- [x] Khi mở DB của bản có bảy chỉ số, thì giá trị bảy chỉ số, thời gian khát, việc đang được cứu còn nguyên.
- [x] Khi sức 100 mà đứng từ 06:00, thì sau 90 phút còn trên 0, sau 96 phút là 0.
- [x] Khi hơi 0 mà đứng 1 phút, thì sức 50 cho hơi 30, sức 19 cho hơi 15.
- [x] Khi sức 0, thì chạy và tập báo lỗi, đi bộ được. Đang chạy hay tập thì thành đi bộ, có sự kiện. Ngủ từ 06:00 trong 5 phút, ngoài khung giờ ngủ, thì sức 15.
- [x] Khi gõ `game stat list`, thì thấy đủ mười hai chỉ số và các mốc, số kèm đơn vị.
- [x] Khi đơn vị để trống hay dài hơn 3 ký tự, thì báo đúng cột `unit`. `decimals` 3 hay `pull` -1 thì báo đúng cột đó.
- [x] Khi mức lúc đầu của độc bằng mốc `sick`, thì báo lỗi ở mốc.
- [x] Khi mở DB của bản dùng `food`, `water` và mỡ, cơ từ 0 đến 100, thì no, khát, id số còn nguyên, mỡ 30 thành 12 kg, cơ 30 thành 28 kg.

## Solution

### Approach

**Trong `core`**

```text
core/src/health/stats.ts   Chỉ số là gì, mỗi chỉ số có mốc nào.
core/src/stats/parse.ts    Kiểm hai bảng, ghép mốc vào chỉ số.
core/src/shared/rows.ts    Kiểm từng dòng, từng ô. Món và chỉ số dùng chung.
```

```ts
type StatOf<S extends StatCode> = {
	readonly code: S;
	readonly name: string;
	readonly unit: string;
	readonly decimals: number;
	readonly enabled: boolean;
	readonly min: number;
	readonly max: number;
	readonly start: number;
	readonly respawn: number | null;
	readonly rates: Readonly<Record<Activity, number>>;
	readonly pull: number;
	readonly thresholds: Readonly<Record<ThresholdCode<S>, number>>;
};
type Stats = { readonly [S in StatCode]: StatOf<S> };
```

- Mốc của mỗi chỉ số khai ở `STAT_THRESHOLDS`. Code gọi `stats.blood.thresholds.faint`, gõ sai tên mốc là type check báo.
- `Rules` gồm món, chỉ số, chỉ số thẻ, cài đặt. `apply` và `advance` cùng nhận `Rules`. Bộ máy sức khỏe nhận `Stats`, vẫn không import gì bên ngoài.
- Tên hiện ra đi kèm từng thanh và từng sự kiện, CLI không giữ bảng tên chỉ số.

**Trong DB**, bước nâng cấp thứ ba, thêm `unit` ở bước thứ năm, `decimals` và `pull` ở bước thứ sáu:

```mermaid
erDiagram
  stats {
    int id PK "DB tự sinh"
    text code UK
    int position
    text name
    text unit
    int decimals
    int enabled
    int min
    int max
    int start
    int respawn "trống: giữ nguyên"
    real stand
    real walk
    real run
    real sleep
    real train
    int pull
  }
  thresholds {
    int stat_id PK, FK
    text code PK
    int points
  }
  character_stats {
    int character_id PK, FK
    int stat_id PK, FK
    int parts
  }
  stats ||--o{ thresholds : ""
  stats ||--o{ character_stats : ""
  characters ||--o{ character_stats : ""
```

- Giá trị chuyển từ `character_vitals` sang `character_stats`. `dry` chuyển về `characters`, vì nó là bộ đếm, không phải chỉ số.
- `items` có thêm id số do DB sinh, `consumables` trỏ bằng `item_id`. `meals.item` vẫn giữ `code`, xem [database.md#approach](database.md#approach).
- Bước thứ sáu: thêm năm chỉ số mới, mọi nhân vật cũ nhận mức lúc đầu, xem [health.md#approach](health.md#approach).
- Bước thứ năm: đổi mã `food` thành `satiety`, `water` thành `hydration`, giữ id số. Mỡ cũ nhân 0,4 ra kg. Cơ cũ nhân 0,5 rồi cộng 13 ra kg.
- Nạp CSV: thêm hoặc sửa `stats` theo `code`, xóa rồi ghi lại `thresholds`. Đọc lên lại đi qua đúng hàm kiểm của `core`.

### Decisions

- **Số ở bảng, luật ở code.** Why: chỉnh cân bằng không cần lập trình, còn luật thì type check và test giữ được. Rejected: luật cũng thành dữ liệu, vì thành một ngôn ngữ lập trình thứ hai, khó thử, khó đọc.
- **Tập mã chỉ số đóng trong code.** Why: luật gọi tên từng chỉ số, thiếu một mã là game sai. Rejected: mã tự do, vì chỉ số không có luật thì chỉ là một con số trôi.
- **`code` ở ngoài, id số ở trong DB.** Why: người đọc hiểu, hai người cùng sửa CSV không giẫm số của nhau, và DB nối bảng nhanh. Rejected: id số trong CSV, vì phải tự canh không trùng.
- **Mỗi hoạt động một cột, không phải bảng riêng.** Why: nhìn một dòng là thấy hết một chỉ số. Rejected: bảng `stat_rates`, vì 60 dòng khó đọc. Đổi lại, thêm hoạt động là thêm cột.
- **Mệt không làm ngủ hồi chậm.** Why: không thành vòng xoáy càng mệt càng khó khỏe. Rejected: trừ cả hai như khi choáng.
- **Mỡ và cơ đo bằng kg.** Why: An chọn. Nhìn là hiểu, cộng thẳng ra cân nặng được. Cái giá: phải đổi mọi số đã cân bằng và dữ liệu đã lưu. Rejected: 0 đến 100, vì không ai biết mỡ 30 là bao nhiêu.
- **Đơn vị nằm ở cột `unit`, không nằm trong mã.** Why: đổi đơn vị thì mã không đổi, mọi mã cùng một kiểu. Rejected: `fat_kg`, vì mã đã đặt thì không đổi được nữa.
