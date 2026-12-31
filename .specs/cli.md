# CLI

## Goals

Công cụ thử cho người làm game: gõ lệnh `game` vào thế giới đang chạy, như `game char use pho`. Người chơi sau này vào game bằng client. Luật chơi nằm ở [game-core.md](game-core.md), thế giới do [server.md](server.md) giữ.

CLI là một file chạy được, tên `game`. Lệnh thường: gõ một lệnh, in chữ, xong. Riêng lệnh theo dõi thì chạy tới khi bấm Ctrl+C. Không phải TUI: không có phím bấm, không chiếm cả màn hình. Nó là công cụ thử cho người làm game. Người chơi sau này vào game bằng client.

### In scope

**Chọn nhân vật**

- Chọn nhân vật giống chọn nhánh trong git:
  - Chọn một nhân vật thì CLI trên máy đó nhớ, riêng cho từng thế giới. Lệnh sau không ghi id thì là cho nhân vật đang chọn.
  - Ghi id trong lệnh thì dùng id đó, không đổi nhân vật đang chọn.
  - Chưa chọn ai thì là nhân vật được tạo đầu tiên.
  - Nhân vật đang chọn không còn trong thế giới thì báo lỗi, nhắc chọn lại.
- Danh sách nhân vật hiện id, tên, hoạt động, và đánh dấu người đang chọn.

**Xem và theo dõi**

- Mọi chữ in ra terminal là tiếng Anh: kết quả, lỗi, trợ giúp, sự kiện, nhật ký. Giữ nguyên tên nhân vật và mọi `name` trong CSV: món, chỉ số, chỉ số thẻ. Các tên này là tiếng Việt. Số lẻ dùng dấu chấm. Mỗi khái niệm một từ, dùng y hệt trong lệnh, chữ in ra và code:

| Khái niệm | Từ |
| --- | --- |
| No, khát, sức, hơi | `satiety`, `hydration`, `energy`, `stamina` |
| Đứng, đi bộ, chạy, ngủ | `standing`, `walking`, `running`, `sleeping` |
| Tăng, giảm, đứng yên | `rising`, `falling`, `steady` |
| Dùng món, còn chờ ngấm | `used`, `digesting` |
| Hết hơi, chạm 0 | `out of stamina`, `depleted` |
| Ban ngày, ban đêm | `daytime`, `nighttime` |
| File lưu thế giới | `save file` |

Từ của cơ thể, như `fat`, `injury`, `unconscious`, ở [body.md#in-scope](body.md#in-scope). Từ của sức khỏe, như `heart rate`, `drunk`, ở [health.md#in-scope](health.md#in-scope).

- Số và đơn vị viết liền, không có dấu cách: `61.8kg`, `165cm`, `37.0°C`, `72bpm`, `20min`, `0.5l`. Riêng `/min` cũng viết liền sau số.

- Ba thứ xem được: giờ, cơ thể, sự kiện. Mỗi thứ một lệnh: gõ không thì xem một lần, thêm `--watch` thì theo dõi liên tục tới khi bấm Ctrl+C.
- Xem cơ thể một lần thì hiện đồng hồ game, tên, hoạt động, vóc dáng, các nhãn, chiều cao, cân nặng, BMI, phần trăm mỡ, ba chỉ số thẻ, khung giờ ngủ, mười hai thanh và mọi vết thương.
- Thanh vẽ bằng khối, 20 ô chia đều khoảng của chỉ số, với chỉ số từ 0 đến 100 là 5 điểm mỗi ô, ô lẻ làm tròn lên: `█` là phần đang có, `░` là phần còn trống. Kèm số điểm làm tròn lên theo `decimals` của chỉ số, đơn vị, và chiều đang tăng, giảm hay đứng yên. Đứng yên là khi tick tới không làm chỉ số đổi, vì đã chạm mức thấp nhất hoặc cao nhất.
- Còn đồ đang ngấm thì hiện thêm số điểm còn chờ, làm tròn ra xa số 0, món làm giảm thì là số âm. Ví dụ: `Nước       ██████████████░░░░░░ 70% falling`, `Độ no      ███████████████░░░░░ 75% rising, digesting 30%`.
- Theo dõi có ba kiểu hiện:
  - Vẽ đè tại chỗ, trông như `htop`: mặc định. Có khung cho từng nhân vật, đầu khung ghi tên, hoạt động và đồng hồ game, ba dòng dưới ghi vóc dáng và các nhãn, chiều cao và cân nặng, rồi chỉ số thẻ và khung giờ ngủ. Nhiều nhãn quá một dòng thì cắt, thay bằng `…`. Cập nhật theo số tick mỗi giây, tối đa 10 lần mỗi giây.
  - Vẽ đè, bỏ biểu đồ: thêm `--compact`, chỉ cho cơ thể. Khung chỉ còn thanh và số, dù màn hình rộng bao nhiêu. Màn hình quá hẹp, thiếu dòng, hay ghi vào file thì tự chuyển sang từng dòng như kiểu mặc định. Không dùng cùng `--log`.
  - Từng dòng: mỗi giây thật in thêm một dòng, dòng cũ còn nguyên, để cuộn lại xem. Tự dùng kiểu này khi kết quả không ra thẳng màn hình, như ghi vào file.
- Không dùng màu. Mọi thứ đọc được bằng chữ và khối.
- Đang theo dõi mà thế giới tắt, hay tắt rồi mở lại, thì lệnh báo mất kết nối và thoát với lỗi. Muốn xem tiếp thì gõ lại.
- Theo dõi sự kiện mà bị lỡ, vì có quá nhiều sự kiện một lúc, thì báo số sự kiện bị lỡ và nhắc xem file nhật ký.
- Có lệnh trợ giúp liệt kê mọi lệnh kèm một dòng giải thích.
- Theo dõi từng thứ:
  - Theo dõi giờ: đồng hồ game, ban ngày hay ban đêm.
  - Theo dõi cơ thể: đồng hồ game, hoạt động, và cho từng chỉ số là số điểm tới 2 số lẻ, tốc độ đang đổi tính ra điểm mỗi phút, số điểm còn chờ ngấm. Kiểu vẽ đè có thêm thanh và biểu đồ cho từng chỉ số. Theo dõi được nhiều nhân vật cùng lúc để so sánh, xếp theo đúng thứ tự đã gõ.
  - Theo dõi sự kiện: riêng lệnh này luôn theo kiểu từng dòng và chỉ in khi có sự kiện mới, mỗi sự kiện một dòng, kèm đồng hồ game và tên nhân vật. Của mọi nhân vật, hoặc chỉ những người được ghi id. Bắt đầu từ lúc gõ lệnh, không in sự kiện cũ. Xem một lần thì in 20 sự kiện gần nhất từ lúc mở thế giới.
- Terminal 1 cũng in mọi sự kiện, từ lúc mở thế giới.
- Mọi sự kiện được ghi nối vào một file nhật ký, để tắt CLI rồi vẫn xem lại, tìm kiếm được. Mở lại thế giới thì ghi tiếp, không xóa dòng cũ.
- Biểu đồ là một hàng ký tự cao thấp, mỗi cột một giây thật, lấy số cuối cùng nhận được trong giây đó, tối đa 60 cột, mới nhất ở bên phải. Màn hình hẹp thì bớt cột, không đủ 10 cột thì bỏ biểu đồ, thanh và số vẫn còn đủ. Màn hình hẹp hơn 77 cột, hoặc không đủ dòng cho mọi khung, thì báo một câu rồi tự chuyển sang kiểu từng dòng, kể cả khi bị thu hẹp giữa chừng.
  - Vẽ từ lúc mở lệnh theo dõi, không có số liệu trước đó.
  - Đáy và đỉnh là mức thấp nhất, cao nhất đang hiện trên biểu đồ, có ghi số: đáy bên trái, đỉnh bên phải. Chênh dưới 1 điểm thì lấy khoảng rộng 1 điểm: đáy là số nguyên ngay dưới nếu khoảng đó chứa đủ, không thì đáy là mức thấp nhất. Làm vậy để chỉ số đổi rất ít không trông như dao động.
  - No, khát, sức đổi rất chậm, ở tốc độ thường biểu đồ gần như phẳng. Muốn thấy rõ thì tăng tốc độ thế giới.

**Món**

- CLI có lệnh liệt kê mọi món, và lệnh liệt kê mọi chỉ số.

### Out of scope

- Màn hình cho người chơi: feature client.
- TUI, màu, phím bấm.

### Acceptance criteria

Mỗi tiêu chí dùng thế giới mới, chỉ có nhân vật chính, trừ khi ghi khác. Số tick mỗi giây là 1 và tốc độ là 1, trừ khi ghi khác. "Chờ" trong các tiêu chí là lệnh chờ, trừ khi ghi "giây thật".

**Lệnh**

- [x] Khi clone mới, cài đặt và build, thì file `dist/game.js` chạy được, và sau khi cài lệnh thì gõ `game time` ở thư mục nào cũng được.
- [x] Khi gõ `game help`, thì thấy mọi lệnh. Khi dùng `--log` mà thiếu `--watch`, thì báo lỗi.
- [x] Khi server không trả lời quá 60 giây, thì CLI báo lỗi và thoát mã 1.
- [x] Khi có chữ tiếng Việt trong code của CLI, server hoặc phần dùng chung, thì test báo lỗi.
- [x] Khi gõ `eat` hoặc `drink` thay cho `use`, thì kết quả y hệt. Khi gõ mã món không có, thì báo lỗi.

**Chọn nhân vật**

- [x] Khi có Na và Mận mà chưa chọn ai, thì lệnh không ghi id là cho Na. Khi chọn Mận rồi liệt kê, thì thấy id, tên, hoạt động của cả hai, dấu `*` ở Mận.
- [x] Khi có Na và Mận, chọn Mận rồi dùng bánh mì không ghi id, thì chỉ Mận ngấm. Gõ lệnh ghi id 1 thì chỉ Na đổi, và Mận vẫn là người đang chọn, kể cả ở terminal mới.
- [x] Khi chọn hoặc ghi id 3 chưa có, hay `bong` không phải số, thì báo lỗi, người đang chọn không đổi. Khi thế giới mở lại từ đầu mà người đang chọn không còn, thì lệnh không ghi id báo lỗi, nhắc chọn lại.

**Xem và theo dõi**

- [x] Khi liệt kê món, thì thấy đủ mã, tên, loại, khối lượng, thể tích, cách dùng, số phút ngấm và mọi tác động của mọi món trong file.
- [x] Khi xem lúc khát 70 và đang đứng, thì hiện `Nước       ██████████████░░░░░░ 70% falling`. Khi khát là 0, thì hiện `steady`. Khi hơi 100 mà đứng, thì thanh hơi hiện `steady`.
- [x] Khi theo dõi cơ thể lúc khát là 69,5 và đang đứng, thì có `69.50` và `-0.50/min` ở chỉ số khát.
- [x] Khi theo dõi sự kiện rồi dùng phở và chạy tới hết hơi, thì in lần lượt dùng phở, đổi sang chạy, hết hơi, mỗi dòng có đồng hồ game và tên. Ghi id người khác thì không in các dòng đó. Sự kiện có trước lúc gõ lệnh thì không in. Xem sự kiện một lần sau đó thì thấy sự kiện tạo Na, rồi đúng ba sự kiện ấy. Terminal 1 in đủ mọi sự kiện.
- [x] Khi theo dõi giờ hoặc cơ thể trên màn hình, thì số đổi ngay tại chỗ, không thêm dòng mới. Bấm Ctrl+C thì thoát, con trỏ hiện lại, số cuối còn trên màn hình.
- [x] Khi chọn kiểu từng dòng, hoặc ghi kết quả vào file, thì mỗi giây thật có thêm một dòng mới, dòng cũ còn nguyên, không có ký tự điều khiển màn hình.
- [x] Khi theo dõi một người đang chạy trong 10 giây thật, thì biểu đồ hơi có 10 cột đi xuống, đáy và đỉnh ghi đúng mức thấp nhất, cao nhất. Khi hơi đứng yên ở 100, thì biểu đồ phẳng.
- [x] Khi theo dõi cơ thể trên màn hình rộng 102 cột, thì có biểu đồ, bên trái ghi đáy, bên phải ghi đỉnh. Rộng 101 cột thì không có biểu đồ. Không lần nào có mã màu.
- [x] Khi theo dõi cơ thể với `--compact` trên màn hình rộng 200 cột, thì có đủ thanh và số, không có biểu đồ. Rộng 76 cột hoặc ghi vào file thì in từng dòng. Khi dùng `--compact` mà thiếu `--watch`, dùng cùng `--log`, hoặc dùng với `game time`, thì báo lỗi.
- [x] Khi màn hình rộng 77 cột, thì không dòng nào bị gãy, thanh và số vẫn đủ. Khi màn hình rộng 76 cột, hoặc đang theo dõi mà thu xuống 76, thì báo một câu và in từng dòng.
- [x] Khi mọi nhãn cùng đúng, thì dòng nhãn bị cắt, khung vẫn thẳng.
- [x] Khi đang theo dõi mà tắt `npm run dev`, thì lệnh báo mất kết nối, thoát với lỗi, con trỏ hiện lại.
- [x] Khi đang theo dõi sự kiện mà có 1200 sự kiện giữa hai lần hỏi, thì in 1000 cái mới nhất và một dòng báo lỡ 200.
- [x] Khi theo dõi quá 60 giây thật, thì biểu đồ giữ 60 cột mới nhất.
- [x] Khi in sự kiện hoặc cơ thể từng dòng của Na và Mận, thì dấu `|` sau tên nằm cùng một cột.
- [x] Khi theo dõi cơ thể của id 1 và 2, thì thấy cả hai, Na trước, Mận sau, có tên. Kiểu từng dòng thì mỗi giây có hai dòng.

## Solution

### Approach

**Thư mục**

```text
cli/src/             Gửi một lệnh tới server, in chữ tiếng Anh.
protocol/src/        Kiểu tin nhắn giữa CLI và server, và phần chữ cả hai cùng in.
dist/game.js         File chạy của CLI, do `npm run build` tạo. Không đưa vào git.
scripts/             Script build.
```

**CLI**

- `npm run build` gộp CLI thành một file `dist/game.js`, chạy được luôn bằng Node. `npm link` một lần thì có lệnh `game` ở mọi thư mục.
- Cú pháp: `game <resource> <action> [...]`. Thành công thì mã thoát 0, lỗi thì 1. `game` hay `game help` in trợ giúp, `game <resource>` in các việc của thứ đó.

| Lệnh | Việc |
| --- | --- |
| `game time` | Giờ trong game, ban ngày hay ban đêm |
| `game char create <name>` | Tạo nhân vật, in id. `--height <cm>` chọn chiều cao, không ghi thì 165 |
| `game char list` | Mọi nhân vật, dấu `*` ở người đang chọn |
| `game char switch <id>` | Chọn nhân vật cho các lệnh sau |
| `game char use <item>` | Dùng món, tính năng của món quyết định tác dụng. Bản này là ăn hoặc uống. `eat` và `drink` là tên gọi khác, y hệt |
| `game char run`, `walk`, `stand`, `train` | Chạy, đi bộ, đứng yên, tập |
| `game char sleep`, `wake` | Ngủ, dậy |
| `game char injuries` | Các vết thương kèm số thứ tự |
| `game char bandage <n>` | Băng vết số `<n>` |
| `game char position` | Vị trí, mọi người cách bao xa, tương tác nào tới được |
| `game char position <x> <y>` | Để thử: đặt nhân vật ở đó ngay, tính bằng mét |
| `game char interact <code> [<item>] [<id>]` | Làm một tương tác trong [interactions.csv](../data/interactions/interactions.csv), như `interact give hammer 2`. `--part <part>` chọn chỗ trên người |
| `game char interact put <item> --into <item>` | Xếp vào túi. `--at <x,y>` chọn ô, đếm từ 0. `--rot <n>` xoay 0, 90, 180, 270 |
| `game char items` | Đồ trên tay, lưới của từng túi, đồ dưới đất trong 10 m |
| `game char revive` | Để thử: cứu mà không cần ai ở gần |
| `game char injure <part> <bleed>` | Để thử: gây một vết, chảy 1 đến 20 điểm mỗi phút |
| `game char reset` | Để thử: làm lại nhân vật |
| `game body` | Cơ thể: giờ, tên, hoạt động, vóc dáng, chiều cao, cân nặng, chỉ số thẻ, mười hai thanh, vết thương |
| `game body set <stat> <value>` | Để thử: đặt một chỉ số theo mã ở [stats.csv](../data/stats/stats.csv) |
| `game stat list` | Mọi chỉ số: mã, tên, khoảng, mức lúc đầu, tốc độ từng hoạt động, `pull`, các mốc |
| `game item create <code>` | Để thử: tạo một cái vào tay, không cầm được thì dưới chân |
| `game item list` | Mọi món: mã, tên, loại, khối lượng, thể tích, hình, đựng được bao nhiêu, cách dùng, số phút ngấm, các tác động |
| `game event` | 20 sự kiện gần nhất |
| `game world speed <n>` | Để thử: chạy nhanh gấp `<n>` lần |
| `game world pause`, `resume` | Để thử: dừng, chạy tiếp |
| `game world wait <n>s`, `<n>m`, `<n>h` | Để thử: chờ giây, phút, giờ |

- `<item>` là mã món như `pho`, hoặc `pho:12` cho đúng một cái. Riêng `item create` chỉ nhận mã.
- `--char <id>` dùng được với `item create`, mọi lệnh `char` và `body` tác động lên một nhân vật, như `game char run --char 2`. `game body` và `game event` nhận nhiều id: `--char 1,2`. `game event` không ghi id thì là mọi người.
- Người đang chọn lưu ở `~/.game-cli.json`, đổi bằng biến môi trường `GAME_CONFIG`. Mỗi `PORT` một id nhân vật, không có gì của thế giới. Server không biết ai đang được chọn.

- `--watch` dùng với `game time`, `game body`, `game event`: theo dõi liên tục.
- `--log` dùng thêm với `--watch` ở `game time` và `game body`: theo kiểu từng dòng. Có `--log` mà thiếu `--watch` thì báo lỗi.
- `--compact` dùng thêm với `--watch` ở `game body`: bỏ biểu đồ. Thiếu `--watch` hoặc có cả `--log` thì báo lỗi.
- Hành động luôn là động từ, `--` chỉ dành cho tùy chọn.

Mẫu của `game char list`:

```text
* 1   Na    standing
  2   Mận   running
```

Mẫu của `game body --watch`, đang chạy và vừa ăn phở. Số ở hai đầu biểu đồ là đáy và đỉnh:

```text
┌ Na, running ───────────────────────────────────────────────────────────────────────── Day 1, 06:14, daytime ─┐
│ average                                                                                                      │
│ 165cm, 61.7kg, BMI 22.7, 19.4% body fat                                                                      │
│ tốc độ 60, sức mạnh 50, sức bền 55                                                 sleep window 22:00-06:00 │
│ Độ no       █████████████████░░░  80.31%     +1.50/min  digesting 39.57    80.00         ▁▁▁▁▁▂▂▂▂▂▃▃▃  81.00│
│ Nước        ████████████████░░░░  79.89%     -0.50/min  digesting 9.89     79.00         █████████████  80.00│
│ Năng lượng  ████████████████░░░░  79.61%     -1.80/min                     79.00         ████▇▇▇▇▆▆▆▆▅  80.00│
│ Thể lực     ██████████████████░░  87.20%    -60.00/min                     87.20         ██▇▇▆▅▅▄▃▃▂▁▁  99.20│
│ Máu         ████████████████████ 100.00%      0.00/min                     99.00         █████████████ 100.00│
│ Nhịp tim    ████████░░░░░░░░░░░░  97.86bpm +104.27/min                     72.11         ▁▁▂▃▄▄▅▆▆▇▇██  97.86│
│ Thân nhiệt  ███████████░░░░░░░░░  37.05°C    +0.23/min                     37.00         ▁▁▁▁▁▁▁▁▁▁▁▁▁  38.00│
│ Mỡ          ██████░░░░░░░░░░░░░░  11.96kg    -0.18/min                     11.00         █████████████  12.00│
│ Cơ          ██████░░░░░░░░░░░░░░  28.00kg     0.00/min                     27.00         █████████████  28.00│
│ Độ sạch     ████████████████░░░░  79.57%     -2.00/min                     79.00         ███▇▇▇▇▆▆▆▆▅▅  80.00│
│ Rượu        ░░░░░░░░░░░░░░░░░░░░   0.00%      0.00/min                      0.00         ▁▁▁▁▁▁▁▁▁▁▁▁▁   1.00│
│ Độc         ░░░░░░░░░░░░░░░░░░░░   0.00%      0.00/min                      0.00         ▁▁▁▁▁▁▁▁▁▁▁▁▁   1.00│
└──────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Mẫu của `game body --watch --log`. Mỗi giây thật một dòng, `digesting` chỉ hiện khi còn:

```text
Day 1, 06:05 | Na               | running | average | 165cm, 61.7kg, BMI 22.7, 19.4% body fat | tốc độ 60, sức mạnh 50, sức bền 55 | độ no 80.24% (+1.50/min, digesting 39.66) | nước 79.90% (-0.50/min, digesting 9.91) | năng lượng 79.67% (-1.80/min) | thể lực 90.00% (-60.00/min) | máu 100.00% (0.00/min) | nhịp tim 92.74bpm (+114.51/min) | thân nhiệt 37.04°C (+0.24/min) | mỡ 11.96kg (-0.18/min) | cơ 28.00kg (0.00/min) | độ sạch 79.65% (-2.00/min) | rượu 0.00% (0.00/min) | độc 0.00% (0.00/min)
Day 1, 06:06 | Na               | running | average | 165cm, 61.7kg, BMI 22.7, 19.4% body fat | tốc độ 60, sức mạnh 50, sức bền 55 | độ no 80.26% (+1.50/min, digesting 39.63) | nước 79.89% (-0.50/min, digesting 9.90) | năng lượng 79.64% (-1.80/min) | thể lực 89.00% (-60.00/min) | máu 100.00% (0.00/min) | nhịp tim 94.62bpm (+110.75/min) | thân nhiệt 37.04°C (+0.24/min) | mỡ 11.96kg (-0.18/min) | cơ 28.00kg (0.00/min) | độ sạch 79.62% (-2.00/min) | rượu 0.00% (0.00/min) | độc 0.00% (0.00/min)
Day 1, 06:06 | Na               | running | average | 165cm, 61.7kg, BMI 22.7, 19.4% body fat | tốc độ 60, sức mạnh 50, sức bền 55 | độ no 80.29% (+1.50/min, digesting 39.60) | nước 79.88% (-0.50/min, digesting 9.90) | năng lượng 79.61% (-1.80/min) | thể lực 88.00% (-60.00/min) | máu 100.00% (0.00/min) | nhịp tim 96.44bpm (+107.10/min) | thân nhiệt 37.04°C (+0.24/min) | mỡ 11.96kg (-0.18/min) | cơ 28.00kg (0.00/min) | độ sạch 79.58% (-2.00/min) | rượu 0.00% (0.00/min) | độc 0.00% (0.00/min)
```

Mẫu của `game char items`. Mỗi chữ cái là một cái trong túi:

```text
Na, standing, carrying 2.5kg of at most 50kg
In hand:
  backpack:1 Balo 2.5kg, 1.6kg inside of at most 20kg
      0 1 2 3 4
    0 A A A . .
    1 . A B . .
    2 . A B . .
    3 . . B B .
    4 . . . . .
    5 . . . . .
    A hammer:2 Búa 1.2kg
    B umbrella:3 Ô 0.4kg
```

Mẫu của `game item list`, rút bớt dòng:

```text
CODE                  NAME            KIND   WEIGHT  VOLUME  SHAPE            HOLDS      ACTION  DIGESTS IN  EFFECTS
pho                   Phở bò          food   0.8kg   1l      ##/##            -          eat     20min       +40% độ no, +10% nước
spoiled_rice          Cơm thiu        food   0.4kg   0.5l    ##/##            -          eat     10min       +15% độ no, +40% độc
energy_drink          Nước tăng lực   drink  0.27kg  0.27l   #/#              -          drink   12min       +10% nước, +25% năng lượng, +0.1kg mỡ, +30bpm nhịp tim meanwhile
whey_shake            Sữa whey        drink  0.35kg  0.4l    #/#              -          drink   12min       +10% độ no, +15% nước, +80% cơ gain
backpack              Balo            bag    0.9kg   25l     ##/##/##         5x6, 20kg  -       -
hammer                Búa             tool   1.2kg   0.6l    ###/.#./.#.      -          -       -
```

Mẫu của `game event`:

```text
Day 1, 06:00 | Na               | created
Day 1, 06:00 | Mận              | created
Day 1, 06:00 | Na               | used Phở bò, digesting +40% độ no, +10% nước
Day 1, 06:02 | Na               | started running
Day 1, 06:52 | Na               | out of stamina, slowed to a walk
```

Tên luôn chiếm 16 cột, bằng tên dài nhất được đặt, nên các dấu `|` thẳng hàng. Tính theo số cột trên màn hình, vì một chữ Hán chiếm hai cột. Tên có hơn 8 chữ Hán vượt 16 cột thì in đủ, dòng đó lệch.

- Số có 2 số lẻ thì bỏ phần lẻ còn lại, không làm tròn lên như trên thanh.

**Hỏi server và vẽ**

- CLI chờ trả lời tối đa 60 giây, đủ cho lệnh chờ 24 giờ. Quá thì báo thế giới không trả lời, thoát mã 1.
- Kiểu từng dòng hỏi mỗi giây một lần. Kiểu vẽ đè hỏi theo số tick mỗi giây, tối đa 10 lần.
- Số liệu biểu đồ nằm trong bộ nhớ của CLI, server không giữ.
- Khung cơ thể rộng 75 cột: thanh, số kèm đơn vị, tốc độ, phần chờ ngấm. Biểu đồ thêm 16 cột cho hai số và ít nhất 10 cột vẽ. Luôn chừa cột cuối, vì có terminal tự xuống dòng khi đầy. Vì vậy có biểu đồ từ 102 cột.
- Kiểu vẽ đè đưa con trỏ lên đầu khối rồi viết lại từng dòng bằng mã ANSI, không dùng thư viện. Vẽ thành chữ là hàm thuần: vào là số liệu và độ rộng màn hình, ra là các dòng.

**Kiểm tra**

- Test chạy `node dist/game.js` ở một thư mục khác. Riêng `npm link` kiểm tay một lần trước khi xong: `npm link`, `cd /tmp`, `game time`. Kết quả ghi trong mô tả PR.
- Phần theo dõi nhận màn hình từ ngoài đưa vào: hàm ghi chữ, độ rộng, có phải màn hình thật không, tin báo đổi độ rộng, tin báo Ctrl+C. Vì vậy test đưa vào một màn hình giả, không cần thư viện:
  - Vẽ đè, 77 và 76 cột, thu hẹp giữa chừng, `--compact`, ghi vào file: so chữ và mã ANSI mà màn hình giả nhận được.
  - Ctrl+C và mất kết nối: màn hình giả nhận được mã hiện lại con trỏ ở cuối.
  - Trước khi xong, kiểm tay một lần trên terminal thật: `game body --watch`, thu hẹp cửa sổ, bấm Ctrl+C. Kết quả ghi trong mô tả PR.

### Decisions

- **`use` là dùng món, `switch` là chọn nhân vật.** Why: An muốn ít động từ chung, dữ liệu của món quyết định kết quả. Một từ không mang hai nghĩa, và `switch` giống `git switch`. Rejected: `consume`, vì chỉ đúng với đồ ăn uống. `use` cho cả hai, đoán theo số hay mã món, vì gõ sai thì chạy nhầm lệnh.
- **Chữ trên terminal là tiếng Anh.** Why: An yêu cầu. Từ khớp với tên lệnh và code, dễ tra, dễ tìm trong nhật ký. Rejected: tiếng Việt, chỉ dành cho chữ người chơi thấy trong client.
- **Một lệnh cho một thứ, thêm `--watch` để theo dõi.** Why: ít lệnh phải nhớ, giống `kubectl get -w`. Rejected: `show` và `monitor` riêng, vì cùng một nội dung.
- **Theo dõi vẽ đè tại chỗ, có `--log` để in từng dòng.** Why: nhìn gọn như `htop`, khi dò lỗi vẫn cuộn lại được. Rejected: thư viện giao diện terminal, vì chỉ vẽ lại vài dòng, và An muốn lệnh thường.
- **Không dùng màu.** Why: An muốn CLI đơn giản. Thanh và số đã đủ rõ. Rejected: màu theo mức, vì thêm code và phải xét từng loại terminal.
- **Nhân vật đang chọn lưu ở CLI, không ở thế giới.** Why: giống git, mỗi máy một lựa chọn, sau này nhiều người dùng chung thế giới không giẫm lên nhau. Rejected: ghi id ở mọi lệnh, vì gõ dài. Lưu ở server, vì server không cần biết.
- **CLI là một file JavaScript, cần có Node.** Why: máy An đã có Node để chạy thế giới, file nhỏ, build nhanh, một file cho mọi hệ điều hành. Giá phải trả: CI chỉ kiểm trên Linux, không kiểm macOS và Windows. `esbuild` gộp file, chỉ dùng lúc build. Rejected: file nhị phân kèm sẵn Node, vì nặng cả trăm MB và mỗi hệ điều hành một file. Làm khi cần đưa cho máy không có Node.
