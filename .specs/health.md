# Sức khỏe

## Goals

Ăn uống có hại, có lợi như thật: đồ thiu làm đau bụng, rượu làm say, cà phê làm tim nhanh, món nhiều đạm giúp lên cơ. Người chơi đọc cơ thể như đọc bảng đo: nhịp tim, thân nhiệt, độ sạch, rượu, độc. Vóc dáng thành chỉ số thẻ như game bóng đá: tốc độ, sức mạnh, sức bền.

Mở rộng [body.md](body.md). Chỉ số là gì, chỉnh ở đâu: [stats.md](stats.md). Phút là phút thật ở tốc độ bình thường.

### In scope

**Năm chỉ số mới**

| Chỉ số | Mã | Đơn vị | Khoảng | Lúc đầu | Sau hồi sinh |
| --- | --- | --- | --- | --- | --- |
| Nhịp tim | `heart_rate` | bpm | 30 đến 220 | 70 | 70 |
| Thân nhiệt | `temperature` | °C | 30 đến 43 | 37 | 37 |
| Độ sạch | `hygiene` | % | 0 đến 100 | 80 | 100 |
| Rượu trong máu | `alcohol` | % | 0 đến 100 | 0 | 0 |
| Độc trong người | `toxin` | % | 0 đến 100 | 0 | 0 |

- Vẫn chỉ lưu sống và chết. Say, đau bụng, sốt, lạnh, hôi là nhãn tính từ số.
- Không trùng với máu. Máu là còn bao nhiêu, nhịp tim là tim đập nhanh cỡ nào. Hết máu thì chết, tim nhanh thì mau mệt.

**Nhịp tim và thân nhiệt luôn về mức của lúc này**

- Hai chỉ số này không giảm đều. Mỗi phút chúng đi một phần quãng đường tới đích: nhịp tim 200%, thân nhiệt 20%. Càng gần đích càng chậm.
- Đích theo hoạt động:

| Chỉ số | Đứng | Đi bộ | Chạy | Ngủ | Tập |
| --- | --- | --- | --- | --- | --- |
| Nhịp tim, bpm | 70 | 90 | 150 | 60 | 140 |
| Thân nhiệt, °C | 37 | 37,25 | 38,25 | 36,75 | 38 |

- Đích nhịp tim cộng thêm:
  - 1 bpm cho mỗi điểm máu đã mất.
  - 10 bpm cho mỗi độ trên 38°C.
  - 10 bpm khi say.
  - Phần của món đang ngấm, như nước tăng lực +30.
- Đích thân nhiệt cộng 2,5°C khi đau bụng, tức là sốt.
- Tim nhanh hơn mức hoạt động đang cần thì tụt hơi nhanh hơn: +1% cho mỗi bpm dư. Cộng chung vào phần trăm tụt hơi, rồi mới chặn 50% đến 150%.

**Mốc và hậu quả**

| Khi | Nhãn | Hậu quả |
| --- | --- | --- |
| Nhịp tim từ 180 | `dizzy` | Như choáng vì mất máu. Liên tục 2 phút thì xỉu. Liên tục 5 phút mà đang say thì chết |
| Thân nhiệt từ 39 | `overheated` | Tim nhanh, theo luật ở trên |
| Thân nhiệt dưới 35 | `cold` | Chưa có hậu quả. Chưa có gì làm lạnh, chỉ đặt bằng lệnh để thử |
| Độ sạch dưới 30 | `smelly` | Chưa có hậu quả. Để người khác thấy, khi có nhiều người |
| Rượu từ 30 | `drunk` | Khát nhanh thêm 50%, tim nhanh |
| Rượu từ 70, từ 95 | | Xỉu, chết |
| Độc từ 20 | `sick` | Nôn: mỗi phút mất thêm 1 điểm no, 1,5 điểm khát. Sốt |
| Độc từ 50 | | Mất 0,5 điểm máu mỗi phút, máu không tự hồi |
| Độc từ 70, từ 95 | | Xỉu, chết |

- Rượu và độc tự giảm 1 điểm mỗi phút.
- Độ sạch giảm mỗi phút: đứng 0,5, đi bộ 0,6, ngủ 0,3, chạy và tập 2.
- Chưa có chỗ tắm. Độ sạch chỉ lên lại khi hồi sinh, hoặc bằng lệnh để thử.
- Nguyên nhân xỉu, chết xét theo thứ tự: mất máu, ngộ độc, rượu, tim, khát, đói.
- Cứu người:
  - Rượu và độc giảm 10 điểm mỗi phút.
  - Món đang ngấm thôi làm tim nhanh, để tỉnh rồi không xỉu lại ngay.
  - No tăng nhờ được cứu thì không thành mỡ. Chỉ đồ ăn dư mới thành mỡ.
  - Xong khi đủ mọi điều kiện ở [body.md#in-scope](body.md#in-scope), hết say, hết đau bụng, và nhịp tim dưới 180.
- Năm nhãn `drunk`, `sick`, `overheated`, `cold`, `smelly` có sự kiện lúc bắt đầu và lúc hết.

**Món tác động lên chỉ số nào**

- Mỗi tác động là một dòng trong [item_effects.csv](../data/items/item_effects.csv): món nào, chỉ số nào, kiểu gì, bao nhiêu. Một món tác động lên nhiều chỉ số, một chỉ số chịu nhiều món.

| Cột | Ý nghĩa |
| --- | --- |
| `item_code` | Mã món, phải có trong [consumables.csv](../data/items/consumables.csv) |
| `stat` | Mã chỉ số, chỉ số nào cũng được |
| `mode` | `add`, `shift` hoặc `boost` |
| `amount` | Từ -100 đến 100, khác 0, tối đa 2 số lẻ |

| Kiểu | Nghĩa | Ví dụ |
| --- | --- | --- |
| `add` | Ngấm dần từng ấy điểm, hết trong `digest_time`. Âm là mất dần | Phở +40 no. Mực khô -15 khát |
| `shift` | Trong lúc ngấm, dời đích của chỉ số | Nước tăng lực: nhịp tim +30 |
| `boost` | Trong lúc ngấm, chỉ số tăng nhanh hơn từng ấy phần trăm | Sữa whey: lên cơ nhanh thêm 80% |

- `shift` chỉ có tác dụng với chỉ số có đích: nhịp tim, thân nhiệt.
- `boost` chỉ nhân vào tốc độ đang tăng, không làm mất nhanh hơn. Nhiều món thì cộng lại, chặn từ -100% đến +100%.
- Một món không có hai dòng cùng chỉ số, cùng kiểu.
- Món ăn uống được phải có ít nhất một tác động.
- Món bị từ chối vì đã đủ: khi mọi chỉ số no, khát, sức, rượu mà món đó làm tăng đều đã đủ. Món không làm tăng chỉ số nào trong bốn chỉ số đó thì lúc nào cũng dùng được.
- Danh sách 32 món nằm ở [items.csv](../data/items/items.csv). Món mới đáng chú ý:

| Món | Tác động |
| --- | --- |
| Cơm thiu | +15 no, +40 độc |
| Hải sản ươn | +20 no, +65 độc |
| Rượu đế | +20 rượu, -8 khát, nhịp tim +10 |
| Bia hơi | +8 rượu, -10 khát, +5 no |
| Nước tăng lực | +25 sức, +10 khát, +0,1 kg mỡ, nhịp tim +30 |
| Cà phê đen | +12 sức, +8 khát, nhịp tim +15 |
| Gà rán, trà sữa, nước ngọt, bim bim | Có thêm mỡ: 0,5, 0,4, 0,2, 0,15 kg |
| Sữa whey, ức gà luộc | Lên cơ nhanh thêm 80%, 50% |
| Cháo trắng, sữa chua | -10, -5 độc |
| Nước chanh | -10 rượu, +25 khát |
| Nước điện giải | +40 khát, +3 sức, ngấm trong 3 phút |

**Chỉ số thẻ**

- Ba số từ 0 đến 99: `speed`, `strength`, `endurance`. Tính ra lúc xem, không lưu, không đặt được.
- Công thức: (gốc + phần theo vóc dáng) × (100% - phần mất), làm tròn. Phần theo vóc dáng so với người mới tạo cao 165 cm.
- Số nằm trong [ratings.csv](../data/stats/ratings.csv), mỗi chỉ số thẻ một dòng, đủ ba dòng:

| Cột | Ý nghĩa | `speed` | `strength` | `endurance` |
| --- | --- | --- | --- | --- |
| `code` | Mã, tiếng Anh | `speed` | `strength` | `endurance` |
| `name` | Tên hiện ra, 1 đến 16 ký tự | Tốc độ | Sức mạnh | Sức bền |
| `start` | Gốc, 0 đến 99 | 60 | 50 | 55 |
| `muscle` | Mỗi kg cơ hơn | +0,6 | +1,4 | +0,5 |
| `body_fat` | Mỗi % mỡ cơ thể hơn | -1,5 | 0 | -1,2 |
| `height` | Mỗi cm cao hơn | +0,2 | +0,1 | 0 |
| `hungry` | Mất khi đói, % | 20 | 20 | 20 |
| `tired` | Mất khi sức dưới 20, % | 20 | 10 | 30 |
| `dizzy` | Mất khi choáng, % | 20 | 20 | 30 |
| `drunk` | Mất khi say, % | 20 | 10 | 20 |
| `sick` | Mất khi đau bụng, % | 20 | 20 | 30 |
| `loaded` | Mất khi mang hết mức, %, xem [items.md](items.md) | 50 | 0 | 30 |

- Các phần mất cộng lại, tối đa 80%.
- Hệ số vóc dáng từ -10 đến 10. Phần mất từ 0 đến 100.
- `strength` quyết định đánh đau cỡ nào, xem [interactions.md](interactions.md). Hai số kia bản này chỉ để xem, sau này đi nhanh hay chậm thì đọc từ đây.
- Hai số nữa cũng tính ra lúc xem: phần trăm mỡ cơ thể là mỡ chia cân nặng, BMI là cân nặng chia bình phương chiều cao tính bằng mét.

**Từ trên terminal**

| Khái niệm | Từ |
| --- | --- |
| Nhịp tim, thân nhiệt, độ sạch | `heart rate`, `temperature`, `hygiene` |
| Rượu, độc | `alcohol`, `toxin` |
| Say, đau bụng, nóng quá, lạnh, hôi | `drunk`, `sick`, `overheated`, `cold`, `smelly` |
| Ngộ độc, rượu, tim, khi là nguyên nhân | `poisoning`, `alcohol`, `a racing heart` |
| Tốc độ, sức mạnh, sức bền | `speed`, `strength`, `endurance` |
| Phần trăm mỡ cơ thể | `body fat` |
| Lên nhanh hơn, dời đích trong lúc ngấm | `gain`, `meanwhile` |

### Out of scope

- Chỗ tắm, món để tắm.
- Thời tiết, quần áo, và việc bị lạnh.
- Bệnh lây, thuốc, bệnh do ở bẩn.
- Say làm đi loạng choạng, hôi làm người khác tránh: cần client.
- Nghiện, ngán, dị ứng.
- Chỉ số thẻ làm đi nhanh hay chậm: feature client và thành phố.
- Tâm trạng, bàng quang: [foundation.md#later](foundation.md#later).

### Acceptance criteria

Mỗi tiêu chí dùng thế giới mới ở 06:00, chỉ có Na, trừ khi ghi khác.

**Nhịp tim, thân nhiệt, độ sạch**

- [x] Khi đứng, đi bộ, chạy, ngủ, tập trong 4 phút, thì nhịp tim về 70, 90, 150, 60, 140.
- [x] Khi đang ngấm món dời nhịp tim +30, thì sau 5 phút là 100. Ngấm xong 5 phút thì về 70.
- [x] Khi đang chạy mà nhịp tim 150, thì hơi tụt 60 mỗi phút. Nhịp tim 170 thì tụt 72.
- [x] Khi máu 80, thì nhịp tim về 90.
- [x] Khi nhịp tim từ 180, thì `dizzy` ngay. Sau 1,9 phút còn tỉnh, sau 2 phút thì xỉu. Sau 6 phút không say thì còn sống, say thì chết.
- [x] Khi sức 10 mà uống bốn lon nước tăng lực liền, thì sau 3 phút choáng, sau 5 phút xỉu vì tim. Được cứu thì sau 4 phút tỉnh, nhịp tim về khoảng 70.
- [x] Khi độc 45 và chờ 20 phút, thì thân nhiệt 39,5, nhịp tim trên 80, có `sick` và `overheated`.
- [x] Khi thân nhiệt 34,9 thì `cold`, 35 thì không. 38,9 thì không, 39 thì `overheated`.
- [x] Khi độ sạch 29 thì `smelly`, 30 thì không. Chạy giảm 2 mỗi phút, đứng giảm 0,5.

**Rượu, độc**

- [x] Khi độc 20, thì no giảm 1,25, khát giảm 2 mỗi phút. Độc 19 thì no giảm 0,25.
- [x] Khi độc 50, thì máu giảm 0,5 mỗi phút. Độc 69 thì tỉnh, 70 thì xỉu, 95 thì chết.
- [x] Khi rượu 30, thì `drunk`, khát giảm 0,75 mỗi phút. Rượu 70 thì xỉu, 95 thì chết.
- [x] Khi uống bốn ly rượu đế, 5 phút sau thêm hai ly, thì lần lượt say, xỉu, chết vì rượu.
- [x] Khi rượu và độc 70 mà được cứu, thì sau 4,9 phút còn xỉu, sau 5,2 phút tỉnh, hết đau bụng.
- [x] Khi no 80, rượu 75 mà được cứu 5 phút, thì no gần 100, mỡ vẫn 12.
- [x] Khi ăn cơm thiu, thì sau 9 phút có `sick`, chỉ số thẻ là 48, 40, 39. Có đúng một sự kiện đau bụng, một sự kiện hết.

**Tác động của món**

- [x] Khi món -10 khát ngấm trong 10 phút, thì sau 5 phút mất 5 điểm vì món, thêm phần khát như thường.
- [x] Khi đang tập và ngấm món lên cơ +50%, thì cơ lên nhanh gấp 1,5. Thêm món +90% thì gấp 2, không hơn. Cơ đang giảm về mức bình thường thì vẫn giảm như cũ.
- [x] Khi no 100, thì món chỉ cộng no và mỡ báo đã đủ. Món có thêm khát, thêm rượu, hoặc chỉ giảm độc thì dùng được.
- [x] Khi file tác động có mã lạ, kiểu lạ, số 0, chữ, ngoài khoảng, trùng dòng, hoặc món không có tác động nào, thì báo tên file, số dòng, tên cột, không mở thế giới, DB không đổi.
- [x] Khi mở DB của bản trước, thì món đang ngấm, mọi chỉ số, id số còn nguyên. Năm chỉ số mới ở mức lúc đầu.
- [x] Khi mở DB có món mã cũ `bia-hoi`, thì mã thành `draft_beer`, id số giữ nguyên, món đang ngấm vẫn đúng món.

**Chỉ số thẻ**

- [x] Khi vừa tạo, cao 165 cm, thì 60, 50, 55. Mỡ 19,4%, BMI 22,7.
- [x] Khi mỡ 24 kg, thì tốc độ dưới 50, sức mạnh vẫn 50. Khi cơ 43 kg, thì sức mạnh 71, tốc độ trên 60. Cao 190 cm thì tốc độ trên 60.
- [x] Khi sức 10, thì 48, 45, 39. Khi đói, mệt, choáng, say, đau bụng cùng lúc, thì tốc độ 12, vì mất tối đa 80%.
- [x] Khi `ratings.csv` thiếu dòng, có mã lạ, trùng, tên trống, hay số ngoài khoảng, thì báo tên file, số dòng, tên cột, không mở thế giới.

## Solution

### Approach

**Trong `core`**

```text
core/src/health/digestion.ts  Món đang ngấm: cộng dần, dời đích, tăng nhanh hơn, khi nào là đủ.
core/src/health/effects.ts    Tác động kèm tên và đơn vị, để hiện ra.
core/src/health/rates.ts      Đích của nhịp tim, thân nhiệt. Nôn, sốt, mất máu vì độc.
core/src/health/life.ts       Thêm ba nguyên nhân, xét mốc `faint` và `dead`.
core/src/health/signs.ts      Năm nhãn mới, cân nặng, BMI, phần trăm mỡ.
core/src/health/ratings.ts    Chỉ số thẻ, tính từ cơ thể.
core/src/stats/ratings.ts     Kiểm bảng chỉ số thẻ.
```

```ts
type EffectMode = "add" | "shift" | "boost";
type Effect = {
	readonly stat: StatCode;
	readonly mode: EffectMode;
	readonly amount: number;
};

type Cause =
	| "blood-loss"
	| "poisoning"
	| "alcohol"
	| "heart"
	| "thirst"
	| "hunger";

type Rating = {
	readonly code: "speed" | "strength" | "endurance";
	readonly name: string;
	readonly start: number;
	readonly muscle: number;
	readonly fatPercent: number;
	readonly height: number;
	readonly losses: Readonly<Record<RatingLoss, number>>;
};
```

- Đích = `start` + tốc độ gốc × 100 / `pull` + phần cộng thêm. Mỗi tick đi một phần quãng đường, đổi ra số phần nguyên như mọi tốc độ khác. Vì vậy chia lần chờ kiểu nào cũng ra một kết quả.
- `Body` thêm `racing`: nhịp tim đã từ 180 bao lâu, đếm như `dry`.
- `Meal` giữ danh sách tác động lúc ăn, thay cho ba số no, khát, sức. Sửa file không đổi món đang ngấm.
- Món nhận mọi chỉ số, nên thêm chỉ số mới không phải thêm cột ở đâu.

**Trong DB**, bước nâng cấp thứ sáu:

```mermaid
erDiagram
  consumables {
    int item_id PK, FK
    text action
    int digest_time
  }
  item_effects {
    int item_id PK, FK
    int stat_id PK, FK
    text mode PK "add, shift, boost"
    int position
    real amount
  }
  meals {
    int character_id PK, FK
    int position PK
    text item
    int duration
    int elapsed
  }
  meal_effects {
    int character_id PK, FK
    int meal PK, FK
    int position PK
    int stat_id FK
    text mode
    real amount
  }
  ratings {
    text code PK
    int position
    text name
    int start
    real muscle
    real body_fat
    real height
    int hungry
    int tired
    int dizzy
    int drunk
    int sick
    int loaded
  }
  consumables ||--o{ item_effects : ""
  stats ||--o{ item_effects : ""
  meals ||--o{ meal_effects : ""
  stats ||--o{ meal_effects : ""
```

Bước thứ bảy đổi mã món sang tiếng Anh, trong `items` và trong món đang ngấm.

- `stats` thêm `decimals`, `pull`, và năm dòng mới. `characters` thêm `racing`.
- Món đang ngấm của bản trước: mỗi số lớn hơn 0 thành một dòng `add`.
- `ratings` xóa rồi ghi lại theo CSV mỗi lần mở.

### Decisions

- **Tác động là bảng riêng, mỗi dòng một món và một chỉ số.** Why: An yêu cầu. Thêm chỉ số không đổi cấu trúc bảng nào, và thấy ngay món nào đụng tới gì. Cái giá: một món nằm ở nhiều dòng. Rejected: mỗi chỉ số một cột, vì 12 cột phần lớn để trống.
- **Ba kiểu tác động, không hơn.** Why: đủ cho đồ ăn, rượu, cà phê, đạm, mà vẫn là số thuần. Rejected: công thức viết trong CSV, vì thành ngôn ngữ lập trình thứ hai.
- **Nhịp tim và thân nhiệt có đích.** Why: người thật chạy xong thì tim tự về bình thường. Rejected: cộng trừ đều mỗi phút, vì sẽ chạm trần hoặc sàn.
- **Độc và rượu là số, say và đau bụng là nhãn.** Why: An muốn số thật, và chỉ lưu sống với chết. Rejected: lưu từng bệnh thành trạng thái.
- **Chỉ số thẻ tính ra, không lưu.** Why: An hỏi số nào suy ra được. Béo lên là chậm đi ngay, không có số thứ hai để lệch. Rejected: lưu và luyện riêng từng chỉ số, vì trùng với cơ và mỡ.
- **Công thức ở code, hệ số ở CSV.** Why: cân bằng game là chỉnh số, còn công thức thì cần test.
- **Khóa của `meal_effects` là vị trí, không phải chỉ số.** Why: giữ đúng thứ tự lúc ăn, và món đã bị xóa khỏi file vẫn còn.
