# Game Core

## Goals

Cơ chế sinh học và đồ ăn chạy được, chưa cần hình, để An thử xem luật có đúng không. Cần hai terminal:

- Terminal 1: `npm run dev` đọc cấu hình, mở thế giới và cho thế giới tự chạy.
- Terminal 2: gõ lệnh `game` vào thế giới đang chạy, như `game char eat pho`. Xem giờ trong game, theo dõi cơ thể, cho nhân vật ăn, uống, chạy, đi bộ, đứng, ngủ.

CLI là một file chạy được, tên `game`. Lệnh thường: gõ một lệnh, in chữ, xong. Không phải TUI, không chiếm màn hình. Nó là công cụ thử cho người làm game. Người chơi sau này vào game bằng client.

### In scope

**Thời gian**

- Thời gian trôi theo tick. Không hành động nào của nhân vật làm thời gian trôi, kể cả ngủ.
- Game có đồng hồ riêng, hiện số ngày, giờ phút, ban ngày hay ban đêm, như `Ngày 3, 14:05, ban ngày`. Đồng hồ để hiện ngày đêm, không quyết định tốc độ của chỉ số.
- Mặc định một ngày trong game dài 48 phút thật. Thế giới mới bắt đầu ở `Ngày 1, 06:00`. Ban ngày từ 06:00, ban đêm từ 18:00.
- Trong spec này, giây, phút, giờ là thời gian thật ở tốc độ bình thường. Giờ của game thì ghi rõ "trong game".
- Mỗi tick làm theo thứ tự: đồng hồ game, chỉ số, hết hơi. Lệnh của nhân vật chạy giữa hai tick.
- Chờ một lần dài hay chia thành nhiều lần ngắn thì kết quả y hệt, kể cả sự kiện.

**Lệnh để thử**

- Chỉ dành cho người làm game. Người chơi không có. Server cho người chơi sau này không nhận các lệnh này.
  - Tốc độ: cho thế giới chạy nhanh gấp 1 đến 3600 lần, số nguyên. Có tác dụng ngay, tắt thế giới thì quên, lần sau lấy lại theo cấu hình.
  - Dừng và chạy tiếp. Đang dừng thì thời gian đứng yên, lệnh khác vẫn dùng được, kể cả lệnh chờ. Dừng lúc đang dừng, hay chạy tiếp lúc đang chạy, thì báo lỗi. Mở thế giới thì luôn đang chạy.
  - Chờ: thế giới nhảy ngay qua một đoạn, không phải đợi thật. Nhận số nguyên giây, phút hoặc giờ, mỗi lần từ 1 giây đến 24 giờ.
  - Đặt chỉ số: đặt thẳng một chỉ số thành số nguyên từ 0 đến 100. Phần đang chờ ngấm giữ nguyên.
  - Làm lại: nhân vật về như lúc đầu, bỏ hết phần chờ ngấm. Đồng hồ game giữ nguyên.

**Cấu hình**

- Có hai file cấu hình, tách khỏi code: cài đặt thế giới và danh sách món. Đọc lúc chạy `npm run dev`, sửa thì chạy lại mới có tác dụng.
- Cài đặt thế giới gồm:
  - Tên nhân vật chính, 2 đến 16 ký tự. Chỉ để hiện.
  - Số tick mỗi giây: 1, 2, 4, 5, 10 hoặc 20. Mặc định 1. Tăng lên thì chỉ số nhích đều hơn, không nhanh hơn.
  - Tốc độ lúc mở thế giới: số nguyên từ 1 đến 3600, mặc định 1. Đặt 60 thì một phút trôi trong một giây.
  - Một ngày trong game dài bao nhiêu phút, số nguyên từ 1 đến 1440.
  - Giờ bắt đầu của thế giới mới.
  - Giờ bắt đầu ban ngày, giờ bắt đầu ban đêm. Ban ngày phải trước ban đêm.
- File cấu hình sai thì `npm run dev` báo lỗi kèm chỗ sai, không mở thế giới, không đụng file lưu.

**Nhân vật**

- Bản này có đúng một nhân vật, là nhân vật chính. Có sẵn khi mở thế giới mới.
- Lúc đầu: đứng yên, no, khát, sức đều 80, hơi 100.
- Nhân vật luôn ở một trong bốn hoạt động: đứng, đi bộ, chạy, ngủ. Đổi bằng lệnh và giữ tới khi đổi lại. Không có lệnh cho từng bước chân.

```mermaid
stateDiagram-v2
  state "Thức" as awake {
    state "Đứng" as stand
    state "Đi bộ" as walk
    state "Chạy" as run
    stand --> walk: đi bộ
    stand --> run: chạy
    walk --> stand: đứng
    walk --> run: chạy
    run --> stand: đứng
    run --> walk: đi bộ, hoặc hết hơi
  }
  state "Ngủ" as sleep
  [*] --> stand
  awake --> sleep: ngủ
  sleep --> stand: dậy
```

- Đang ngủ thì chỉ dậy được, trừ các lệnh để thử thì lúc nào cũng dùng được. Ăn, uống, đứng, đi bộ, chạy, ngủ lúc đó đều báo lỗi. Đang thức mà dậy thì báo lỗi.
- Đang đứng mà đứng, đang đi bộ mà đi bộ, đang chạy mà chạy thì vẫn được, không đổi gì, không có sự kiện.
- Lệnh sai hoặc không làm được: báo lý do bằng tiếng Việt, không gì thay đổi.

**Sức khỏe**

- Bộ máy sức khỏe là phần riêng trong Game Core, giữ mọi chỉ số. Nó chỉ nhận hai loại tin: nhân vật đang làm gì, và vừa ăn hay uống bao nhiêu điểm.
- Chỉ bộ máy sức khỏe được đổi chỉ số, luôn bằng cách cộng trừ từ mức đang có. Chỉ có ba ngoại lệ được đặt thẳng: lúc tạo nhân vật, lệnh đặt chỉ số và lệnh làm lại.
- Bốn chỉ số no, khát, sức, hơi, từ 0 đến 100, cao là tốt. Mỗi chỉ số có một thanh. Hơi là sức chạy trước mắt, lên xuống nhanh.
- Mọi chỉ số đổi cùng lúc, ở mỗi tick. Mỗi chỉ số tính độc lập: no về 0 không làm khát hay sức giảm nhanh hơn.
- Tốc độ, tính ra điểm mỗi phút:

| Chỉ số | Đứng | Đi bộ | Chạy | Ngủ |
| --- | --- | --- | --- | --- |
| No | -0,25 | -0,25 | -0,5 | -0,25 |
| Khát | -0,5 | -0,5 | -1 | -0,5 |
| Sức | -0,25 | -0,25 | -0,5 | +0,5 |
| Hơi | +30 | -3 | -60 | +30 |

- Ngủ là hồi dần: sức nhích lên ở từng tick, dậy lúc nào thì giữ mức lúc đó. Không có chuyện ngủ dậy là đầy.
- Hơi về 0 khi đang chạy thì tự chuyển sang đi bộ. Hơi 0 thì không chạy được, báo lỗi.
- Ăn uống là ngấm dần, như tiêu hóa. Đồ ăn, đồ uống vào phần chờ ngấm, rồi mỗi tick ngấm một ít:
  - Đồ ăn: 2 điểm no mỗi phút.
  - Đồ uống: 6 điểm khát mỗi phút.
  - Ăn thêm hay uống thêm thì phần chờ ngấm cộng dồn, tốc độ ngấm không đổi. Đồ ăn và đồ uống ngấm riêng.
  - Đang ngấm thì chỉ số vẫn giảm như thường, thanh đổi theo số chênh lệch. Đang ngủ vẫn ngấm.
- Trong một tick, phần ngấm vào và phần giảm đi gộp thành một số, cộng vào chỉ số, rồi mới chặn ở 0 và 100 một lần. Đã 100 mà vẫn còn đồ đang ngấm thì phần dư mất đi. Sau này phần dư thành mỡ, làm ở feature cơ thể.
- No, khát hoặc sức bằng 0 thì hiện chữ "mệt". Chỉ để báo, không chặn việc gì. Nhân vật không chết.

**Xem và theo dõi**

- Lệnh xem hiện đồng hồ game, tên, hoạt động và bốn thanh.
- Thanh vẽ bằng chữ, 20 ô, mỗi ô 5 điểm, ô lẻ làm tròn lên. Kèm số điểm làm tròn lên, và chiều đang tăng, giảm hay đứng yên. Đứng yên là khi tick tới không làm chỉ số đổi, vì đã chạm 0 hoặc 100.
- Còn đồ đang ngấm thì hiện thêm số điểm còn chờ, làm tròn lên. Ví dụ: `Khát [##############......] 70 giảm`, `No [###############.....] 75 tăng, còn ngấm 30`.
- Theo dõi: CLI in thêm một dòng mỗi giây thật, tới khi bấm Ctrl+C. Không vẽ lại màn hình. Có ba lệnh:
  - Theo dõi giờ: đồng hồ game, ban ngày hay ban đêm.
  - Theo dõi cơ thể: đồng hồ game, hoạt động, và cho từng chỉ số là số điểm tới 2 số lẻ, tốc độ đang đổi tính ra điểm mỗi phút, số điểm còn chờ ngấm.
  - Theo dõi sự kiện: riêng lệnh này chỉ in khi có sự kiện mới, mỗi sự kiện một dòng, kèm đồng hồ game. Bắt đầu từ lúc gõ lệnh, không in sự kiện cũ.
- Terminal 1 cũng in mọi sự kiện, từ lúc mở thế giới.
- Mọi sự kiện được ghi nối vào một file nhật ký, để tắt CLI rồi vẫn xem lại, tìm kiếm được. Mở lại thế giới thì ghi tiếp, không xóa dòng cũ.

**Sự kiện**

| Sự kiện | Khi nào |
| --- | --- |
| Ăn, uống | Ăn hoặc uống được một món, bắt đầu ngấm |
| Ngấm hết | Phần chờ ngấm của đồ ăn hoặc đồ uống về 0 |
| Đổi hoạt động | Dùng lệnh đứng, đi bộ, chạy, ngủ, dậy và hoạt động có đổi |
| Hết hơi | Đang chạy mà hơi về 0, tự chuyển sang đi bộ |
| Chạm 0 | No, khát hoặc sức vừa giảm tới 0 |
| Đặt chỉ số, làm lại | Dùng lệnh để thử |

**Đồ ăn, đồ uống**

- Danh sách món nằm trong file cấu hình món. Mỗi món có mã, tên, loại ăn hay uống, và số điểm hồi, số nguyên từ 1 đến 100. Mã không trùng nhau.
- CLI có lệnh liệt kê mọi món.
- Bản này không có túi đồ, không có cách kiếm đồ: món nào trong danh sách cũng ăn, uống được, không hết. Túi và chỗ kiếm đồ làm ở feature thành phố.
- Số trên thanh cộng số còn chờ ngấm mà từ 100 trở lên thì không ăn, uống thêm loại đó được, báo lỗi. Cộng hai số đang hiện, đã làm tròn lên, để người chơi tự tính được.
- Món có sẵn lúc đầu:

| Món | Mã | Loại | Hồi khi ngấm hết |
| --- | --- | --- | --- |
| Bánh mì | `banh-mi` | Ăn | 30 no |
| Phở | `pho` | Ăn | 40 no |
| Xôi | `xoi` | Ăn | 25 no |
| Nước lọc | `nuoc-loc` | Uống | 30 khát |
| Trà đá | `tra-da` | Uống | 25 khát |
| Sữa đậu nành | `sua-dau-nanh` | Uống | 35 khát |

**Lưu**

- Tắt `npm run dev` thì thế giới dừng, chạy lại thì tiếp từ chỗ cũ.
- File lưu bị hỏng thì báo lỗi kèm đường dẫn, không ghi đè.
- Chưa có thế giới đang chạy mà gõ CLI thì báo lỗi, nhắc chạy `npm run dev`. Chạy `npm run dev` lần hai cùng cổng thì báo lỗi, không đụng file lưu.
- Cùng trạng thái, cùng chuỗi lệnh thì cùng kết quả. Không có gì ngẫu nhiên.
- Game Core chỉ đổi trạng thái ra dữ liệu và ngược lại. Đọc ghi file là việc của server.

### Out of scope

- Thành phố: chợ, nhà và các nơi khác, túi đồ, thoát game thì xỉu, bệnh viện, lục soát. Luật đã chốt nằm ở [foundation.md#in-scope](foundation.md#in-scope).
- Nhiều nhân vật, chơi qua mạng, chat, DB. Bản này server chỉ nhận lệnh từ chính máy đang chạy.
- Đồng hồ sinh học, vóc dáng, tập gym: feature cơ thể.
- Hình ảnh, tọa độ, từng bước chân: feature client.

### Acceptance criteria

Số tick mỗi giây là 1 và tốc độ là 1, trừ khi ghi khác. "Chờ" trong các tiêu chí là lệnh chờ, trừ khi ghi "giây thật".

**Thời gian**

- [ ] Khi vừa mở thế giới mới, thì đồng hồ là `Ngày 1, 06:00, ban ngày`. Chờ 1 giây thì vẫn vậy. Chờ thêm 1 giây thì là `Ngày 1, 06:01`.
- [ ] Khi vừa mở thế giới mới mà chờ 24 phút, thì là `Ngày 1, 18:00, ban đêm`. Chờ thêm 12 phút thì là `Ngày 2, 00:00`. Chờ thêm 12 phút thì là `Ngày 2, 06:00, ban ngày`.
- [ ] Khi gõ lệnh chờ 0 giây, 25 giờ, -5 giây hoặc 1,5 phút, thì báo lỗi.
- [ ] Khi đang chạy và đang ngấm đồ ăn mà chờ 60 phút một lần, hoặc chờ 3600 lần, mỗi lần 1 giây, thì trạng thái và sự kiện y hệt nhau.
- [ ] Khi tốc độ trong cấu hình là 60 và vừa mở thế giới mới, thì sau 2 giây thật đồng hồ là `Ngày 1, 07:00`, khát 79.
- [ ] Khi đặt 20 tick mỗi giây, thì sau 20 phút các chỉ số và đồng hồ y như khi đặt 1 tick mỗi giây.

**Lệnh để thử**

- [ ] Khi đang chạy tốc độ 1 mà đặt 60, thì từ đó mỗi giây thật trôi 60 giây. Đặt 0 hoặc 3601 thì báo lỗi, tốc độ cũ giữ nguyên. Mở lại thế giới thì tốc độ về theo cấu hình.
- [ ] Khi dừng, thì đồng hồ và chỉ số đứng yên. Chờ 20 phút lúc đó thì vẫn trôi đúng 20 phút. Chạy tiếp thì trôi như cũ.
- [ ] Khi đặt khát thành 5, thì khát là 5, chỉ số khác không đổi. Đặt 101, -1 hoặc 2,5 thì báo lỗi.
- [ ] Khi đang ngủ và còn ngấm đồ ăn mà làm lại, thì đang đứng yên, no, khát, sức đều 80, hơi 100, không còn gì chờ ngấm, đồng hồ game không đổi.
- [ ] Khi theo dõi sự kiện rồi ăn phở và chạy tới hết hơi, thì in lần lượt ăn phở, đổi sang chạy, hết hơi, mỗi dòng có đồng hồ game. Sự kiện có trước lúc gõ lệnh thì không in. Terminal 1 in đủ mọi sự kiện.
- [ ] Khi không có CLI nào đang theo dõi mà có sự kiện, thì file nhật ký vẫn có đủ, đúng thứ tự, mỗi sự kiện một dòng. Mở lại thế giới thì dòng cũ còn nguyên, sự kiện mới nối tiếp.
- [ ] Khi đặt khát thành 1 rồi chờ 2 phút, thì có đúng một sự kiện chạm 0. Chờ thêm thì không có nữa.

**Cấu hình và hai terminal**

- [ ] Khi clone mới, cài đặt và build, thì file `dist/game.js` chạy được, và sau khi cài lệnh thì gõ `game time show` ở thư mục nào cũng được.
- [ ] Khi `npm run dev` đang chạy và gõ một lệnh CLI ở terminal khác, thì lệnh tác động vào thế giới đó, in kết quả rồi thoát.
- [ ] Khi đổi một ngày thành 24 phút và ban đêm từ 19:00, rồi mở thế giới mới, thì chờ 13 phút là `Ngày 1, 19:00, ban đêm`.
- [ ] Khi cài đặt sai, như một ngày 0 phút, giờ `25:00`, 3 tick mỗi giây hoặc tốc độ 0, thì `npm run dev` báo lỗi nêu đúng mục đó, không mở thế giới, file lưu không đổi.
- [ ] Khi chưa có thế giới chạy mà gõ CLI, thì báo lỗi nhắc chạy `npm run dev`. Khi chạy `npm run dev` lần hai cùng cổng, thì báo lỗi và thế giới đầu vẫn chạy bình thường.
- [ ] Khi theo dõi giờ hoặc cơ thể, thì mỗi giây có thêm một dòng mới, dòng cũ còn nguyên.

**Nhân vật**

- [ ] Khi mở thế giới mới, thì nhân vật chính đang đứng yên, no, khát, sức đều 80, hơi 100.
- [ ] Khi thử từng lệnh ở từng hoạt động, thì đúng như luật ở phần Nhân vật. Lệnh bị lỗi không làm gì thay đổi.
- [ ] Khi đang đứng mà gõ lệnh đứng, thì không báo lỗi, không đổi gì và không có sự kiện. Đi bộ và chạy cũng vậy.
- [ ] Khi đang chạy mà ngủ rồi dậy, thì đang đứng yên.

**Sức khỏe**

- [ ] Khi chạy test cho bộ máy sức khỏe mà không tạo thế giới, thì vẫn chạy được. Khi nó import phần khác của Game Core, thì CI báo lỗi.
- [ ] Khi chờ 20 phút từ lúc mới tạo, thì no 75, khát 70, sức 75.
- [ ] Khi sức 50 mà ngủ, thì sau 2 phút là 51, sau 4 phút là 52. Dậy lúc đó thì sức là 52.
- [ ] Khi sức 50 mà ngủ rồi chờ 60 phút, thì sức 80, no giảm 15, khát giảm 30.
- [ ] Khi ngủ rồi dậy ngay, thì không chỉ số nào đổi.
- [ ] Khi sức 100 mà ngủ rồi chờ 60 phút, thì sức vẫn 100.
- [ ] Khi vừa tạo mà chạy 60 giây, thì hơi 40, khát 79. Đứng lại 60 giây thì hơi 70.
- [ ] Khi vừa tạo mà chạy 99 giây, thì hơi 1, vẫn đang chạy. Thêm 1 giây thì hơi 0, đang đi bộ, có sự kiện hết hơi. Chạy lúc đó thì báo lỗi.
- [ ] Khi vừa tạo mà đi bộ 20 giây, thì hơi 99.
- [ ] Khi chờ 24 giờ từ lúc mới tạo, thì no, khát, sức dừng ở 0, hơi 100, hiện "mệt" và vẫn ăn, uống, ngủ, chạy được.
- [ ] Khi xem lúc khát 70 và đang đứng, thì hiện `Khát [##############......] 70 giảm`. Khi khát là 0, thì hiện "đứng yên". Khi hơi 100 mà đứng, thì thanh hơi hiện "đứng yên".
- [ ] Khi theo dõi cơ thể lúc khát 69,50 và đang đứng, thì dòng in ra có `khát 69,50 (-0,50/phút)`.

**Đồ ăn, đồ uống**

- [ ] Khi liệt kê món, thì thấy đủ mã, tên, loại, số điểm của mọi món trong file.
- [ ] Khi thêm món "Chuối", loại ăn, 15 điểm vào file cấu hình rồi chạy lại `npm run dev`, thì liệt kê thấy Chuối và ăn được 15 điểm.
- [ ] Khi file cấu hình có hai món trùng mã, hoặc điểm là 0, thì `npm run dev` báo lỗi chỉ ra món đó và không mở thế giới.
- [ ] Khi no 75 mà ăn bánh mì, thì no vẫn 75 và hiện còn ngấm 30. Sau 5 phút, no là 84. Sau 15 phút, no là 100 và không còn gì chờ ngấm.
- [ ] Khi khát 20 mà uống trà đá, thì khát vẫn 20. Sau 1 phút là 26. Sau 4 phút 10 giây là 43, vì vừa ngấm vừa khát tiếp.
- [ ] Khi no 75 mà ăn bánh mì rồi ăn phở ngay, thì báo lỗi, vì 75 cộng 30 đã quá 100. Khi uống nước lọc lúc đó mà khát 70, thì được.
- [ ] Khi đang ngấm đồ ăn mà ngủ, thì vẫn ngấm.
- [ ] Khi ăn món loại uống, uống món loại ăn, hoặc gõ mã món không có, thì báo lỗi.

**Lưu**

- [ ] Khi tắt `npm run dev` lúc đang chạy và đang ngấm đồ ăn rồi mở lại, thì mọi thứ y như lần lưu cuối, kể cả phần chưa đủ 1 điểm.
- [ ] Khi file lưu bị hỏng, thì `npm run dev` báo lỗi kèm đường dẫn và không ghi đè file đó.

## Solution

### Approach

**Thư mục**

```text
data/settings.toml   Cài đặt thế giới, sửa bằng tay.
data/items.toml      Danh sách món, sửa bằng tay.
core/src/health/     Bộ máy sức khỏe. Không import gì ngoài thư mục này.
core/src/            Thế giới, đồng hồ, lệnh, kiểm cấu hình, đổi dữ liệu.
server/src/          Tiến trình của `npm run dev`: cấu hình, nhịp tick, HTTP, file lưu.
cli/src/             Gửi một lệnh tới server, in chữ tiếng Việt.
dist/game.js         File chạy của CLI, do `npm run build` tạo. Không đưa vào git.
```

**Hai tiến trình**

```mermaid
sequenceDiagram
  participant T2 as Terminal 2, CLI
  participant T1 as Terminal 1, server
  participant core
  T1->>core: đọc cấu hình, mở hoặc tạo thế giới
  loop mỗi nhịp
    T1->>core: advance
  end
  T2->>T1: một lệnh, HTTP
  T1->>core: apply
  core-->>T1: thế giới mới, sự kiện, hoặc mã lỗi
  T1-->>T2: kết quả JSON
  T2->>T2: in chữ rồi thoát
```

- Server chỉ nghe ở `127.0.0.1`, cổng 4600, đổi bằng biến môi trường `PORT`. Máy khác không vào được.
- Một địa chỉ `POST /command`, chỉ nhận `application/json`, và header `Host` phải là `127.0.0.1` hoặc `localhost` kèm đúng cổng, để trang web lạ mở trên cùng máy không gửi lệnh được. Sai thì từ chối, có test. Mọi yêu cầu được kiểm trước khi dùng.
- Mở cổng xong mới đọc ghi file lưu. Cổng bận thì báo cổng đang có chương trình khác dùng, có thể là một thế giới đang chạy, rồi thoát mã 1. Đổi `PORT` để chạy hai thế giới thì phải đổi cả `SAVE` và `EVENTS`, vì không có khóa trên file.
- Mỗi giây thật có `tickRate` nhịp, mỗi nhịp gọi `advance` với `speed` tick. Nhịp trễ thì không bù. Tốc độ và việc dừng là của server, `core` không biết.
- Server in mỗi sự kiện một dòng ở terminal 1, cùng mẫu với `game event monitor`. Hàm đổi sự kiện ra chữ nằm ở `cli/src`, server dùng chung.
- Server giữ 1000 sự kiện gần nhất trong bộ nhớ, đánh số tăng dần, cho CLI hỏi. `event monitor` mỗi giây hỏi các sự kiện sau số cuối đã thấy. Lần hỏi đầu chỉ lấy số mới nhất làm mốc, không in gì. `time monitor` và `body monitor` cũng hỏi mỗi giây một lần.
- Server xử lý lần lượt từng lệnh và từng nhịp. Lúc đang chạy lệnh chờ thì lệnh khác phải đợi. Chờ 24 giờ tối đa 1728000 tick cho một nhân vật, chấp nhận được.

**Dữ liệu**

```mermaid
classDiagram
  class World {
    time: số phần 1/20 giây đã trôi
    activity: stand, walk, run, sleep
    body: Body
  }
  class Body {
    food, water, energy, breath: số phần, 0 đến 1440000
    digestingFood, digestingWater: số phần chờ ngấm
  }
  World --> Body
```

- Một điểm là 14400 phần. Chỉ cộng trừ số phần nguyên.
- Thời gian đếm bằng phần 1/20 giây. Một tick dài 20 chia `tickRate` phần đó. Đổi `tickRate` thì file lưu cũ vẫn đúng.
- Đồng hồ game tính từ `time` và cài đặt: phút trong game = giờ bắt đầu + `time` x 24 chia (20 x `dayMinutes`), bỏ phần lẻ. Không lưu riêng. Đổi bất kỳ mục nào trong `[clock]` với file lưu cũ thì ngày, giờ, ngày đêm tính lại hết theo cài đặt mới.
- Tên nhân vật chỉ nằm ở cài đặt, không nằm trong thế giới.

**Hàm của `core`**

| Hàm | Việc |
| --- | --- |
| `createWorld()` | Thế giới mới |
| `parseSettings(data)`, `parseItems(data)` | Kiểm dữ liệu cấu hình đã đọc từ TOML. Trả dữ liệu, hoặc lỗi kèm chỗ sai |
| `clock(world, settings)` | Ngày, giờ phút, ban ngày hay ban đêm |
| `apply(world, items, command)` | Chạy một lệnh. Trả thế giới mới và sự kiện, hoặc mã lỗi |
| `advance(world, settings, ticks)` | Chạy tick. Trả thế giới mới và sự kiện |
| `encode(world)`, `decode(text)` | Đổi ra chữ JSON và ngược lại. Có trường `version`. `decode` kiểm từng trường, sai thì trả lỗi |

- `core` không đọc file, không biết TOML. Server đọc file, đổi TOML ra dữ liệu bằng `smol-toml`, rồi đưa `core` kiểm.
- Không hàm nào sửa thế giới cũ hay ném lỗi khi lệnh sai. Lỗi là một nhánh của kết quả.
- Lệnh, sự kiện, lỗi và kết quả đều là union theo `kind`. Loại không kèm dữ liệu, như hoạt động, là union các chuỗi. Mã món là chuỗi, vì danh sách món nằm ngoài code.
- `core` không có `class`.

Mẫu viết, áp dụng cho mọi union:

```ts
type Command =
	| { kind: "eat"; item: string }
	| { kind: "drink"; item: string }
	| { kind: "move"; to: "stand" | "walk" | "run" }
	| { kind: "sleep" }
	| { kind: "wake" }
	| { kind: "set"; stat: Stat; points: number }
	| { kind: "reset" };

function applyAwake(world: World, items: Items, command: Command): Result {
	switch (command.kind) {
		case "eat":
		case "drink":
			return consume(world, items, command);
		case "move":
			return move(world, command.to);
		case "sleep":
			return ok({ ...world, activity: "sleep" });
		case "wake":
			return fail("already-awake");
		case "set":
		case "reset":
			return applyDev(world, command);
		default:
			return unreachable(command); // param type is never: a missed kind fails type check
	}
}
```

**Bộ máy sức khỏe**

| Hàm | Việc |
| --- | --- |
| `newBody()` | No, khát, sức 80, hơi 100, không có gì chờ ngấm |
| `setStat(body, stat, points)` | Đặt thẳng một chỉ số, cho lệnh để thử |
| `eat(body, points)`, `drink(body, points)` | Thêm vào phần chờ ngấm, hoặc báo đã đủ |
| `step(body, activity, units)` | Chạy một tick dài `units` phần 1/20 giây: ngấm, cộng trừ, rồi chặn ở 0 và 100 |
| `gauges(body, activity, units)` | Cho từng chỉ số: số trên thanh, chiều, số chính xác, tốc độ, số còn chờ ngấm |

Tốc độ nằm trong một bảng, tính bằng số phần mỗi 1/20 giây. Feature cơ thể sau này nhân thêm hệ số từng người vào bảng này:

| Chỉ số | Đứng | Đi bộ | Chạy | Ngủ | Ngấm |
| --- | --- | --- | --- | --- | --- |
| No | -3 | -3 | -6 | -3 | +24 |
| Khát | -6 | -6 | -12 | -6 | +72 |
| Sức | -3 | -3 | -6 | +6 | Không có |
| Hơi | +360 | -36 | -720 | +360 | Không có |

- `advance` lặp từng tick. Không nhân gộp nhiều tick, vì hoạt động đổi giữa chừng khi hết hơi, và chặn sát 0 hay 100 sẽ ra kết quả khác.

**CLI**

- `npm run build` gộp CLI thành một file `dist/game.js`, chạy được luôn bằng Node. `npm link` một lần thì có lệnh `game` ở mọi thư mục.
- Cú pháp: `game <thứ> <việc> [...]`. Thành công thì mã thoát 0, lỗi thì 1. `game` hay `game help` in trợ giúp, `game <thứ>` in các việc của thứ đó.

| Lệnh | Việc |
| --- | --- |
| `game time show` | Giờ trong game, ban ngày hay ban đêm |
| `game time monitor` | Theo dõi giờ, mỗi giây một dòng |
| `game char show` | Xem: giờ, tên, hoạt động, bốn thanh |
| `game char eat <món>`, `game char drink <món>` | Ăn, uống |
| `game char run`, `walk`, `stand` | Chạy, đi bộ, đứng yên |
| `game char sleep`, `wake` | Ngủ, dậy |
| `game char reset` | Để thử: làm lại nhân vật |
| `game body monitor` | Theo dõi cơ thể, mỗi giây một dòng |
| `game body set <chỉ số> <số>` | Để thử: đặt `food`, `water`, `energy` hoặc `breath` |
| `game item list` | Mọi món: mã, tên, loại, số điểm |
| `game event monitor` | Theo dõi sự kiện |
| `game world speed <số>` | Để thử: chạy nhanh gấp `<số>` lần |
| `game world pause`, `resume` | Để thử: dừng, chạy tiếp |
| `game world wait <số>s`, `<số>m`, `<số>h` | Để thử: chờ giây, phút, giờ |

Mẫu của `game body monitor` lúc vừa ăn phở và đang chạy. `ngấm` chỉ hiện khi còn:

```text
Ngày 1, 06:00 | chạy | no 80,02 (+1,50/phút, ngấm 39,96) | khát 79,98 (-1,00/phút) | sức 79,99 (-0,50/phút) | hơi 99,00 (-60,00/phút)
Ngày 1, 06:01 | chạy | no 80,05 (+1,50/phút, ngấm 39,93) | khát 79,96 (-1,00/phút) | sức 79,98 (-0,50/phút) | hơi 98,00 (-60,00/phút)
```

Mẫu một dòng của file nhật ký:

```json
{"at":"2026-12-30T00:30:00Z","day":1,"time":"06:52","kind":"out-of-breath"}
```

Mẫu của `game event monitor`:

```text
Ngày 1, 06:00 | ăn Phở, bắt đầu ngấm 40 điểm no
Ngày 1, 06:02 | chuyển sang chạy
Ngày 1, 06:52 | hết hơi, chuyển sang đi bộ
```

- Số có 2 số lẻ thì bỏ phần lẻ còn lại, không làm tròn lên như trên thanh.

**Cấu hình, file lưu, nhật ký**

`data/settings.toml` lúc đầu:

```toml
mainCharacter = "Na"
tickRate = 1 # số tick mỗi giây: 1, 2, 4, 5, 10, 20. Tăng lên thì mượt hơn, không nhanh hơn
speed = 1 # 60 là nhanh gấp 60 lần, để thử. Tối đa 3600

[clock]
dayMinutes = 48 # một ngày trong game dài bao nhiêu phút thật
startTime = "06:00"
dayStart = "06:00"
nightStart = "18:00"
```

`data/items.toml`, mỗi món một khối, `kind` là `food` hoặc `drink`:

```toml
[[items]]
code = "pho"
name = "Phở"
kind = "food"
points = 40
```

- File lưu là `city.save.json` ở thư mục gốc, đổi bằng biến môi trường `SAVE`. Không đưa vào git. Xóa file là có thế giới mới.
- Lưu sau mỗi lệnh làm đổi thế giới, mỗi giây thật, và khi bấm Ctrl+C. Ghi ra file tạm rồi đổi tên, nên tắt giữa chừng không hỏng file.
- File nhật ký là `data/events.log`, đổi bằng biến môi trường `EVENTS`. Không đưa vào git. Mỗi dòng một JSON: giờ thật, ngày và giờ trong game, loại sự kiện, dữ liệu kèm theo. Không tự xóa bớt, vì sự kiện thưa; muốn dọn thì xóa file.
- Không ghi được file nhật ký thì in cảnh báo ở terminal 1, thế giới vẫn chạy.
- File lưu hỏng, hoặc `version` khác bản đang chạy, thì đều là file không đọc được: báo lỗi kèm đường dẫn, thoát với mã 1, không ghi gì.

**Kiểm tra**

- Mỗi tiêu chí ở trên có ít nhất một test, tên test chép ý của tiêu chí. Luật chơi test ở `core`. Hai tiến trình, chữ in ra và file lưu test bằng server và CLI thật trong cùng máy, cổng tự chọn, nhịp truyền vào từ test chứ không chờ đồng hồ thật.
- Có test so chờ một lần 600 tick với 600 lần một tick, khi chỉ số sát 0, và khi sát 100 mà còn đồ đang ngấm. Kết quả phải y hệt.
- Ranh giới kiểm bằng một test quét mã nguồn, chạy trong CI:
  - File trong `core/src` chỉ được import đường dẫn tương đối nằm trong `core/src`. Import gói ngoài, `node:`, `../../cli` hay `../../server` là lỗi.
  - File trong `core/src/health` chỉ được import trong thư mục đó.
  - Không file nào trong `core/src` dùng `Date`, `Math.random` hay `import()` động, và không khai báo `class`.
  - Chính test này có các mẫu sai cố ý, mỗi loại một mẫu, và phải bắt được hết.
- Ngoài ra `core/package.json` không có dependency, và type check của `core` không có kiểu của Node hay trình duyệt.

### Decisions

- **Chỉ số lưu bằng số nguyên, 14400 phần mỗi điểm.** Why: cộng số nguyên không có sai số, nên chờ một lần hay chia nhỏ đều ra y hệt. 14400 đủ để mọi tốc độ trong bảng là số nguyên ở cả 20 tick mỗi giây. Rejected: số thực, vì sai số cộng dồn làm hai cách chờ lệch nhau.
- **Mặc định 1 tick mỗi giây, chỉnh được tới 20.** Why: chỉ số cơ thể đổi chậm, 1 là đủ và nhẹ. Rejected: 20 tick như Minecraft, vì game đó phải tính vật lý và quái vật, còn ở đây từng bước chân là việc của app.
- **Số tick và tốc độ là hai cài đặt riêng.** Why: tăng số tick để mượt không được làm nhân vật đói nhanh hơn. Rejected: một cài đặt cho cả hai.
- **Chỉ một nhân vật, chưa có túi.** Why: An cần kiểm cơ chế sinh học trước. Giá phải trả: feature thành phố sẽ đổi dạng file lưu, file cũ không mở được, chấp nhận vì mới là bản thử. Rejected: làm sẵn danh sách nhân vật, vì chưa ai dùng.
- **Trả thế giới mới, không sửa cái cũ.** Why: lệnh lỗi chắc chắn không làm đổi gì, và test dễ so sánh. Rejected: sửa tại chỗ, nhanh hơn nhưng lỗi giữa chừng để lại trạng thái dở. Xem lại khi có số đo thật với nhiều người.
- **Lưu cả thế giới, không lưu chuỗi lệnh.** Why: mở nhanh, đổi con số trong luật không làm hỏng file cũ. Đổi dạng dữ liệu thì tăng `version`. Từ lúc có người chơi thật thì mỗi lần tăng phải kèm bước chuyển dữ liệu. Rejected: phát lại chuỗi lệnh, vì đổi một con số là mọi file cũ ra kết quả khác.
- **Thế giới chạy riêng, CLI là lệnh gửi vào.** Why: thế giới sống liên tục như game online thật, và phần này là gốc của server sau này. Rejected: CLI tự giữ thế giới, vì tắt CLI là thế giới dừng. TUI, vì An muốn lệnh thường.
- **CLI là một file JavaScript, cần có Node.** Why: máy An đã có Node để chạy thế giới, file nhỏ, build nhanh, chạy trên mọi hệ điều hành. `esbuild` gộp file, chỉ dùng lúc build. Rejected: file nhị phân kèm sẵn Node, vì nặng cả trăm MB và mỗi hệ điều hành một file. Làm khi cần đưa cho máy không có Node.
- **Server và CLI nói qua HTTP trên cùng máy.** Why: mỗi lệnh một yêu cầu là vừa, Node có sẵn, không thêm thư viện. Rejected: WebSocket ngay lúc này, vì chỉ cần khi client phải nhận tin liên tục. Thêm vào ở feature server.
- **Cấu hình viết bằng TOML, một kiểu cho cả hai file.** Why: ghi chú được ngay trong file, dễ sửa tay, ít bẫy. Giá phải trả: thêm một thư viện nhỏ ở server. Rejected: JSON, vì không ghi chú được và dễ sai dấu phẩy. YAML, vì sai thụt dòng là sai nghĩa, và giờ như `06:00` có thể bị hiểu thành số. DB, vì chưa cần.
