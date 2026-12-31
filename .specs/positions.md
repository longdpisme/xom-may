# Vị trí và tầm với

## Goals

Nhân vật đứng ở một chỗ cụ thể trong thành phố. A muốn đánh B thì phải đứng gần B: server tự đo, không tin lời giao diện. Đi tới gần thì mất thời gian, nhanh hay chậm tùy cơ thể.

Là phần đầu của feature thành phố ở [foundation.md#in-scope](foundation.md#in-scope). Túi đồ, thoát game, xe cấp cứu làm sau. Giây, phút là thời gian thật ở tốc độ bình thường.

### In scope

**Nơi chốn**

- Sáu nơi: nhà, đường phố, chợ, ao cá, phòng gym, cổng bệnh viện. Mỗi nơi là một hình chữ nhật, tính bằng mét.
- Vị trí là nơi, `x` và `y`. `x` tính từ trái sang, `y` tính từ trên xuống, góc trên bên trái là 0, 0. Mép cũng là bên trong.
- Người mới, và người làm lại bằng `reset`, đứng giữa nhà. Người chết hồi sinh giữa cổng bệnh viện.
- Đổi nơi thì đi qua cửa. Đứng gần cửa mới vào được, vào rồi thì đứng ở cửa bên kia. Đường phố thông với năm nơi kia.
- Chưa có vật cản, người không chắn nhau.

**Đi lại**

- Lệnh chỉ nói muốn tới đâu trong nơi đang đứng. Server đưa nhân vật đi theo đường thẳng, từng tick một. Không lệnh nào đặt thẳng vị trí, nên không ai đi nhanh hơn cơ thể mình.
- Đang đứng, tập, hay đi bộ thì đi bộ tới. Đang chạy thì chạy tới. Giữa đường gõ `run`, `walk` thì đổi tốc độ, vẫn tới chỗ cũ.
- Tốc độ theo chỉ số thẻ `speed` ở [health.md](health.md): tăng đều từ mức chậm nhất khi `speed` là 0, tới mức nhanh nhất khi `speed` là 99.

| Kiểu đi | Chậm nhất | `speed` 60, người mới | Nhanh nhất |
| --- | --- | --- | --- |
| Đi bộ | 0,7 m/s | 1,4 m/s | 1,85 m/s |
| Chạy | 2,5 m/s | 5 m/s | 6,6 m/s |

- Tới nơi thì đứng lại. Hết hơi, quá yếu, quá mệt thì đi bộ nốt, theo luật cũ.
- Đứng lại, tập, ngủ, xỉu, chết, qua cửa thì bỏ đích.
- `run` và `walk` khi chưa có đích thì chạy, đi tại chỗ như cũ.

**Tầm với**

| Việc | Tầm | Tốn hơi |
| --- | --- | --- |
| Đánh | 1,5 m | 10 |
| Cứu | 1 m | 0 |
| Vào cửa | 1,5 m | 0 |

- Đánh và cứu cần hai người ở cùng nơi, cách nhau không quá tầm. Đúng bằng tầm thì được.
- Người làm phải sống, thức, tỉnh, đủ hơi. Không làm với chính mình, không làm với người đã chết.
- Đánh: tay không. Người bị đánh có một vết thương ở chỗ chọn, không chọn thì ở thân. Vết chảy bằng `strength` chia 25, làm tròn, ít nhất 1 điểm mỗi phút: người mới là 2, cơ 60 kg là 4. Đang ngủ thì tỉnh dậy. Yếu vì mất máu thì không đánh được.
- Cứu: như lệnh `revive` ở [body.md](body.md), nhưng do một người đứng cạnh làm.
- Lệnh `revive` không kèm id còn lại để thử, không cần ai ở gần.

**File cấu hình**

Bốn file CSV, sửa rồi chạy lại server. `code` không đổi được, `name` thì được, 1 đến 16 ký tự. Số lẻ tối đa 2 chữ số.

| File | Mỗi dòng | Cột |
| --- | --- | --- |
| [places.csv](../data/places.csv) | Một nơi | `code`, `name`, `role`, `width`, `height`: 2 đến 1000 m |
| [doors.csv](../data/doors.csv) | Một phía của một cửa | `place`, `to`, `x`, `y`: chỗ cửa nằm trong `place` |
| [gaits.csv](../data/gaits.csv) | Một kiểu đi, đủ `walk` và `run` | `code`, `name`, `slowest`, `fastest`: 0,1 đến 20 m/s |
| [actions.csv](../data/actions.csv) | Một việc, đủ `hit`, `revive`, `enter` | `code`, `name`, `range`: 0,1 đến 100 m, `stamina`: 0 đến 100 |

- `role`: đúng một nơi có `start`, đúng một nơi có `respawn`, còn lại để trống.
- Cửa nào cũng phải có dòng cho phía bên kia.
- Nơi bị xóa khỏi file thì người ở đó về nơi `start`. Nơi bị thu nhỏ thì người và đích được kéo vào trong.
- Vị trí hiện tại của từng người không nằm trong CSV. Nó đổi liên tục nên nằm trong DB.

**Từ trên terminal**

| Khái niệm | Từ |
| --- | --- |
| Đi tới, đã tới | `heading to`, `arrived at` |
| Qua cửa | `entered` |
| Đánh, bị đánh | `hit`, `hit by` |
| Cứu người khác | `started reviving` |
| Trong tầm | `in reach` |

### Out of scope

- Túi đồ, đưa đồ, lục đồ, chợ phát đồ ăn: PR sau của feature thành phố.
- Nói chuyện và ai nghe được: làm cùng client, vì nội dung chat không được vào nhật ký.
- Ngủ chỉ ở nhà, tập chỉ ở phòng gym, thoát game thì xỉu, xe cấp cứu.
- Vũ khí, đỡ đòn, đánh trả tự động.
- Băng cho người khác. `bandage` vẫn như cũ.
- Vật cản, tìm đường, tọa độ ô bản đồ.

### Acceptance criteria

Mỗi tiêu chí dùng thế giới mới, có Na và khi cần thì có Mận, trừ khi ghi khác.

**Đi lại**

- [x] Khi vừa tạo, thì đứng ở `home`, 4, 3. Khi chết và hồi sinh, thì đứng ở `hospital`, 10, 6.
- [x] Khi đang đứng và đi tới chỗ cách 10 m, thì sau 5 giây đi được khoảng 7 m, tới nơi thì đứng lại, có đúng một sự kiện `arrived at`. Chạy thì 5 giây được khoảng 25 m.
- [x] Khi mỡ 28 kg, thì 10 giây đi được từ 9 đến 12 m, người mới đi 14 m.
- [x] Khi đang chạy mà hết hơi, thì đi bộ nốt tới đích.
- [x] Khi chờ một lần 9 giây hay chín lần 1 giây, thì vị trí y hệt.
- [x] Khi đứng lại, tập, ngủ, làm lại, xỉu giữa đường, thì không đi tiếp.
- [x] Khi đích ngoài nơi đang đứng 1 cm, hoặc không phải số, thì báo lỗi. Góc thì được.

**Tầm với**

- [x] Khi cách 1,5 m thì đánh được, 1,51 m thì báo cách bao xa và tầm bao nhiêu. Cứu là 1 m, cửa là 1,5 m.
- [x] Khi đánh, thì người đánh mất 10 hơi, người kia có vết thương đúng chỗ, đang ngủ thì tỉnh. Cơ 60 kg thì vết chảy 4.
- [x] Khi đánh chính mình, người ở nơi khác, người đã chết, hoặc khi đang ngủ, xỉu, chết, còn 9 hơi, máu dưới 70, thì báo lỗi riêng cho từng trường hợp, thế giới không đổi.
- [x] Khi qua cửa rồi quay lại, thì đứng đúng chỗ cửa. Không có cửa, không có nơi đó, thì báo lỗi.
- [x] Khi gõ `game char where`, thì thấy nơi, vị trí, đích, tốc độ, người và cửa cùng nơi, khoảng cách, và việc làm được từ đây.

**Lưu và cấu hình**

- [x] Khi tắt server giữa đường rồi mở lại, thì vị trí và đích còn nguyên. DB bản trước mở được, mọi người đứng giữa nhà.
- [x] Khi sửa tầm đánh trong `actions.csv` rồi chạy lại, thì tầm mới có tác dụng.
- [x] Khi nơi bị xóa hoặc thu nhỏ, thì người ở đó về `home` hoặc được kéo vào trong.
- [x] Khi file có mã lạ, trùng, tên trống, thiếu `role`, thừa `role`, cửa một chiều, cửa ngoài nơi, thiếu dòng, số ngoài khoảng, thì báo tên file và chỗ sai, không mở thế giới.

## Solution

### Approach

```text
core/src/space/space.ts          Nơi, cửa, kiểu đi, việc. Đo khoảng cách, bước một đoạn.
core/src/space/parse.ts          Kiểm bốn bảng.
core/src/characters/travel.ts    Lệnh đi tới, qua cửa.
core/src/characters/interact.ts  Đánh, cứu: kiểm người làm, nơi, tầm, rồi mới làm.
core/src/characters/effort.ts    Trả hơi cho một việc.
core/src/characters/tick.ts      Mỗi tick đi thêm một đoạn.
core/src/world/surroundings.ts   Ai và cửa nào ở quanh, làm được gì.
server/src/storage/space-table.ts  Nạp và đọc bốn bảng trong DB.
```

```ts
type Point = { readonly x: number; readonly y: number };
type Position = Point & { readonly place: string };
// Character thêm: position: Position; goal: Point | null

type TravelCommand =
	| { kind: "go"; x: number; y: number }
	| { kind: "enter"; place: string };
type Interaction = { kind: "hit"; part: BodyPart } | { kind: "revive" };
```

```mermaid
flowchart LR
  cmd["đánh Mận"] --> who{"Na thức, tỉnh?"}
  who --> same{"cùng nơi?"}
  same --> near{"khoảng cách <= tầm?"}
  near --> pay{"đủ hơi?"}
  pay --> done["Mận có vết thương"]
```

- Vị trí lưu bằng milimét, số nguyên, nên đọc lên y như lúc ghi. Lệnh và CSV dùng mét.
- Mỗi tick: tính các chỉ số trước, rồi đi một đoạn bằng tốc độ lúc đó. Còn ít hơn một đoạn thì tới đúng đích.
- Lệnh hai người là một lệnh riêng của thế giới, `interact`, vì nó đổi hai nhân vật cùng lúc. Trên HTTP cũng vậy. Xem quanh là yêu cầu `where`.
- DB, bước nâng cấp thứ tám: bảng `places`, `doors`, `gaits`, `actions`, xóa rồi ghi lại theo CSV mỗi lần mở. `characters` thêm `place`, `x`, `y`, `goal_x`, `goal_y`.
- `characters.place` giữ mã nơi, không trỏ tới `places`: nơi có thể bị xóa khỏi CSV mà nhân vật vẫn còn. Người của bản trước có `place` trống, lúc đọc thì thành nơi `start`.

### Decisions

- **Lệnh nói đích, server tự đưa đi.** Why: vị trí luôn do server tính, không có gì để gian lận, và chạy nhanh chậm theo cơ thể mà không cần luật riêng. Rejected: client báo vị trí mới rồi server so quãng đường với thời gian, vì phải chọn mức dung sai cho mạng chậm, và ai cũng lợi dụng được mức đó.
- **Tầm, tốc độ, nơi chốn ở CSV. Vị trí ở DB.** Why: An muốn số chỉnh được ở CSV. Vị trí là trạng thái đang chạy, đổi mỗi tick.
- **Cách đánh, công thức ở code, số ở CSV.** Why: như chỉ số thẻ.
- **Khoảng cách đo thẳng giữa hai tâm.** Why: đơn giản, client vẽ được vòng tròn tầm. Rejected: đếm ô, vì tọa độ sẽ gắn với kích thước ô của một giao diện.
- **Đánh gây vết thương, không trừ máu ngay.** Why: mọi chỉ số tăng giảm dần, và dùng lại luật máu, băng, cứu đã có.
