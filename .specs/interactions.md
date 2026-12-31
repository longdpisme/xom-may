# Vị trí và tương tác

## Goals

Nhân vật đứng ở một chỗ cụ thể. A muốn làm gì với B thì phải đứng đủ gần: server tự đo trước khi làm. Game chỉ có vài tác dụng gốc, còn tương tác là một dòng trong file CSV ghép tầm, hơi và tác dụng. Thêm tương tác là thêm dòng, không sửa code.

Là phần đầu của feature thành phố ở [foundation.md#in-scope](foundation.md#in-scope).

### In scope

**Vị trí**

- Một mặt phẳng chung, chưa có nơi chốn. Vị trí là `x` sang phải, `y` xuống dưới, tính bằng mét, từ -10000 đến 10000, giữ tới milimét.
- Chỉ có đọc và đặt. Đặt là tới ngay, xa mấy cũng được, đang làm gì cũng được: lệnh để thử của người làm game.
- Người mới, người làm lại bằng `reset`, người hồi sinh đứng ở 0, 0. Người không chắn nhau.
- `walk`, `run` không đổi vị trí, như cũ.

**Tác dụng gốc**

| `effect` | `amount` | Kết quả |
| --- | --- | --- |
| `none` | Trống | Chỉ báo cho cả hai biết |
| `use_item` | Trống | Dùng một món cho người kia, xong là hết món đó. Tính năng của món quyết định tác dụng, bản này là ăn uống |
| `push` | 0,1 đến 100 mét | Người kia lùi thẳng ra xa chừng đó. Đứng trùng chỗ thì lùi sang phải. Không ra khỏi mép 10000 m: chỉ lùi tới mép |
| `injure` | Độ mạnh, 0,1 đến 10 | Người kia có một vết thương ở chỗ chọn, không chọn thì ở thân |
| `revive` | Trống | Cứu người đang xỉu, theo luật ở [body.md](body.md) |
| `move_item` | Trống | Dời một món tới nơi ghi ở `destination`, xem [items.md#in-scope](items.md#in-scope) |

- Vết thương chảy bằng `strength` chia 25, nhân độ mạnh, làm tròn, từ 1 đến 20 điểm mỗi phút. Độ mạnh 1: người mới là 2, cơ 60 kg là 4.
- Yếu vì mất máu thì không `push`, không `injure` được. Người kia đã có đủ 10 vết thì `injure` báo lỗi.
- Bị `push`, `injure` lúc đang ngủ thì tỉnh dậy.
- `use_item` với người đang ngủ hay đang xỉu thì báo lỗi.

**Tương tác**

[interactions.csv](../data/interactions/interactions.csv), mỗi dòng một tương tác, sửa rồi chạy lại server:

| Cột | Giá trị |
| --- | --- |
| `code` | Mã, dùng trong lệnh, không trùng |
| `name` | 1 đến 16 ký tự |
| `range` | Tầm, 0 đến 100 m |
| `stamina_cost` | Hơi mất ngay, số nguyên 0 đến 100 |
| `effect`, `amount` | Bảng trên |
| `destination` | `hand`, `ground`, `inside` hoặc `target` với `move_item`. Còn lại để trống |

Số lẻ tối đa 2 chữ số. Năm dòng làm với người ở đây, năm dòng dời đồ ở [items.md#in-scope](items.md#in-scope):

| `code` | Tầm | Hơi | `effect` | `amount` |
| --- | --- | --- | --- | --- |
| `use` | 1 | 0 | `use_item` | |
| `touch` | 1 | 0 | `none` | |
| `push` | 1 | 3 | `push` | 1 |
| `hit` | 1,5 | 5 | `injure` | 1 |
| `revive` | 1 | 2 | `revive` | |

- Một lệnh cho mọi tương tác: `game char interact <code> [<item>] [<id>]`. Số là id người, chữ là món, trước sau đều được. Món bắt buộc với `use_item`, `move_item`. `--part` chỉ dùng được với `injure`. Ghi thừa thì báo lỗi.
- Cách nhau đúng bằng tầm thì được. Không làm với chính mình, trừ `use_item` và `move_item`. Thiếu id ở tương tác cần người kia thì báo lỗi.
- `game char use <item>` là tương tác `use` với chính mình. Tầm của `use` đo tới món dưới đất.
- Người làm phải sống, thức, tỉnh, đủ hơi. Người kia phải còn sống, trừ khi lấy đồ của họ. Báo lỗi thì không mất hơi, không ai thay đổi.
- Tắt kiểm tầm bằng `range = false` ở mục `[checks]` của [settings.toml](../data/settings.toml): xa mấy cũng làm được, với người lẫn đồ dưới đất. Mọi kiểm tra khác giữ nguyên. Không ghi id của món thì vẫn lấy cái gần nhất.
- Lệnh `revive` không kèm id còn lại để thử, không cần ai ở gần.

**Từ trên terminal**

| Khái niệm | Từ |
| --- | --- |
| Đặt vị trí | `placed at` |
| Làm, bị làm một tương tác | `did <code> on`, `got <code> from` |
| Trong tầm | `in reach` |

### Out of scope

- Đi từ từ, tốc độ, chống dịch chuyển gian lận: làm cùng client và server nhiều người. Lúc đó người chơi không được dùng lệnh đặt vị trí này.
- Nơi chốn, cửa, vật cản.
- Lực, khối lượng, va chạm: không mô phỏng vật lý.
- Một tương tác có nhiều tác dụng cùng lúc.
- Vũ khí. Băng cho người khác.

### Acceptance criteria

Mỗi tiêu chí dùng thế giới mới, có Na và khi cần thì có Mận, trừ khi ghi khác.

**Vị trí**

- [x] Khi vừa tạo, làm lại, hoặc hồi sinh, thì đứng ở 0, 0.
- [x] Khi đặt vị trí, thì tới ngay, việc đang làm giữ nguyên. Khi chạy 5 giây, thì vị trí không đổi.
- [x] Khi đặt xa hơn 10000 m, hoặc không phải số, thì báo lỗi.
- [x] Khi gõ `game char position`, thì thấy vị trí, mọi người cách bao xa, và mã các tương tác tới được.

**Tương tác**

- [x] Với từng tương tác: đúng tầm thì được và mất đúng số hơi, quá tầm 1 cm thì báo cách bao xa và tầm bao nhiêu, thiếu 1 hơi thì báo lỗi.
- [x] Với từng tương tác: người làm ngủ, xỉu, chết, người kia đã chết, không có người đó, hay làm với chính mình, thì báo lỗi riêng. Riêng `use` với chính mình thì được.
- [x] Khi mã không có, thiếu món, thừa món, thừa chỗ trên người, thì báo lỗi riêng.
- [x] Khi Na dùng phở cho Mận, thì phở ngấm ở Mận, không ngấm ở Na. Mận đang ngủ hay xỉu thì báo lỗi.
- [x] Khi chạm, thì cả hai có sự kiện, không chỉ số nào đổi.
- [x] Khi đẩy, thì Mận lùi đúng 1 m, đang ngủ thì tỉnh. Mận ở sát mép thì chỉ lùi tới mép.
- [x] Khi đánh, thì có vết thương đúng chỗ, đang ngủ thì tỉnh. Cơ 60 kg thì vết chảy 4. Mận đã có 10 vết thì báo lỗi, không ai thay đổi.
- [x] Khi máu dưới 70, thì không đẩy, không đánh được.
- [x] Khi cứu, thì người đang xỉu được cứu. Không xỉu, hoặc đang được cứu rồi, thì báo lỗi.

**Tắt kiểm tầm**

- [x] Khi `checks.range` là `false`, thì cách 9 km vẫn chạm, đẩy, đánh, cứu, nhặt được, thiếu hơi vẫn báo lỗi, và `game char position` ghi mọi tương tác đều tới được.
- [x] Khi `checks.range` là `false`, thì server in cảnh báo lúc mở. Không ghi mục đó, hay ghi `true`, thì kiểm tầm như thường, không cảnh báo.
- [x] Khi `checks.range` không phải `true` hay `false`, thì báo lỗi nêu đúng mục đó, không mở thế giới.

**Lưu và cấu hình**

- [x] Khi thêm dòng `kick,Đá,3,8,injure,2.5` rồi chạy lại, thì `interact kick` dùng được, vết chảy 5.
- [x] Khi tắt server rồi mở lại, thì vị trí còn nguyên. DB bản trước mở được, mọi người đứng ở 0, 0.
- [x] Khi file có mã sai, trùng, tên trống, tác dụng lạ, số ngoài khoảng, `amount` hay `destination` thừa hoặc thiếu, thì báo tên file và chỗ sai, không mở thế giới.

## Solution

### Approach

```text
core/src/space/space.ts                  Điểm, khoảng cách, lùi ra xa.
core/src/interactions/interactions.ts    Tác dụng gốc, một dòng của bảng, một lần tương tác.
core/src/interactions/parse.ts           Kiểm bảng interactions.
core/src/characters/interact.ts          Kiểm chung một lần, rồi mỗi tác dụng một nhánh.
core/src/world/surroundings.ts           Ai ở cách bao xa, tương tác nào tới được.
server/src/storage/interaction-table.ts  Nạp và đọc bảng trong DB.
```

```ts
type InteractionEffect =
	| { kind: "none" }
	| { kind: "use_item" }
	| { kind: "push"; distance: number }
	| { kind: "injure"; force: number }
	| { kind: "revive" }
	| { kind: "move_item"; destination: Destination };
type Interaction = {
	code: string;
	target: number | null;
	item: ThingRef | null;
	part: BodyPart | null;
	into: ThingRef | null;
	at: Cell | null;
	turn: Turn | null;
};
```

```mermaid
flowchart LR
  any["interact hit 2"] --> row["dòng hit trong bảng"]
  row --> actor{"người làm thức, tỉnh?"}
  actor --> near{"khoảng cách <= range?"}
  near --> pay{"đủ stamina_cost?"}
  pay --> effect["effect: injure"]
```

- Vị trí lưu bằng milimét, số nguyên, nên đọc lên y như lúc ghi. Lệnh và CSV dùng mét.
- `interact` là lệnh riêng của thế giới, vì nó đổi hai nhân vật cùng lúc. Trên HTTP cũng vậy. Đọc vị trí là yêu cầu `position`.
- Sự kiện: người làm có `did`, người kia có `got`, kèm mã tương tác. Tác dụng thì là các sự kiện có sẵn.
- Tắt kiểm tầm thì lệnh thấy mọi `range` là vô cực. Phần kiểm không có nhánh riêng, nên bật lại là chạy đúng như cũ.
- DB, bước nâng cấp thứ tám: bảng `interactions`, xóa rồi ghi lại theo CSV mỗi lần mở. `characters` thêm `x`, `y`.

### Decisions

- **Tác dụng gốc ở code, tương tác ở bảng.** Why: kim chỉ nam của An, game như một ngôn ngữ lập trình: cho những thứ cơ bản nhất, người khác ghép thêm. Rejected: mỗi tương tác một nhánh trong code, vì thêm "đá" hay "ôm" là phải sửa code.
- **Một lệnh `interact`.** Why: An muốn vậy. Tương tác mới trong bảng dùng được ngay, không cần lệnh mới. `use` cho chính mình giữ riêng, vì không có ai để đo.
- **Kiểm tầm tắt được, mặc định bật.** Why: An muốn lúc làm GUI thì tạm tin GUI, đỡ vướng. Ở `settings.toml`, vì đó là cách chạy server, không phải dữ liệu game. Giá phải trả: tắt lúc có người chơi thật thì ai sửa app cũng với được từ xa, nên có cảnh báo. Rejected: bỏ hẳn phần kiểm, vì sau này phải viết lại.
- **Vị trí chỉ đọc và đặt.** Why: bản này chỉ cần vị trí để kiểm tầm. Rejected: server đưa đi từ từ theo tốc độ, vì chưa có client để thấy.
- **Vết thương, không trừ máu ngay.** Why: mọi chỉ số tăng giảm dần, và dùng lại luật máu, băng, cứu đã có.
