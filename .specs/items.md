# Đồ vật

## Goals

Mỗi món là một cái có thật, nằm ở đúng một chỗ. Balo, túi xách đựng món khác, người chơi tự xếp như xếp hình. Mang nặng thì mệt hơn. Bỏ vào, lấy ra, nhặt, bỏ xuống, đưa đều là tương tác trong [interactions.csv](../data/interactions/interactions.csv).

Là phần đồ vật ở [foundation.md#in-scope](foundation.md#in-scope).

### In scope

**Cái và món**

- Món là một dòng trong [items.csv](../data/items/items.csv), như búa. Cái là một chiếc búa cụ thể, có id số riêng.
- Mỗi cái ở đúng một chỗ:
  - Trên tay một người. Mỗi người cầm nhiều nhất 2 cái, to nhỏ như nhau.
  - Dưới đất, tại một điểm.
  - Trong một cái khác đựng được, tại một ô, xoay một góc.
- Cả thế giới có nhiều nhất 1000 cái.
- Tạm thời cái mới sinh ra bằng lệnh để thử: vào tay, tay đầy hay quá nặng thì nằm dưới chân.
- Ăn uống là hết: cái đó biến mất. Muốn ăn thì phải có đồ trên tay, trong túi, hay dưới đất trong tầm.

**Hình**

- `shape` vẽ món bằng `#` là ô đầy, `.` là ô trống, `/` là xuống hàng. `##/#.` là chữ L. `###/.#.` là chữ T. Mọi hàng dài bằng nhau, nhiều nhất 10 x 10, ít nhất một ô đầy. Một ô chừng 10 cm.
- Xoay được 0, 90, 180, 270 độ theo chiều kim đồng hồ. Không lật gương.
- Chỗ trống của túi do ô quyết định. `volume` chỉ để xem.

**Đựng đồ**

- [containers.csv](../data/items/containers.csv): món nào có dòng ở đây thì đựng được. `width`, `height` là số ô, 1 đến 10. `max_load` là số kg bên trong, tính cả đồ trong túi con.
- Có sẵn: balo 5 x 6 ô, 20 kg; túi xách 3 x 3 ô, 6 kg.
- Có sẵn để thử: búa, ô, bao gạo 25 kg.
- Ô chọn là góc trên trái của hình đã xoay, đếm từ 0. Hình phải nằm trọn trong lưới, không đè ô đã đầy.
- Không chọn ô thì game lấy chỗ vừa đầu tiên: không xoay trước, từng hàng từ trên xuống. Không chọn góc thì thử lần lượt bốn góc. Chọn ô mà không chọn góc là không xoay.
- Dời một cái trong chính túi của nó thì được, ô cũ của nó coi như trống.
- Túi bỏ vào túi khác được. Không bỏ vào chính nó, hay vào cái đang nằm trong nó.

**Tác dụng `move_item`**

| Mã | Tầm | `destination` | Kết quả |
| --- | --- | --- | --- |
| `put` | 1 m | `inside` | Vào một cái đựng được, phải ghi `--into` |
| `take` | 1 m | `hand` | Vào tay người làm |
| `pick_up` | 1 m | `hand` | Như `take`, tên khác cho dễ hiểu |
| `drop` | 0 m | `ground` | Xuống đất, dưới chân người làm |
| `give` | 1 m | `target` | Vào tay người kia, phải ghi id |

- Tầm đo tới cái nằm dưới đất, hay tới cái túi dưới đất chứa nó. Đồ mình mang thì luôn tới.
- Chỉ ghi mã món thì lấy cái đầu tiên: trên tay, trong túi, rồi dưới đất từ gần tới xa. Cái đã ở sẵn chỗ muốn đến thì bỏ qua. Ghi `pho:12` là đúng cái số 12.
- Không ghi id thì không lấy được đồ người khác đang mang.
- Ghi id mà không phải `give`: lấy đồ của người đó, trên tay hay trong túi. Ai đứng trong tầm cũng lấy được, dù họ thức, ngủ, xỉu hay chết. Cả hai có sự kiện, nên người bị lấy biết ngay ai lấy gì.
- `give`: người nhận phải thức và tỉnh.
- Luật ai được lục túi ai: người chơi tự đặt, game không có.

**Nặng**

- Mang được nhiều nhất bao nhiêu kg là bằng chỉ số `strength` lúc không mang gì, ít nhất 1 kg. Người mới là 50 kg. Nhận thêm làm vượt mức thì báo lỗi. Đồ đã mang thì xếp lại, lấy ra lúc nào cũng được.
- Tải là số kg đang mang chia mức đó, 0 đến 100 phần trăm. Ngủ, xỉu, chết thì tải là 0.
- Mỗi phần trăm tải: chạy, tập tốn hơi hơn 1%, đứng nghỉ hồi hơi chậm hơn 1%, mất sức nhanh hơn 1%, tim nhanh hơn 0,5 nhịp. Cộng chung với các tác động khác rồi chặn trong 50 đến 150%, như ở [health.md](health.md).
- Tải còn làm giảm chỉ số thẻ theo cột `loaded` của [ratings.csv](../data/stats/ratings.csv): mang hết mức thì tốc độ mất 50%, sức bền mất 30%, sức mạnh không mất.

**Chết**

- Chết thì đồ còn trên người trong 1 phút nằm đó, ai cũng lấy được. Lúc hồi sinh, đồ trên tay rơi lại đúng chỗ đã chết, túi còn nguyên đồ bên trong.
- `reset` và đặt vị trí không làm mất đồ.

**Sửa file CSV khi thế giới đang có đồ**

- Bỏ khỏi CSV một món còn cái trong thế giới, hay bỏ tính năng đựng của cái đang chứa đồ: báo tên món, không mở thế giới, không mất đồ của ai.
- Đổi hình món, đổi cỡ lưới: cái đã xếp nằm yên, chỉ lần xếp sau mới xét theo số mới.

**Từ trên terminal**

| Khái niệm | Từ |
| --- | --- |
| Mang, mang được | `carrying ... of at most ...` |
| Trên tay, dưới đất | `in hand`, `on the ground` |
| Làm với một món | `did put <món> into <túi>`, `did give <món> with <người>` |
| Trong tầm | `within reach` |

### Out of scope

- Nguồn đồ từ thiên nhiên, chế biến: feature riêng.
- Mặc quần áo, đeo balo trên lưng: balo đang tính là một tay.
- Hao mòn, độ bền của từng cái.
- Gộp nhiều cái giống nhau thành một ô.
- Khóa túi, chủ của món.
- Lực, va chạm: không mô phỏng vật lý.
- Màn hình kéo thả: làm cùng client.

### Acceptance criteria

Mỗi tiêu chí dùng thế giới mới, có Na và khi cần thì có Mận.

**Xếp hình**

- [x] Khi xoay chữ L đủ bốn góc, thì đầy đúng các ô.
- [x] Khi xếp chữ L rồi chữ T xoay 180 độ vào lưới 3 x 3, thì vừa khít. Chữ T không xoay ở ô đó thì báo hết chỗ. Ô còn trống thì món một ô bỏ vào được.
- [x] Khi hình thò ra ngoài lưới, thì báo lỗi.
- [x] Khi không chọn ô, thì vào chỗ vừa đầu tiên, tự xoay nếu cần. Dời trong cùng túi thì ô cũ không chặn.
- [x] Khi bỏ túi vào chính nó, hay vào túi con của nó, thì báo lỗi.
- [x] Khi quá `max_load`, tính cả túi con, thì báo số kg và mức tối đa.

**Tay, đất, người khác**

- [x] Khi tay đã có 2 cái, thì nhặt thêm báo lỗi. Bỏ bớt một cái thì nhặt được.
- [x] Khi món dưới đất cách quá 1 m, thì báo không với tới. Có hai cái thì lấy cái gần hơn, ghi id thì lấy đúng cái đó.
- [x] Khi mang quá sức, thì báo lỗi. Đồ trong túi đang mang thì vẫn lấy ra tay được.
- [x] Khi Na đưa búa cho Mận, thì búa ở tay Mận, cả hai có sự kiện. Mận đang ngủ thì báo lỗi.
- [x] Khi Mận đứng gần Na, thì lấy được đồ của Na dù Na thức, ngủ, xỉu hay chết, kể cả đồ trong túi, cả hai có sự kiện. Đứng xa quá 1 m thì báo lỗi.
- [x] Khi ăn, thì cái đó biến mất, dù ở trên tay, trong túi hay dưới đất. Ăn lần nữa thì báo không với tới.
- [x] Khi thiếu món, thiếu `--into`, thừa tùy chọn, bỏ vào thứ không đựng được, thì báo lỗi riêng.

**Nặng và chết**

- [x] Khi mang 30 kg với `strength` 50, thì tải 60%. Chạy tốn hơi, mất sức gấp 1,5. Đứng nghỉ hồi hơi còn một nửa, tim lên 100.
- [x] Khi tải 100%, thì tốc độ còn một nửa, sức mạnh không đổi. Đang ngủ thì tải 0.
- [x] Khi chết, thì đồ còn trên người tới lúc hồi sinh, rồi nằm ở chỗ đã chết, túi còn nguyên đồ.

**Lưu và cấu hình**

- [x] Khi tắt server rồi mở lại, thì từng cái ở đúng chỗ, đúng ô, đúng góc. DB bản trước mở được, số cũ còn nguyên, chưa có cái nào.
- [x] Khi DB có đồ không ai giữ, túi không tồn tại, túi vòng tròn, góc lạ, id trùng, thì báo hỏng, không mở thế giới.
- [x] Khi CSV bỏ món đang có trong thế giới, hay bỏ tính năng đựng của túi đang có đồ, thì báo tên món, file không đổi một byte.
- [x] Khi `shape` hay số trong `containers.csv` sai, thì báo tên file, số dòng, tên cột.
- [x] Khi gõ `game char items`, thì thấy đồ trên tay, lưới của từng túi, đồ dưới đất trong 10 m.

## Solution

### Approach

```text
core/src/items/shape.ts                Hình của món, các ô khi xoay.
core/src/things/things.ts              Một cái, chỗ của nó, thêm, dời, bỏ.
core/src/things/tree.ts                Cái nào trong cái nào, tổng khối lượng.
core/src/things/packing.ts             Tìm ô vừa trong lưới.
core/src/things/reach.ts               Cái nào với tới được, theo thứ tự nào.
core/src/things/save.ts                Kiểm dữ liệu đọc lên.
core/src/characters/move-item.ts       Tác dụng move_item.
core/src/characters/use-item.ts        Tác dụng use_item, bỏ cái đã ăn.
core/src/characters/load.ts            Mức mang được, tải.
core/src/world/surroundings.ts         Đồ quanh một người, để hiện ra.
server/src/storage/thing-table.ts      Ghi, đọc, kiểm món đang dùng.
```

```ts
type Place =
	| { kind: "held"; by: number }
	| { kind: "ground"; at: Point }
	| { kind: "inside"; container: number; at: Cell; turn: 0 | 90 | 180 | 270 };
type Thing = { id: number; item: string; place: Place };
type ThingRef = { code: string; id: number | null };
```

```mermaid
flowchart LR
  ask["interact put hammer --into backpack --at 2,0"] --> row["dòng put: move_item, inside"]
  row --> find["tìm búa, balo trong tầm"]
  find --> loop{"balo nằm trong búa?"}
  loop -- không --> load{"đủ max_load, đủ sức?"}
  load --> fit{"ô trống?"}
  fit --> move["đổi place của búa"]
```

- Vị trí của cái chỉ ghi một lần: ở `place` của nó. Túi không giữ danh sách. Dời túi là dời mọi thứ bên trong.
- Khối lượng cộng bằng gam, số nguyên, để không lệch vì số lẻ.
- `World` thêm `things`. `interact` nhận `things`, trả `things` mới cùng người đã đổi.
- Tải tính lại mỗi tick từ khối lượng đang mang và sức lúc đó, không lưu.
- HTTP: thêm yêu cầu `things` để xem và `create-item` để thử. `Interaction` thêm `into`, `at`, `turn`, và `item` thành `ThingRef`.
- DB, bước nâng cấp thứ chín:

```mermaid
erDiagram
  items ||--o| containers : "đựng được"
  items ||--o{ things : "món nào"
  characters ||--o{ things : "cầm"
  things ||--o{ things : "chứa"
  containers {
    int item_id PK, FK
    int width
    int height
    real max_load
  }
  things {
    int id PK
    int item_id FK
    text place "held, ground, inside"
    int holder_id FK "khi held"
    int container_id FK "khi inside"
    int x "milimét khi ground, ô khi inside"
    int y
    int turn "khi inside"
  }
```

- Mỗi lần lưu xóa rồi ghi lại `things`, như các bảng khác ở [database.md](database.md).

### Decisions

- **Ai đứng gần cũng lấy được đồ của người khác.** Why: An chốt, theo kim chỉ nam. Được lục đồ hay không là luật người chơi tự đặt. Rejected: chỉ lấy của người ngủ, xỉu, chết, vì đó là game đặt luật thay người chơi.
- **Một tác dụng `move_item`, cột `destination` nói đến đâu.** Why: An muốn mọi việc là dòng trong bảng. Muốn "giật đồ" hay "cất tủ" thì thêm dòng. Rejected: mỗi việc một tác dụng, vì năm tác dụng chỉ khác nơi đến.
- **Hình vẽ bằng chữ trong một cột.** Why: An muốn hình chữ L, chữ T, nhìn file là thấy hình. Rejected: chiều rộng, chiều cao, vì chỉ có hình chữ nhật. Danh sách tọa độ, vì khó đọc.
- **Mỗi cái một dòng, không gộp số lượng.** Why: xếp hình thì cái nào cũng có ô riêng. Rejected: gộp đồ giống nhau, vì phải có hai cách lưu. Giá phải trả: nhiều dòng hơn, nên có mức 1000.
- **Mức mang lấy từ `strength`.** Why: tập gym thì mang được nhiều, không thêm chỉ số mới. Rejected: một cột riêng, vì hai số cùng nói về sức.
- **Đồ rơi lại chỗ chết.** Why: hồi sinh ở chỗ khác mà còn đồ thì chết thành cách chở đồ nhanh. Rejected: mất hết, vì chỉ vì một lần chết mà của biến mất khỏi thế giới.
