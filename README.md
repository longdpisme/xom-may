# Thành phố

Tên tạm, chưa đặt tên game.

Game online 2D, nhìn từ trên xuống, giả lập đời sống trong một thành phố. Luật chơi nằm trong Game Core, tách khỏi giao diện.

## Đang ở đâu

| Phần | Spec | Trạng thái |
| --- | --- | --- |
| Game Core: cơ chế sinh học, đồ ăn, CLI | [game-core.md](.specs/game-core.md), [server.md](.specs/server.md), [cli.md](.specs/cli.md) | Xong, thử bằng lệnh `game` |
| Lưu món và thế giới vào DB | [database.md](.specs/database.md) | Xong |
| Bảng chỉ số, luật sức | [stats.md](.specs/stats.md) | Xong, thử bằng lệnh `game` |
| Cơ thể: vóc dáng, tập gym, giờ ngủ, máu, xỉu, chết | [body.md](.specs/body.md) | Xong, thử bằng lệnh `game` |
| Sức khỏe: nhịp tim, thân nhiệt, rượu, độc, chỉ số thẻ | [health.md](.specs/health.md) | Xong, thử bằng lệnh `game` |
| Thành phố: vị trí, tương tác giữa hai người | [interactions.md](.specs/interactions.md) | Xong, thử bằng lệnh `game` |
| Thành phố: đồ vật, balo xếp hình | [items.md](.specs/items.md) | Xong, thử bằng lệnh `game` |
| Thành phố: lời nói, chữ viết, thoát game | Chưa có | Làm tiếp |
| Server cho nhiều người | Chưa có | Làm sau thành phố |
| Client Godot: app điện thoại | Chưa có | Làm sau server |

## Chạy thử

Cần Node 26. Terminal 1:

```sh
npm ci
npm run build
npm link
npm run dev
```

Terminal 2, ở thư mục nào cũng được:

```sh
game item create pho
game char eat pho
game char run
game body --watch
game help
```

- Sửa cài đặt: [settings.toml](data/settings.toml). Sửa món: xem [Danh sách món](#danh-sách-món). Sửa chỉ số: xem [Bảng chỉ số](#bảng-chỉ-số). Sửa xong thì chạy lại `npm run dev`.
- Thế giới nằm trong file `city.db`. Tắt `npm run dev` bằng Ctrl+C trước, rồi:
  - Làm lại từ đầu: xóa file đó.
  - Sao lưu: chép file đó. Đang chạy thì đừng chép, sẽ thiếu dữ liệu mới. Lỡ bị tắt ngang thì chạy lại, bấm Ctrl+C, rồi mới chép.

## Danh sách món

Bốn file CSV trong [data/items/](data/items/), mở bằng bảng tính được. Món nào cũng có một dòng ở `items.csv`. Món ăn uống được thì có thêm một dòng ở `consumables.csv` và ít nhất một dòng ở `item_effects.csv`. Món đựng được thì có thêm một dòng ở `containers.csv`.

[items.csv](data/items/items.csv), thứ tự dòng là thứ tự hiện ra:

| Cột | Ý nghĩa |
| --- | --- |
| `code` | Mã, không trùng: tiếng Anh, chữ thường, số, gạch dưới |
| `name` | Tên. Có dấu phẩy thì đặt trong ngoặc kép |
| `kind` | Loại chính, để xếp nhóm: `food`, `drink`, `bag`, `tool`, hay mã khác tùy ý |
| `weight` | Nặng bao nhiêu kg, từ 0.01, tối đa 2 số lẻ |
| `volume` | Bao nhiêu lít, chỉ để xem, từ 0.01, tối đa 2 số lẻ |
| `durability_max` | Dùng được mấy lần thì hỏng. Để trống là không hao mòn |
| `shape` | Hình khi xếp vào túi: `#` là ô đầy, `.` là ô trống, `/` là xuống hàng. `##/#.` là chữ L, `###/.#.` là chữ T. Mỗi ô chừng 10 cm, tối đa 10 x 10 |

[consumables.csv](data/items/consumables.csv), món ăn uống được thì dùng ra sao:

| Cột | Ý nghĩa |
| --- | --- |
| `item_code` | Mã của món trong `items.csv` |
| `action` | `eat` hoặc `drink`, để giao diện vẽ động tác |
| `digest_time` | Số phút ngấm hết, 1 đến 120 |

[item_effects.csv](data/items/item_effects.csv), món tác động lên chỉ số nào, mỗi tác động một dòng:

| Cột | Ý nghĩa |
| --- | --- |
| `item_code` | Mã của món trong `consumables.csv` |
| `stat` | Mã chỉ số trong [stats.csv](data/stats/stats.csv) |
| `mode` | `add`: cộng dần từng ấy. `shift`: trong lúc ngấm, nhịp tim hay thân nhiệt cao hơn từng ấy. `boost`: trong lúc ngấm, tăng nhanh hơn từng ấy phần trăm |
| `amount` | -100 đến 100, khác 0, tối đa 2 số lẻ. Số âm là làm giảm |

[containers.csv](data/items/containers.csv), món đựng được món khác:

| Cột | Ý nghĩa |
| --- | --- |
| `item_code` | Mã của món trong `items.csv` |
| `width`, `height` | Lưới bên trong rộng, cao mấy ô, 1 đến 10 |
| `max_load` | Đựng được bao nhiêu kg, từ 0.01, tối đa 2 số lẻ |

Luật chung cho mọi file CSV:

- Tên cột không ghi đơn vị, đơn vị nằm ở các bảng trong file này.

- `code` đã đặt thì đừng đổi: dữ liệu khác gọi tới nó. Không có cột id số, DB tự sinh.
- Lưu dạng CSV, ngăn cách bằng dấu phẩy, mã hóa UTF-8. Google Sheets tải về CSV là đúng sẵn. Excel thì chọn "CSV UTF-8". Excel ở máy tiếng Việt có thể ngăn cách bằng dấu chấm phẩy, khi đó `npm run dev` báo lỗi.

## Bảng chỉ số

[stats.csv](data/stats/stats.csv), mỗi chỉ số một dòng, đủ mười hai dòng, không thêm mã mới được:

| Cột | Ý nghĩa |
| --- | --- |
| `code` | Mã, không đổi |
| `name` | Tên hiện ra, tối đa 16 ký tự |
| `unit` | Đơn vị hiện ra, 1 đến 3 ký tự: `%`, `kg`, `bpm` |
| `decimals` | Hiện mấy số lẻ, 0 hoặc 1 |
| `enabled` | `yes` là dùng, `no` là tắt |
| `min`, `max` | Mức thấp nhất, cao nhất, 0 đến 999, cách nhau ít nhất 10 |
| `start` | Mức của nhân vật mới |
| `respawn` | Mức sau hồi sinh. Để trống là giữ nguyên |
| `stand`, `walk`, `run`, `sleep`, `train` | Đổi mấy điểm mỗi phút khi đứng, đi, chạy, ngủ, tập. Tối đa 2 số lẻ |
| `pull` | Mỗi phút tự về `start` bao nhiêu phần trăm quãng đường. 0 là không tự về |

[thresholds.csv](data/stats/thresholds.csv), các mốc, như dưới bao nhiêu máu thì xỉu: `stat` là mã chỉ số, `code` là tên mốc, `points` là số điểm. Ý nghĩa từng mốc ở [stats.md#in-scope](.specs/stats.md#in-scope). Xem số đang dùng: `game stat list`.

[ratings.csv](data/stats/ratings.csv), tốc độ, sức mạnh, sức bền tính từ cơ thể ra sao: gốc, mỗi kg cơ, mỗi % mỡ, mỗi cm cao, và mất bao nhiêu phần trăm khi đói, mệt, choáng, say, đau bụng, mang nặng hết mức. Ý nghĩa từng cột ở [health.md#in-scope](.specs/health.md#in-scope).

## Tương tác

[interactions.csv](data/interactions/interactions.csv): mỗi dòng là một việc làm với người khác hay với đồ vật. `range` là tầm, tính bằng mét. Muốn tạm bỏ kiểm tầm, như lúc làm GUI, thì đặt `range = false` ở mục `[checks]` của [settings.toml](data/settings.toml). `stamina_cost` là số hơi tốn. `effect`, `amount`, `destination` là tác dụng gì, mạnh bao nhiêu, đồ đi đâu. Muốn có "đá" hay "ôm" thì thêm một dòng, không sửa code. Các tác dụng có sẵn ở [interactions.md#in-scope](.specs/interactions.md#in-scope).

Thử xếp balo:

```sh
game item create backpack
game item create hammer
game char interact put hammer --into backpack --at 2,0 --rot 90
game char items
```

## Đọc gì trước

- [foundation.md](.specs/foundation.md): game là gì, phạm vi, giới hạn chung.
- [AGENTS.md](AGENTS.md): cách người và AI làm việc trong repo này.

## Bản quyền

Hình, tên và nội dung là gốc của dự án. Chưa có giấy phép mở.
