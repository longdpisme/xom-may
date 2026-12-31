# Vị trí và tương tác

## Goals

Nhân vật đứng ở một chỗ cụ thể. A muốn làm gì với B thì phải đứng đủ gần: server tự đo, không tin lời giao diện. Mọi việc một nhân vật làm với người khác, hay với món đồ, là một tương tác. Tương tác nào cũng qua cùng một bước kiểm tầm và hơi, số nằm ở một file CSV.

Là phần đầu của feature thành phố ở [foundation.md#in-scope](foundation.md#in-scope). Giây, phút là thời gian thật ở tốc độ bình thường.

### In scope

**Vị trí và đi lại**

- Một mặt phẳng chung, chưa có nơi chốn. Vị trí là `x` sang phải, `y` xuống dưới, tính bằng mét, từ -10000 đến 10000.
- Người mới, người làm lại bằng `reset`, người hồi sinh đứng ở 0, 0. Người không chắn nhau.
- Lệnh chỉ nói muốn tới đâu. Server đưa nhân vật đi theo đường thẳng, từng tick một. Không lệnh nào đặt thẳng vị trí của mình, nên không ai đi nhanh hơn cơ thể mình.
- Đang đứng, tập, hay đi bộ thì đi bộ tới. Đang chạy thì chạy tới. Giữa đường gõ `run`, `walk` thì đổi tốc độ, vẫn tới chỗ cũ.
- Tốc độ theo chỉ số thẻ `speed` ở [health.md](health.md): tăng đều từ mức `speed` 0 tới mức `speed` 99.

| Kiểu đi | `speed` 0 | `speed` 60, người mới | `speed` 99 |
| --- | --- | --- | --- |
| Đi bộ | 0,7 m/s | 1,4 m/s | 1,85 m/s |
| Chạy | 2,5 m/s | 5 m/s | 6,6 m/s |

- Tới nơi thì đứng lại. Hết hơi, quá yếu, quá mệt thì đi bộ nốt, theo luật cũ.
- Đứng lại, tập, ngủ, xỉu, chết thì bỏ đích.
- Đi tới đúng chỗ đang đứng: đang đi, đang chạy thì đứng lại, bỏ đích cũ. Đang đứng, tập thì không có gì đổi.
- `run` và `walk` khi chưa có đích thì chạy, đi tại chỗ như cũ.

**Tương tác**

| `code` | Tầm | Tốn hơi | Kết quả |
| --- | --- | --- | --- |
| `use` | 1 m | 0 | Dùng một món cho mình hoặc cho người kia. Tính năng của món quyết định tác dụng, bản này là ăn uống |
| `touch` | 1 m | 0 | Chỉ báo cho cả hai biết |
| `push` | 1 m | 3 | Người kia lùi 1 m, thẳng ra xa. Đứng trùng chỗ thì lùi sang phải. Không ra khỏi mép 10000 m: chỉ lùi tới mép |
| `hit` | 1,5 m | 5 | Người kia có một vết thương ở chỗ chọn, không chọn thì ở thân |
| `revive` | 1 m | 2 | Cứu người đang xỉu, theo luật ở [body.md](body.md) |

- Cách nhau đúng bằng tầm thì được. `use` cho mình thì không xét tầm. Bốn việc kia không làm với chính mình.
- Người làm phải sống, thức, tỉnh, đủ hơi. Người kia phải còn sống. Báo lỗi thì không mất hơi.
- Yếu vì mất máu thì không đẩy, không đánh được.
- Vết đánh chảy bằng `strength` chia 25, làm tròn, ít nhất 1 điểm mỗi phút: người mới là 2, cơ 60 kg là 4.
- Người kia đã có đủ 10 vết thương thì đánh báo lỗi, không mất hơi.
- Bị đẩy, bị đánh lúc đang ngủ thì tỉnh dậy. Đang đi mà bị đẩy thì vẫn đi tiếp tới đích.
- Không cho người đang ngủ hay đang xỉu ăn uống được.
- Lệnh `revive` không kèm id còn lại để thử, không cần ai ở gần.

**File cấu hình**

[interactions.csv](../data/interactions.csv), sửa rồi chạy lại server. Mỗi `code` ở bảng trên đúng một dòng.

| Cột | Giá trị |
| --- | --- |
| `code` | Không đổi được |
| `name` | 1 đến 16 ký tự |
| `range_m` | Tầm, 0,1 đến 100 m, tối đa 2 chữ số lẻ |
| `stamina_cost` | Hơi mất ngay, số nguyên 0 đến 100 |

**Từ trên terminal**

| Khái niệm | Từ |
| --- | --- |
| Đi tới, đã tới | `heading to`, `arrived at` |
| Dùng món cho người khác, được cho | `used an item on`, `got an item from` |
| Chạm, bị chạm | `touched`, `touched by` |
| Đẩy, bị đẩy | `pushed`, `pushed by` |
| Đánh, bị đánh | `hit`, `hit by` |
| Cứu, được cứu | `started reviving`, `helped by` |
| Trong tầm | `in reach` |

### Out of scope

- Nơi chốn, cửa, vật cản, tìm đường.
- Lực, khối lượng, va chạm: không mô phỏng vật lý.
- Túi đồ, đưa đồ, lục đồ. Món nào có trong danh sách cũng dùng được, như cũ.
- Nói chuyện và ai nghe được: làm cùng client, vì nội dung chat không được vào nhật ký.
- Vũ khí, đỡ đòn, đánh trả tự động.
- Băng cho người khác. `bandage` vẫn như cũ.

### Acceptance criteria

Mỗi tiêu chí dùng thế giới mới, có Na và khi cần thì có Mận, trừ khi ghi khác.

**Đi lại**

- [x] Khi vừa tạo, làm lại, hoặc hồi sinh, thì đứng ở 0, 0.
- [x] Khi đang đứng và đi tới chỗ cách 10 m, thì sau 5 giây đi được khoảng 7 m, tới nơi thì đứng lại, có đúng một sự kiện `arrived at`. Chạy thì 5 giây được khoảng 25 m.
- [x] Khi mỡ 28 kg, thì 10 giây đi được từ 9 đến 12 m, người mới đi 14 m.
- [x] Khi đang chạy mà hết hơi, thì đi bộ nốt tới đích.
- [x] Khi chờ một lần 9 giây hay chín lần 1 giây, thì vị trí y hệt.
- [x] Khi đứng lại, tập, ngủ, làm lại, xỉu giữa đường, thì không đi tiếp.
- [x] Khi đang đi mà đích mới là đúng chỗ đang đứng, thì đứng lại ở đó.
- [x] Khi đích xa hơn 10000 m, hoặc không phải số, thì báo lỗi.

**Tương tác**

- [x] Với từng tương tác: đúng tầm thì được và mất đúng số hơi, quá tầm 1 cm thì báo cách bao xa và tầm bao nhiêu, thiếu 1 hơi thì báo lỗi.
- [x] Với từng tương tác: người làm ngủ, xỉu, chết, người kia đã chết, không có người đó, hay làm với chính mình, thì báo lỗi riêng. Riêng `use` với chính mình thì được.
- [x] Khi Na dùng phở cho Mận, thì phở ngấm ở Mận, không ngấm ở Na. Mận đang ngủ hay xỉu thì báo lỗi.
- [x] Khi chạm, thì cả hai có sự kiện, không chỉ số nào đổi.
- [x] Khi đẩy, thì Mận lùi đúng 1 m, đang ngủ thì tỉnh. Mận ở sát mép thì chỉ lùi tới mép.
- [x] Khi đánh, thì có vết thương đúng chỗ, đang ngủ thì tỉnh. Cơ 60 kg thì vết chảy 4. Mận đã có 10 vết thì báo lỗi, không ai thay đổi.
- [x] Khi máu dưới 70, thì không đẩy, không đánh được.
- [x] Khi cứu, thì người đang xỉu được cứu. Không xỉu, hoặc đang được cứu rồi, thì báo lỗi.
- [x] Khi gõ `game char where`, thì thấy vị trí, đích, tốc độ, mọi người cách bao xa, và tương tác nào tới được.

**Lưu và cấu hình**

- [x] Khi tắt server giữa đường rồi mở lại, thì vị trí và đích còn nguyên. DB bản trước mở được, mọi người đứng ở 0, 0.
- [x] Khi sửa tầm trong [interactions.csv](../data/interactions.csv) rồi chạy lại, thì tầm mới có tác dụng.
- [x] Khi file có mã lạ, trùng, thiếu dòng, tên trống, số ngoài khoảng, thì báo tên file và chỗ sai, không mở thế giới.

## Solution

### Approach

```text
core/src/space/space.ts                  Điểm, khoảng cách, tốc độ, bước một đoạn.
core/src/interactions/interactions.ts    Kiểu Interaction, và số chung của từng loại.
core/src/interactions/parse.ts           Kiểm bảng interactions.
core/src/characters/travel.ts            Lệnh đi tới.
core/src/characters/interact.ts          Kiểm chung một lần, rồi mỗi loại một nhánh.
core/src/characters/tick.ts              Mỗi tick đi thêm một đoạn.
core/src/world/surroundings.ts           Ai ở cách bao xa, tương tác nào tới được.
server/src/storage/interaction-table.ts  Nạp và đọc bảng trong DB.
```

```ts
type Interaction =
	| { kind: "use"; item: string; target: number | null }
	| { kind: "touch"; target: number }
	| { kind: "push"; target: number }
	| { kind: "hit"; target: number; part: BodyPart }
	| { kind: "revive"; target: number };
```

```mermaid
flowchart LR
  any["một Interaction"] --> actor{"người làm thức, tỉnh?"}
  actor --> near{"khoảng cách <= range_m?"}
  near --> pay{"đủ stamina_cost?"}
  pay --> kind{"kind"}
  kind --> use --> ability["tính năng của món"]
  kind --> touch
  kind --> push
  kind --> hit
  kind --> revive
```

- Vị trí lưu bằng milimét, số nguyên, nên đọc lên y như lúc ghi. Lệnh và CSV dùng mét.
- Mỗi tick: tính các chỉ số trước, rồi đi một đoạn bằng tốc độ lúc đó. Còn ít hơn một đoạn thì tới đúng đích.
- `interact` là lệnh riêng của thế giới, vì nó đổi hai nhân vật cùng lúc. Trên HTTP cũng vậy. `use` chỉ đi đường này. Xem quanh là yêu cầu `where`.
- Sự kiện: người làm có `did`, người kia có `got`, kèm mã tương tác. Tác dụng thì là các sự kiện có sẵn.
- DB, bước nâng cấp thứ tám: bảng `interactions`, xóa rồi ghi lại theo CSV mỗi lần mở. `characters` thêm `x`, `y`, `goal_x`, `goal_y`.

### Decisions

- **Một kiểu `Interaction` bao mọi tương tác, kể cả `use`.** Why: An muốn vậy. Kiểm tầm và hơi viết một lần, thêm tương tác là thêm một nhánh và một dòng CSV, quên nhánh nào thì không biên dịch được.
- **Tầm và hơi ở CSV, việc xảy ra ở code.** Why: như chỉ số thẻ.
- **Lệnh nói đích, server tự đưa đi.** Why: vị trí luôn do server tính, không có gì để gian lận. Rejected: client báo vị trí rồi server so quãng đường với thời gian, vì phải chọn mức dung sai cho mạng chậm, và ai cũng lợi dụng được mức đó.
- **Tốc độ đi, quãng đẩy ở code.** Why: An chỉ muốn thêm một file CSV cho tương tác.
- **Đánh gây vết thương, không trừ máu ngay.** Why: mọi chỉ số tăng giảm dần, và dùng lại luật máu, băng, cứu đã có.
