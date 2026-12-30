# Game Core

## Goals

Cơ chế sinh học và đồ ăn chạy được, chưa cần hình, để An thử xem luật có đúng không. Cần hai terminal:

- Terminal 1: `npm run dev` đọc cấu hình, mở thế giới và cho thế giới tự chạy.
- Terminal 2: gõ lệnh `game` vào thế giới đang chạy, như `game char consume pho`. Tạo nhân vật, xem giờ trong game, theo dõi cơ thể, cho nhân vật ăn, uống, chạy, đi bộ, đứng, ngủ.

CLI là một file chạy được, tên `game`. Lệnh thường: gõ một lệnh, in chữ, xong. Riêng lệnh theo dõi thì chạy tới khi bấm Ctrl+C. Không phải TUI: không có phím bấm, không chiếm cả màn hình. Nó là công cụ thử cho người làm game. Người chơi sau này vào game bằng client.

### In scope

**Thời gian**

- Thời gian trôi theo tick. Không hành động nào của nhân vật làm thời gian trôi, kể cả ngủ.
- Game có đồng hồ riêng, hiện số ngày, giờ phút, ban ngày hay ban đêm, như `Day 3, 14:05, daytime`. Đồng hồ để hiện ngày đêm, không quyết định tốc độ của chỉ số.
- Mặc định một ngày trong game dài 48 phút thật. Thế giới mới bắt đầu ở `Day 1, 06:00`. Ban ngày từ 06:00, ban đêm từ 18:00.
- Trong spec này, giây, phút, giờ là thời gian thật ở tốc độ bình thường. Giờ của game thì ghi rõ "trong game".
- Mỗi tick làm theo thứ tự: đồng hồ game, chỉ số, hết hơi. Lệnh của nhân vật chạy giữa hai tick.
- Chờ một lần dài hay chia thành nhiều lần ngắn thì kết quả y hệt, kể cả sự kiện.

**Lệnh để thử**

- Chỉ dành cho người làm game. Người chơi không có. Server cho người chơi sau này không nhận các lệnh này.
  - Tốc độ: cho thế giới chạy nhanh gấp 1 đến 3600 lần, số nguyên. Có tác dụng ngay, tắt thế giới thì quên, lần sau lấy lại theo cấu hình.
  - Dừng và chạy tiếp. Đang dừng thì thời gian đứng yên, lệnh khác vẫn dùng được, kể cả lệnh chờ. Dừng lúc đang dừng, hay chạy tiếp lúc đang chạy, thì báo lỗi. Mở thế giới thì luôn đang chạy.
  - Chờ: thế giới nhảy ngay qua một đoạn, không phải đợi thật. Nhận số nguyên giây, phút hoặc giờ, mỗi lần từ 1 giây đến 24 giờ.
  - Đặt chỉ số: đặt thẳng một chỉ số thành số nguyên từ 0 đến 100. Phần đang chờ ngấm giữ nguyên.
  - Làm lại: một nhân vật về như lúc đầu, bỏ hết phần chờ ngấm. Đồng hồ game và nhân vật khác giữ nguyên.

**Cấu hình**

- Có hai file cấu hình, tách khỏi code: cài đặt thế giới và danh sách món. Đọc lúc chạy `npm run dev`, sửa thì chạy lại mới có tác dụng.
- Cài đặt thế giới gồm:
  - Tên nhân vật chính, theo cùng luật tên ở phần Nhân vật.
  - Số tick mỗi giây: 1, 2, 4, 5, 10 hoặc 20. Mặc định 5, để theo dõi và biểu đồ chạy mượt. Tăng lên thì chỉ số nhích đều hơn, không nhanh hơn.
  - Tốc độ lúc mở thế giới: số nguyên từ 1 đến 3600, mặc định 1. Đặt 60 thì một phút trôi trong một giây.
  - Một ngày trong game dài bao nhiêu phút, số nguyên từ 1 đến 1440.
  - Giờ bắt đầu của thế giới mới.
  - Giờ bắt đầu ban ngày, giờ bắt đầu ban đêm. Ban ngày phải trước ban đêm.
- File cấu hình sai thì `npm run dev` báo lỗi kèm chỗ sai, không mở thế giới, không đụng file lưu.

**Nhân vật**

- Một thế giới có nhiều nhân vật, tối đa 20. Thế giới chưa có ai thì tự tạo nhân vật chính theo cấu hình.
- Tạo bằng tên. Cắt khoảng trắng hai đầu, chuẩn hóa Unicode NFC, rồi mới đếm: 2 đến 16 ký tự. Chỉ gồm chữ, số và dấu cách đơn ở giữa.
- Trùng tên thì báo lỗi. So tên không phân biệt hoa thường, có phân biệt dấu: "Mận" trùng "mận", không trùng "Man".
- Mỗi nhân vật có một mã, gõ được bằng bàn phím thường, tự sinh từ tên và không đổi: bỏ dấu, Đ thành `d`, chữ thường, dấu cách thành gạch nối. "Bà Tư" là `ba-tu`. Mã đã có người dùng thì thêm số: `man`, `man-2`. Tên không ra được chữ nào thì mã là `char`.
- Lúc đầu: đứng yên, no, khát, sức đều 80, hơi 100.
- Chọn nhân vật giống chọn nhánh trong git:
  - Chọn một nhân vật thì CLI trên máy đó nhớ, riêng cho từng thế giới. Lệnh sau không ghi mã thì là cho nhân vật đang chọn.
  - Ghi mã trong lệnh thì dùng mã đó, không đổi nhân vật đang chọn.
  - Chưa chọn ai thì là nhân vật được tạo đầu tiên.
  - Nhân vật đang chọn không còn trong thế giới thì báo lỗi, nhắc chọn lại.
- Danh sách nhân vật hiện mã, tên, hoạt động, và đánh dấu người đang chọn.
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

- Đang ngủ thì chỉ dậy được, trừ các lệnh để thử thì lúc nào cũng dùng được. Dùng món, đứng, đi bộ, chạy, ngủ lúc đó đều báo lỗi. Đang thức mà dậy thì báo lỗi.
- Đang đứng mà đứng, đang đi bộ mà đi bộ, đang chạy mà chạy thì vẫn được, không đổi gì, không có sự kiện.
- Lệnh sai hoặc không làm được: báo lý do, không gì thay đổi.

**Sức khỏe**

- Bộ máy sức khỏe là phần riêng trong Game Core, giữ mọi chỉ số. Nó chỉ nhận hai loại tin: nhân vật đang làm gì, và vừa dùng món gì.
- Chỉ bộ máy sức khỏe được đổi chỉ số, luôn bằng cách cộng trừ từ mức đang có. Chỉ có ba ngoại lệ được đặt thẳng: lúc tạo nhân vật, lệnh đặt chỉ số và lệnh làm lại.
- Bốn chỉ số no, khát, sức, hơi, từ 0 đến 100, cao là tốt. Mỗi chỉ số có một thanh. Hơi là sức chạy trước mắt, lên xuống nhanh.
- Mọi chỉ số của mọi nhân vật đổi cùng lúc, ở mỗi tick. Tốc độ giống nhau cho mọi người. Mỗi chỉ số tính độc lập: no về 0 không làm khát hay sức giảm nhanh hơn.
- Tốc độ, tính ra điểm mỗi phút:

| Chỉ số | Đứng | Đi bộ | Chạy | Ngủ |
| --- | --- | --- | --- | --- |
| No | -0,25 | -0,25 | -0,5 | -0,25 |
| Khát | -0,5 | -0,5 | -1 | -0,5 |
| Sức | -0,25 | -0,25 | -0,5 | +0,5 |
| Hơi | +30 | -3 | -60 | +30 |

- Ngủ là hồi dần: sức nhích lên ở từng tick, dậy lúc nào thì giữ mức lúc đó. Không có chuyện ngủ dậy là đầy.
- Hơi về 0 khi đang chạy thì tự chuyển sang đi bộ. Hơi 0 thì không chạy được, báo lỗi. Kể cả lúc đang chạy mà hơi vừa bị đặt về 0.
- Ăn uống là ngấm dần, như tiêu hóa. Dùng một món thì điểm của món vào phần chờ ngấm, rồi mỗi tick ngấm một ít, đều nhau, hết trong số phút ghi ở món đó.
- Dùng nhiều món thì các món ngấm cùng lúc, mỗi món theo tốc độ của nó.
- Đang ngấm thì chỉ số vẫn giảm như thường, thanh đổi theo số chênh lệch. Đang ngủ vẫn ngấm.
- Trong một tick, phần ngấm vào và phần giảm đi gộp thành một số, cộng vào chỉ số, rồi mới chặn ở 0 và 100 một lần. Đã 100 mà vẫn còn đồ đang ngấm thì phần dư mất đi. Sau này phần dư thành mỡ, làm ở feature cơ thể.
- No, khát hoặc sức bằng 0 thì hiện chữ `tired`. Chỉ để báo, không chặn việc gì. Nhân vật không chết.

**Xem và theo dõi**

- Mọi chữ in ra terminal là tiếng Anh: kết quả, lỗi, trợ giúp, sự kiện, nhật ký. Chỉ giữ nguyên tên nhân vật và tên món. Số lẻ dùng dấu chấm. Mỗi khái niệm một từ, dùng y hệt trong lệnh, chữ in ra và code:

| Khái niệm | Từ |
| --- | --- |
| No, khát, sức, hơi | `food`, `water`, `energy`, `stamina` |
| Đứng, đi bộ, chạy, ngủ | `standing`, `walking`, `running`, `sleeping` |
| Tăng, giảm, đứng yên | `rising`, `falling`, `steady` |
| Dùng món, còn chờ ngấm | `consumed`, `digesting` |
| Hết hơi, chạm 0 | `out of stamina`, `depleted` |
| Mệt | `tired` |
| Ban ngày, ban đêm | `daytime`, `nighttime` |

- Ba thứ xem được: giờ, cơ thể, sự kiện. Mỗi thứ một lệnh: gõ không thì xem một lần, thêm `--watch` thì theo dõi liên tục tới khi bấm Ctrl+C.
- Xem cơ thể một lần thì hiện đồng hồ game, tên, hoạt động và bốn thanh.
- Thanh vẽ bằng khối, 20 ô, mỗi ô 5 điểm, ô lẻ làm tròn lên: `█` là phần đang có, `░` là phần còn trống. Kèm số điểm làm tròn lên, và chiều đang tăng, giảm hay đứng yên. Đứng yên là khi tick tới không làm chỉ số đổi, vì đã chạm 0 hoặc 100.
- Còn đồ đang ngấm thì hiện thêm số điểm còn chờ, làm tròn lên. Ví dụ: `Water   ██████████████░░░░░░ 70 falling`, `Food    ███████████████░░░░░ 75 rising, digesting 30`.
- Theo dõi có ba kiểu hiện:
  - Vẽ đè tại chỗ, trông như `htop`: mặc định. Có khung cho từng nhân vật, đầu khung ghi tên, hoạt động và đồng hồ game. Cập nhật theo số tick mỗi giây, tối đa 10 lần mỗi giây.
  - Vẽ đè, bỏ biểu đồ: thêm `--compact`, chỉ cho cơ thể. Khung chỉ còn thanh và số, dù màn hình rộng bao nhiêu. Màn hình quá hẹp, thiếu dòng, hay ghi vào file thì tự chuyển sang từng dòng như kiểu mặc định. Không dùng cùng `--log`.
  - Từng dòng: mỗi giây thật in thêm một dòng, dòng cũ còn nguyên, để cuộn lại xem. Tự dùng kiểu này khi kết quả không ra thẳng màn hình, như ghi vào file.
- Không dùng màu. Mọi thứ đọc được bằng chữ và khối.
- Đang theo dõi mà thế giới tắt, hay tắt rồi mở lại, thì lệnh báo mất kết nối và thoát với lỗi. Muốn xem tiếp thì gõ lại.
- Theo dõi sự kiện mà bị lỡ, vì có quá nhiều sự kiện một lúc, thì báo số sự kiện bị lỡ và nhắc xem file nhật ký.
- Có lệnh trợ giúp liệt kê mọi lệnh kèm một dòng giải thích.
- Theo dõi từng thứ:
  - Theo dõi giờ: đồng hồ game, ban ngày hay ban đêm.
  - Theo dõi cơ thể: đồng hồ game, hoạt động, và cho từng chỉ số là số điểm tới 2 số lẻ, tốc độ đang đổi tính ra điểm mỗi phút, số điểm còn chờ ngấm. Kiểu vẽ đè có thêm thanh và biểu đồ cho từng chỉ số. Theo dõi được nhiều nhân vật cùng lúc để so sánh, xếp theo đúng thứ tự đã gõ.
  - Theo dõi sự kiện: riêng lệnh này luôn theo kiểu từng dòng và chỉ in khi có sự kiện mới, mỗi sự kiện một dòng, kèm đồng hồ game và tên nhân vật. Của mọi nhân vật, hoặc chỉ những người được ghi mã. Bắt đầu từ lúc gõ lệnh, không in sự kiện cũ. Xem một lần thì in 20 sự kiện gần nhất từ lúc mở thế giới.
- Terminal 1 cũng in mọi sự kiện, từ lúc mở thế giới.
- Mọi sự kiện được ghi nối vào một file nhật ký, để tắt CLI rồi vẫn xem lại, tìm kiếm được. Mở lại thế giới thì ghi tiếp, không xóa dòng cũ.
- Biểu đồ là một hàng ký tự cao thấp, mỗi cột một giây thật, lấy số cuối cùng nhận được trong giây đó, tối đa 60 cột, mới nhất ở bên phải. Màn hình hẹp thì bớt cột, không đủ 10 cột thì bỏ biểu đồ, thanh và số vẫn còn đủ. Màn hình hẹp hơn 70 cột, hoặc không đủ dòng cho mọi khung, thì báo một câu rồi tự chuyển sang kiểu từng dòng, kể cả khi bị thu hẹp giữa chừng.
  - Vẽ từ lúc mở lệnh theo dõi, không có số liệu trước đó.
  - Đáy và đỉnh là mức thấp nhất, cao nhất đang hiện trên biểu đồ, có ghi số: đáy bên trái, đỉnh bên phải. Chênh dưới 1 điểm thì lấy khoảng rộng 1 điểm: đáy là số nguyên ngay dưới nếu khoảng đó chứa đủ, không thì đáy là mức thấp nhất. Làm vậy để chỉ số đổi rất ít không trông như dao động.
  - No, khát, sức đổi rất chậm, ở tốc độ thường biểu đồ gần như phẳng. Muốn thấy rõ thì tăng tốc độ thế giới.

**Sự kiện**

| Sự kiện | Khi nào |
| --- | --- |
| Tạo nhân vật | Có nhân vật mới, kể cả nhân vật chính tự tạo |
| Dùng món | Ăn hoặc uống được một món, bắt đầu ngấm |
| Ngấm hết | Một món đã ngấm xong |
| Đổi hoạt động | Dùng lệnh đứng, đi bộ, chạy, ngủ, dậy và hoạt động có đổi |
| Hết hơi | Đang chạy mà hơi về 0, tự chuyển sang đi bộ. Đặt hơi thành 0 lúc đang chạy thì tính ở tick tới |
| Chạm 0 | No, khát hoặc sức đang trên 0 mà về 0, kể cả do lệnh đặt chỉ số |
| Đặt chỉ số, làm lại | Dùng lệnh để thử |

**Đồ ăn, đồ uống**

- Ăn và uống là một việc: dùng món. Món cộng gì, ngấm nhanh hay chậm là do file cấu hình món.
- Mỗi món có:
  - Mã: chữ thường không dấu, số và gạch nối. Không trùng nhau.
  - Tên.
  - Điểm no và điểm khát, số nguyên từ 0 đến 100. Ít nhất một số lớn hơn 0.
  - Số phút ngấm hết, số nguyên từ 1 đến 120.
- CLI có lệnh liệt kê mọi món.
- Bản này không có túi đồ, không có cách kiếm đồ: món nào trong danh sách cũng dùng được, không hết. Túi và chỗ kiếm đồ làm ở feature thành phố.
- Một chỉ số coi là đã đủ khi số trên thanh cộng số còn chờ ngấm từ 100 trở lên. Cộng hai số đang hiện, đã làm tròn lên, để người chơi tự tính được.
- Mọi chỉ số mà món đó cộng đều đã đủ thì không dùng được, báo lỗi. Còn ít nhất một chỉ số chưa đủ thì dùng được.
- Món có sẵn lúc đầu:

| Món | Mã | No | Khát | Ngấm hết trong |
| --- | --- | --- | --- | --- |
| Bánh mì | `banh-mi` | 30 | 0 | 15 phút |
| Phở | `pho` | 40 | 0 | 20 phút |
| Xôi | `xoi` | 25 | 0 | 12 phút |
| Nước lọc | `nuoc-loc` | 0 | 30 | 5 phút |
| Trà đá | `tra-da` | 0 | 25 | 5 phút |
| Sữa đậu nành | `sua-dau-nanh` | 10 | 30 | 10 phút |

**Lưu**

- Tắt `npm run dev` thì thế giới dừng, chạy lại thì tiếp từ chỗ cũ.
- File lưu bị hỏng thì báo lỗi kèm đường dẫn, không ghi đè.
- Chưa có thế giới đang chạy mà gõ CLI thì báo lỗi, nhắc chạy `npm run dev`. Chạy `npm run dev` lần hai cùng cổng thì báo lỗi, không đụng file lưu.
- Cùng trạng thái, cùng chuỗi lệnh thì cùng kết quả. Không có gì ngẫu nhiên.
- Game Core chỉ đổi trạng thái ra dữ liệu và ngược lại. Đọc ghi file là việc của server.

### Out of scope

- Thành phố: chợ, nhà và các nơi khác, túi đồ, thoát game thì xỉu, bệnh viện, lục soát. Luật đã chốt nằm ở [foundation.md#in-scope](foundation.md#in-scope).
- Chơi qua mạng, chat, DB. Bản này server chỉ nhận lệnh từ chính máy đang chạy.
- Đồng hồ sinh học, vóc dáng, tập gym: feature cơ thể.
- Xóa hay đổi tên nhân vật.
- Hình ảnh, tọa độ, từng bước chân: feature client.

### Acceptance criteria

Mỗi tiêu chí dùng thế giới mới, chỉ có nhân vật chính, trừ khi ghi khác. Số tick mỗi giây là 1 và tốc độ là 1, trừ khi ghi khác. "Chờ" trong các tiêu chí là lệnh chờ, trừ khi ghi "giây thật".

**Thời gian**

- [x] Khi vừa mở thế giới mới, thì đồng hồ là `Day 1, 06:00, daytime`. Chờ 1 giây thì vẫn vậy. Chờ thêm 1 giây thì là `Day 1, 06:01`.
- [x] Khi vừa mở thế giới mới mà chờ 24 phút, thì là `Day 1, 18:00, nighttime`. Chờ thêm 12 phút thì là `Day 2, 00:00`. Chờ thêm 12 phút thì là `Day 2, 06:00, daytime`.
- [x] Khi gõ lệnh chờ 0 giây, 25 giờ, -5 giây hoặc 1,5 phút, thì báo lỗi.
- [x] Khi đang chạy và đang ngấm đồ ăn mà chờ 60 phút một lần, hoặc chờ 3600 lần, mỗi lần 1 giây, thì trạng thái và sự kiện y hệt nhau.
- [x] Khi tốc độ trong cấu hình là 60 và vừa mở thế giới mới, thì sau 2 giây thật đồng hồ là `Day 1, 07:00`, khát 79.
- [x] Khi đặt 20 tick mỗi giây, thì sau 20 phút các chỉ số và đồng hồ y như khi đặt 1 tick mỗi giây.

**Lệnh để thử**

- [x] Khi đang chạy tốc độ 1 mà đặt 60, thì từ đó mỗi giây thật trôi 60 giây. Đặt 0 hoặc 3601 thì báo lỗi, tốc độ cũ giữ nguyên. Mở lại thế giới thì tốc độ về theo cấu hình.
- [x] Khi dừng, thì đồng hồ và chỉ số đứng yên. Chờ 20 phút lúc đó thì vẫn trôi đúng 20 phút. Chạy tiếp thì trôi như cũ.
- [x] Khi đặt khát thành 5, thì khát là 5, chỉ số khác không đổi. Đặt 101, -1 hoặc 2,5 thì báo lỗi.
- [x] Khi đang ngủ và còn ngấm đồ ăn mà làm lại, thì đang đứng yên, no, khát, sức đều 80, hơi 100, không còn gì chờ ngấm, đồng hồ game không đổi.
- [x] Khi theo dõi sự kiện rồi dùng phở và chạy tới hết hơi, thì in lần lượt dùng phở, đổi sang chạy, hết hơi, mỗi dòng có đồng hồ game và tên. Ghi mã người khác thì không in các dòng đó. Sự kiện có trước lúc gõ lệnh thì không in. Xem sự kiện một lần sau đó thì thấy sự kiện tạo Na, rồi đúng ba sự kiện ấy. Terminal 1 in đủ mọi sự kiện.
- [x] Khi không có CLI nào đang theo dõi mà có sự kiện, thì file nhật ký vẫn có đủ, đúng thứ tự, mỗi sự kiện một dòng. Mở lại thế giới thì dòng cũ còn nguyên, sự kiện mới nối tiếp.
- [x] Khi đặt khát thành 1 rồi chờ 2 phút, thì có đúng một sự kiện chạm 0. Chờ thêm thì không có nữa. Khi đặt khát từ 5 thành 0, thì có một sự kiện đặt chỉ số rồi một sự kiện chạm 0.
- [x] Khi đang chạy mà đặt hơi thành 0, thì sau một tick đang đi bộ và có một sự kiện hết hơi.
- [x] Khi đang chạy, đặt hơi thành 0 rồi gõ chạy trước tick tới, thì báo lỗi.
- [x] Khi dừng lúc đang dừng, hoặc chạy tiếp lúc đang chạy, thì báo lỗi.

**Cấu hình và hai terminal**

- [x] Khi clone mới, cài đặt và build, thì file `dist/game.js` chạy được, và sau khi cài lệnh thì gõ `game time` ở thư mục nào cũng được.
- [x] Khi `npm run dev` đang chạy và gõ một lệnh CLI ở terminal khác, thì lệnh tác động vào thế giới đó, in kết quả rồi thoát.
- [x] Khi đổi một ngày thành 24 phút và ban đêm từ 19:00, rồi mở thế giới mới, thì chờ 13 phút là `Day 1, 19:00, nighttime`.
- [x] Khi cài đặt sai, như một ngày 0 phút, giờ `25:00`, 3 tick mỗi giây hoặc tốc độ 0, thì `npm run dev` báo lỗi nêu đúng mục đó, không mở thế giới, file lưu không đổi.
- [x] Khi file cài đặt còn tên mục cũ `tickRate`, thì `npm run dev` báo `invalid tickRate: unknown key` và không mở thế giới.
- [x] Khi chưa có thế giới chạy mà gõ CLI, thì báo lỗi nhắc chạy `npm run dev`. Khi chạy `npm run dev` lần hai cùng cổng, thì báo lỗi và thế giới đầu vẫn chạy bình thường. Khi chạy hai thế giới khác `PORT`, khác file, thì lệnh CLI có `PORT` nào chỉ tác động vào thế giới đó, và chọn nhân vật ở thế giới này không đổi người đang chọn ở thế giới kia.
- [x] Khi theo dõi giờ hoặc cơ thể trên màn hình, thì số đổi ngay tại chỗ, không thêm dòng mới. Bấm Ctrl+C thì thoát, con trỏ hiện lại, số cuối còn trên màn hình.
- [x] Khi chọn kiểu từng dòng, hoặc ghi kết quả vào file, thì mỗi giây thật có thêm một dòng mới, dòng cũ còn nguyên, không có ký tự điều khiển màn hình.
- [x] Khi theo dõi một người đang chạy trong 10 giây thật, thì biểu đồ hơi có 10 cột đi xuống, đáy và đỉnh ghi đúng mức thấp nhất, cao nhất. Khi hơi đứng yên ở 100, thì biểu đồ phẳng.
- [x] Khi theo dõi cơ thể trên màn hình rộng 95 cột, thì có biểu đồ, bên trái ghi đáy, bên phải ghi đỉnh. Rộng 94 cột thì không có biểu đồ. Không lần nào có mã màu.
- [x] Khi theo dõi cơ thể với `--compact` trên màn hình rộng 200 cột, thì có đủ thanh và số, không có biểu đồ. Rộng 69 cột hoặc ghi vào file thì in từng dòng. Khi dùng `--compact` mà thiếu `--watch`, dùng cùng `--log`, hoặc dùng với `game time`, thì báo lỗi.
- [x] Khi màn hình rộng 70 cột, thì không dòng nào bị gãy, thanh và số vẫn đủ. Khi màn hình rộng 69 cột, hoặc đang theo dõi mà thu xuống 69, thì báo một câu và in từng dòng.
- [x] Khi đang theo dõi mà tắt `npm run dev`, thì lệnh báo mất kết nối, thoát với lỗi, con trỏ hiện lại.
- [x] Khi yêu cầu gửi tới server có header `Host` lạ hoặc không phải `application/json`, hoặc nội dung quá 16 KB, thì bị từ chối, thế giới không đổi.
- [x] Khi server không trả lời quá 60 giây, thì CLI báo lỗi và thoát mã 1.
- [x] Khi đang theo dõi sự kiện mà có 1200 sự kiện giữa hai lần hỏi, thì in 1000 cái mới nhất và một dòng báo lỡ 200.
- [x] Khi gõ `game help`, thì thấy mọi lệnh. Khi dùng `--log` mà thiếu `--watch`, thì báo lỗi.
- [x] Khi theo dõi quá 60 giây thật, thì biểu đồ giữ 60 cột mới nhất.
- [x] Khi có chữ tiếng Việt trong code của CLI, server hoặc phần dùng chung, thì test báo lỗi.
- [x] Khi in sự kiện hoặc cơ thể từng dòng của Na và Mận, thì dấu `|` sau tên nằm cùng một cột.
- [x] Khi `cli` import `server`, hoặc `server` import `cli`, thì test báo lỗi.

**Nhân vật**

- [x] Khi mở thế giới mới, thì có đúng một nhân vật là "Na", mã `na`, đang đứng yên, no, khát, sức đều 80, hơi 100.
- [x] Khi tạo "Mận", "Man", "Bà Tư" và "Đạt", thì mã lần lượt là `man`, `man-2`, `ba-tu`, `dat`. Khi tạo thêm "mận", kể cả gõ bằng Unicode NFD, thì báo lỗi trùng tên và không thêm ai.
- [x] Khi tên có 1 hoặc 17 ký tự, hoặc có ký tự lạ như "@", thì báo lỗi. Khi tên có 2 hoặc 16 ký tự, thì được. Khi đã có 20 nhân vật mà tạo thêm, thì báo lỗi.
- [x] Khi có Na và Mận mà chưa chọn ai, thì lệnh không ghi mã là cho Na. Khi chọn Mận rồi liệt kê, thì thấy mã, tên, hoạt động của cả hai, dấu `*` ở Mận.
- [x] Khi có Na và Mận, chọn Mận rồi dùng bánh mì không ghi mã, thì chỉ Mận ngấm. Gõ lệnh ghi mã `na` thì chỉ Na đổi, và Mận vẫn là người đang chọn, kể cả ở terminal mới.
- [x] Khi chọn hoặc ghi mã `bong` chưa có, thì báo lỗi, người đang chọn không đổi. Khi thế giới mở lại từ đầu mà người đang chọn không còn, thì lệnh không ghi mã báo lỗi, nhắc chọn lại.
- [x] Khi theo dõi cơ thể của `na` và `man`, thì thấy cả hai, Na trước, Mận sau, có tên. Kiểu từng dòng thì mỗi giây có hai dòng.
- [x] Khi tạo Mận sau Na 1 phút, thì sau 59 giây nữa khát của cả hai là 80. Thêm 1 giây thì Na 79, Mận vẫn 80.
- [x] Khi thử từng lệnh ở từng hoạt động, thì đúng như luật ở phần Nhân vật. Lệnh bị lỗi không làm gì thay đổi.
- [x] Khi đang đứng mà gõ lệnh đứng, thì không báo lỗi, không đổi gì và không có sự kiện. Đi bộ và chạy cũng vậy.
- [x] Khi đang chạy mà ngủ rồi dậy, thì đang đứng yên.

**Sức khỏe**

- [x] Khi chạy test cho bộ máy sức khỏe mà không tạo thế giới, thì vẫn chạy được. Khi nó import phần khác của Game Core, thì CI báo lỗi.
- [x] Khi chờ 20 phút từ lúc mới tạo, thì no 75, khát 70, sức 75.
- [x] Khi sức 50 mà ngủ, thì sau 2 phút là 51, sau 4 phút là 52. Dậy lúc đó thì sức là 52.
- [x] Khi sức 50 mà ngủ rồi chờ 60 phút, thì sức 80, no giảm 15, khát giảm 30.
- [x] Khi ngủ rồi dậy ngay, thì không chỉ số nào đổi.
- [x] Khi sức 100 mà ngủ rồi chờ 60 phút, thì sức vẫn 100.
- [x] Khi vừa tạo mà chạy 60 giây, thì hơi 40, khát 79. Đứng lại 60 giây thì hơi 70.
- [x] Khi vừa tạo mà chạy 99 giây, thì hơi 1, vẫn đang chạy. Thêm 1 giây thì hơi 0, đang đi bộ, có sự kiện hết hơi. Chạy lúc đó thì báo lỗi.
- [x] Khi vừa tạo mà đi bộ 20 giây, thì hơi 99.
- [x] Khi chờ 24 giờ từ lúc mới tạo, thì no, khát, sức dừng ở 0, hơi 100, hiện `tired` và vẫn dùng món, ngủ, chạy được.
- [x] Khi xem lúc khát 70 và đang đứng, thì hiện `Water   ██████████████░░░░░░ 70 falling`. Khi khát là 0, thì hiện `steady`. Khi hơi 100 mà đứng, thì thanh hơi hiện `steady`.
- [x] Khi theo dõi cơ thể lúc khát là 69,5 và đang đứng, thì có `69.50` và `-0.50/min` ở chỉ số khát.

**Đồ ăn, đồ uống**

- [x] Khi liệt kê món, thì thấy đủ mã, tên, điểm no, điểm khát, số phút ngấm của mọi món trong file.
- [x] Khi thêm món "Chuối", 15 no, ngấm 5 phút vào file cấu hình rồi chạy lại `npm run dev`, thì liệt kê thấy Chuối, dùng xong thì hiện còn ngấm 15.
- [x] Khi file cấu hình có hai món trùng mã, món có cả hai điểm là 0, hoặc số phút là 0, thì `npm run dev` báo lỗi chỉ ra món đó và không mở thế giới.
- [x] Khi no 75 mà ăn bánh mì, thì no vẫn 75 và hiện còn ngấm 30. Sau 5 phút, no là 84. Sau 15 phút, no là 100 và không còn gì chờ ngấm.
- [x] Khi khát 20 mà uống trà đá, thì khát vẫn 20. Sau 1 phút là 25. Sau 5 phút là 43, vì vừa ngấm vừa khát tiếp, và không còn gì chờ ngấm.
- [x] Khi no 50, khát 50 mà dùng sữa đậu nành, thì sau 10 phút no là 58, khát là 75.
- [x] Khi no 20 mà ăn bánh mì và phở cùng lúc, thì sau 15 phút bánh mì ngấm hết, phở còn ngấm 10, no là 77.
- [x] Khi no 75 mà ăn bánh mì rồi ăn phở ngay, thì báo lỗi, vì 75 cộng 30 đã quá 100. Khi uống nước lọc lúc đó mà khát 70, thì được. Khi no 100, khát 50 mà dùng sữa đậu nành, thì được.
- [x] Khi đang ngấm đồ ăn mà ngủ, thì vẫn ngấm.
- [x] Khi món 1 điểm ngấm trong 120 phút, hoặc món 10 điểm ngấm trong 7 phút, thì ngấm hết đúng ở phút 120 và phút 7, không sớm hơn, tổng ngấm vào đúng bằng điểm của món.
- [x] Khi gõ `eat` hoặc `drink` thay cho `consume`, thì kết quả y hệt. Khi gõ mã món không có, thì báo lỗi.

**Lưu**

- [x] Khi tắt `npm run dev` lúc đang chạy và đang ngấm đồ ăn rồi mở lại, thì mọi thứ y như lần lưu cuối, kể cả phần chưa đủ 1 điểm.
- [x] Khi file lưu bị hỏng, thì `npm run dev` báo lỗi kèm đường dẫn và không ghi đè file đó.

## Solution

### Approach

**Thư mục**

```text
data/settings.toml   Cài đặt thế giới, sửa bằng tay.
data/items.toml      Danh sách món, sửa bằng tay.
core/src/health/     Bộ máy sức khỏe. Không import gì ngoài thư mục này.
core/src/            Thế giới, đồng hồ, lệnh, kiểm cấu hình, đổi dữ liệu.
protocol/src/        Kiểu tin nhắn giữa CLI và server, và phần chữ cả hai cùng in.
server/src/          Tiến trình của `npm run dev`: cấu hình, nhịp tick, HTTP, file lưu.
cli/src/             Gửi một lệnh tới server, in chữ tiếng Anh.
dist/game.js         File chạy của CLI, do `npm run build` tạo. Không đưa vào git.
scripts/             Script build.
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

- Server chỉ nghe ở `127.0.0.1`, cổng 4600, đổi bằng biến môi trường `PORT`. CLI cũng đọc `PORT` để biết gửi vào thế giới nào. Máy khác không vào được.
- Chỉ có một địa chỉ: `POST /command`. Mọi yêu cầu được kiểm trước khi dùng, sai thì từ chối:
  - Chỉ nhận `application/json`.
  - Header `Host` phải là `127.0.0.1` hoặc `localhost` kèm đúng cổng. Nhờ vậy trang web lạ mở trên cùng máy không gửi lệnh được.
  - Nội dung tối đa 16 KB. Quá thì trả mã 413 và cắt kết nối, không đọc tiếp.
- CLI chờ trả lời tối đa 60 giây, đủ cho lệnh chờ 24 giờ. Quá thì báo thế giới không trả lời, thoát mã 1.
- Mở cổng xong mới đọc ghi file lưu.
- Cổng bận thì báo cổng đang có chương trình khác dùng, có thể là một thế giới đang chạy, rồi thoát mã 1.
- Đổi `PORT` để chạy hai thế giới thì phải đổi cả `SAVE` và `EVENTS`, vì không có khóa trên file.
- Mỗi giây thật có `tick_rate` nhịp, mỗi nhịp gọi `advance` với `speed` tick. Nhịp trễ thì không bù. Tốc độ và việc dừng là của server, `core` không biết.
- Kiểu của yêu cầu và câu trả lời nằm ở [messages.ts](../protocol/src/messages.ts). CLI và server đều dùng.
- Server in mỗi sự kiện một dòng ở terminal 1, cùng mẫu với `game event`. Hàm đổi sự kiện ra chữ nằm ở [events.ts](../protocol/src/events.ts).
- Server giữ 1000 sự kiện gần nhất trong bộ nhớ, đánh số tăng dần. `game event --watch` hỏi như sau:
  - Lần đầu chỉ lấy số mới nhất làm mốc, không in gì.
  - Sau đó mỗi giây hỏi các sự kiện sau số cuối đã thấy.
  - Số bị nhảy cóc, vì có hơn 1000 sự kiện giữa hai lần hỏi, thì in một dòng số sự kiện bị lỡ.
- Mỗi lần mở, server có một mã phiên ngẫu nhiên, gửi kèm mọi câu trả lời. CLI đang theo dõi thấy mã đổi thì coi là mất kết nối.
- Kiểu từng dòng hỏi mỗi giây một lần. Kiểu vẽ đè hỏi theo số tick mỗi giây, tối đa 10 lần.
- Số liệu biểu đồ nằm trong bộ nhớ của CLI, server không giữ.
- Khung cơ thể rộng 68 cột: thanh, số, tốc độ, phần chờ ngấm. Biểu đồ thêm 16 cột cho hai số và ít nhất 10 cột vẽ. Luôn chừa cột cuối, vì có terminal tự xuống dòng khi đầy. Vì vậy có biểu đồ từ 95 cột.
- Kiểu vẽ đè đưa con trỏ lên đầu khối rồi viết lại từng dòng bằng mã ANSI, không dùng thư viện. Vẽ thành chữ là hàm thuần: vào là số liệu và độ rộng màn hình, ra là các dòng.
- Server xử lý lần lượt từng lệnh và từng nhịp. Lúc đang chạy lệnh chờ thì lệnh khác phải đợi. Chờ 24 giờ tối đa 1728000 tick cho 20 nhân vật, mất vài giây, chấp nhận được.

**Dữ liệu**

```mermaid
classDiagram
  class World {
    time: số phần 1/20 giây đã trôi
    characters: theo thứ tự tạo
  }
  class Character {
    id, name: mã, tên
    activity: stand, walk, run, sleep
    body: Body
  }
  class Body {
    food, water, energy, stamina: số phần, 0 đến 1440000
  }
  class Digesting {
    item: mã món
    food, water: tổng số phần của món
    duration, elapsed: thời gian ngấm và đã ngấm, đếm bằng 1/20 giây
  }
  World "1" --> "*" Character
  Character --> Body
  Body "1" --> "*" Digesting
```

- Một điểm là 14400 phần. Chỉ cộng trừ số phần nguyên.
- Thời gian đếm bằng phần 1/20 giây. Một tick dài 20 chia `tick_rate` phần đó. Đổi `tick_rate` thì file lưu cũ vẫn đúng.
- Đồng hồ game tính từ `time` và cài đặt: phút trong game = giờ bắt đầu + `time` x 24 chia (20 x `day_minutes`), bỏ phần lẻ. Không lưu riêng. Đổi bất kỳ mục nào trong `[clock]` với file lưu cũ thì ngày, giờ, ngày đêm tính lại hết theo cài đặt mới.
- Phần đã ngấm = tổng số phần × `elapsed` / `duration`, chia nguyên, bỏ lẻ. Một tick ngấm phần đã ngấm sau tick trừ phần đã ngấm trước tick. Không lưu tốc độ làm tròn, nên món nào cũng ngấm hết đúng số phút, chia tick kiểu nào cũng ra một kết quả. Tổng số phần và `duration` lưu kèm món đang ngấm, nên sửa file cấu hình không đổi món đã ăn.

**Hàm của `core`**

| Hàm | Việc |
| --- | --- |
| `createWorld()` | Thế giới mới |
| `parseSettings(data)`, `parseItems(data)` | Kiểm dữ liệu cấu hình đã đọc từ TOML. Trả dữ liệu, hoặc lỗi kèm chỗ sai |
| `clock(world, settings)` | Ngày, giờ phút, ban ngày hay ban đêm |
| `apply(world, items, command)` | Chạy một lệnh, gồm cả tạo nhân vật. Trả thế giới mới và sự kiện, hoặc mã lỗi |
| `advance(world, settings, ticks)` | Chạy tick. Trả thế giới mới và sự kiện |
| `encode(world)`, `decode(text)` | Đổi ra chữ JSON và ngược lại. Có trường `version`. `decode` kiểm từng trường, sai thì trả lỗi |

- `core` không đọc file, không biết TOML. Server đọc file, đổi TOML ra dữ liệu bằng `smol-toml`, rồi đưa `core` kiểm.
- Không hàm nào sửa thế giới cũ hay ném lỗi khi lệnh sai. Lỗi là một nhánh của kết quả.
- Lệnh, sự kiện, lỗi và kết quả đều là union theo `kind`. Loại không kèm dữ liệu, như hoạt động, là union các chuỗi. Mã món là chuỗi, vì danh sách món nằm ngoài code.
- `core` không có `class`.

Mẫu viết, áp dụng cho mọi union:

```ts
type CharacterCommand =
	| { kind: "consume"; item: string }
	| { kind: "move"; to: "stand" | "walk" | "run" }
	| { kind: "sleep" }
	| { kind: "wake" }
	| { kind: "set"; stat: Stat; points: number }
	| { kind: "reset" };

function applyAwake(character: Character, items: Items, command: CharacterCommand): Result {
	switch (command.kind) {
		case "consume":
			return consume(character, items, command.item);
		case "move":
			return move(character, command.to);
		case "sleep":
			return ok({ ...character, activity: "sleep" });
		case "wake":
			return fail("already-awake");
		case "set":
		case "reset":
			return applyDev(character, command);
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
| `consume(body, item)` | Thêm món vào phần chờ ngấm, hoặc báo đã đủ |
| `step(body, activity, units)` | Chạy một tick dài `units` phần 1/20 giây: ngấm, cộng trừ, rồi chặn ở 0 và 100 |
| `gauges(body, activity, units)` | Cho từng chỉ số: số trên thanh, chiều, số chính xác, tốc độ, số còn chờ ngấm |

Tốc độ nằm trong một bảng, tính bằng số phần mỗi 1/20 giây. Feature cơ thể sau này nhân thêm hệ số từng người vào bảng này:

| Chỉ số | Đứng | Đi bộ | Chạy | Ngủ |
| --- | --- | --- | --- | --- |
| No | -3 | -3 | -6 | -3 |
| Khát | -6 | -6 | -12 | -6 |
| Sức | -3 | -3 | -6 | +6 |
| Hơi | +360 | -36 | -720 | +360 |

- `advance` lặp từng tick. Không nhân gộp nhiều tick, vì hoạt động đổi giữa chừng khi hết hơi, và chặn sát 0 hay 100 sẽ ra kết quả khác.

**CLI**

- `npm run build` gộp CLI thành một file `dist/game.js`, chạy được luôn bằng Node. `npm link` một lần thì có lệnh `game` ở mọi thư mục.
- Cú pháp: `game <resource> <action> [...]`. Thành công thì mã thoát 0, lỗi thì 1. `game` hay `game help` in trợ giúp, `game <resource>` in các việc của thứ đó.

| Lệnh | Việc |
| --- | --- |
| `game time` | Giờ trong game, ban ngày hay ban đêm |
| `game char create <name>` | Tạo nhân vật, in mã |
| `game char list` | Mọi nhân vật, dấu `*` ở người đang chọn |
| `game char use <id>` | Chọn nhân vật cho các lệnh sau |
| `game char consume <item>` | Ăn hoặc uống. `eat` và `drink` là tên gọi khác, y hệt |
| `game char run`, `walk`, `stand` | Chạy, đi bộ, đứng yên |
| `game char sleep`, `wake` | Ngủ, dậy |
| `game char reset` | Để thử: làm lại nhân vật |
| `game body` | Cơ thể: giờ, tên, hoạt động, bốn thanh |
| `game body set <stat> <value>` | Để thử: đặt `food`, `water`, `energy` hoặc `stamina` |
| `game item list` | Mọi món: mã, tên, no, khát, số phút ngấm |
| `game event` | 20 sự kiện gần nhất |
| `game world speed <n>` | Để thử: chạy nhanh gấp `<n>` lần |
| `game world pause`, `resume` | Để thử: dừng, chạy tiếp |
| `game world wait <n>s`, `<n>m`, `<n>h` | Để thử: chờ giây, phút, giờ |

- `--char <id>` dùng được với mọi lệnh `char` và `body` tác động lên một nhân vật, như `game char run --char man`. `game body` và `game event` nhận nhiều mã: `--char na,man`. `game event` không ghi mã thì là mọi người.
- Người đang chọn lưu ở `~/.game-cli.json`, đổi bằng biến môi trường `GAME_CONFIG`. Mỗi `PORT` một mã nhân vật, không có gì của thế giới. Server không biết ai đang được chọn.

- `--watch` dùng với `game time`, `game body`, `game event`: theo dõi liên tục.
- `--log` dùng thêm với `--watch` ở `game time` và `game body`: theo kiểu từng dòng. Có `--log` mà thiếu `--watch` thì báo lỗi.
- `--compact` dùng thêm với `--watch` ở `game body`: bỏ biểu đồ. Thiếu `--watch` hoặc có cả `--log` thì báo lỗi.
- Hành động luôn là động từ, `--` chỉ dành cho tùy chọn.

Mẫu của `game char list`:

```text
* na    Na    standing
  man   Mận   running
```

Mẫu của `game body --watch`, đang chạy và vừa ăn phở. Số ở hai đầu biểu đồ là đáy và đỉnh:

```text
┌ Na, running ──────────────────────────────────────────────────────── Day 1, 06:05, daytime ─┐
│ Food    █████████████████░░░  80.25   +1.50/min  digesting 39.66    80.00 ▁▁▁▁▁▂▂▂▂▂▃  81.00│
│ Water   ████████████████░░░░  79.83   -1.00/min                     79.00 ████████▇▇▇  80.00│
│ Energy  ████████████████░░░░  79.91   -0.50/min                     79.00 ███████████  80.00│
│ Stamina ██████████████████░░  90.00  -60.00/min                     90.00 ██▇▆▅▅▄▃▂▁▁ 100.00│
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

Mẫu của `game body --watch --log`, ở giây thật thứ 1 và thứ 2 sau khi mở thế giới, tốc độ 1. Một phút trong game là 2 giây thật, nên giây thứ 1 còn là 06:00, giây thứ 2 sang 06:01. `digesting` chỉ hiện khi còn:

```text
Day 1, 06:00 | Na               | running | food 80.02 (+1.50/min, digesting 39.96) | water 79.98 (-1.00/min) | energy 79.99 (-0.50/min) | stamina 99.00 (-60.00/min)
Day 1, 06:01 | Na               | running | food 80.05 (+1.50/min, digesting 39.93) | water 79.96 (-1.00/min) | energy 79.98 (-0.50/min) | stamina 98.00 (-60.00/min)
```

Mẫu một dòng của file nhật ký:

```json
{"at":"2026-12-30T00:30:00Z","day":1,"time":"06:52","char":"na","kind":"out-of-stamina"}
```

Mẫu của `game event`:

```text
Day 1, 06:00 | Na               | created
Day 1, 06:00 | Mận              | created
Day 1, 06:00 | Na               | consumed Phở, digesting 40 food
Day 1, 06:02 | Na               | started running
Day 1, 06:52 | Na               | out of stamina, slowed to a walk
```

Tên luôn chiếm 16 cột, bằng tên dài nhất được đặt, nên các dấu `|` thẳng hàng. Tính theo số cột trên màn hình, vì một chữ Hán chiếm hai cột. Tên có hơn 8 chữ Hán vượt 16 cột thì in đủ, dòng đó lệch.

- Số có 2 số lẻ thì bỏ phần lẻ còn lại, không làm tròn lên như trên thanh.

**Cấu hình, file lưu, nhật ký**

[settings.toml](../data/settings.toml) lúc đầu:

```toml
main_character = "Na"
# số tick mỗi giây: 1, 2, 4, 5, 10, 20
# tăng lên thì mượt hơn, không nhanh hơn
tick_rate = 5
# 60 là nhanh gấp 60 lần, để thử. Tối đa 3600
speed = 1

[clock]
# một ngày trong game dài bao nhiêu phút thật
day_minutes = 48
start_time = "06:00"
day_start = "06:00"
night_start = "18:00"
```

[items.toml](../data/items.toml), mỗi món một khối. Điểm nào không ghi thì là 0:

```toml
[[items]]
code = "pho"
name = "Phở"
food = 40
minutes = 20

[[items]]
code = "sua-dau-nanh"
name = "Sữa đậu nành"
food = 10
water = 30
minutes = 10
```

- File lưu là `city.save.json` ở thư mục gốc, đổi bằng biến môi trường `SAVE`. Không đưa vào git. Xóa file là có thế giới mới.
- Lưu sau mỗi lệnh làm đổi thế giới, mỗi giây thật, và khi bấm Ctrl+C. Ghi ra file tạm rồi đổi tên, nên tắt giữa chừng không hỏng file.
- File nhật ký là `data/events.log`, đổi bằng biến môi trường `EVENTS`. Không đưa vào git. Mỗi dòng một JSON: giờ thật, ngày và giờ trong game, loại sự kiện, dữ liệu kèm theo. Không tự xóa bớt, vì sự kiện thưa; muốn dọn thì xóa file.
- Không ghi được file nhật ký thì in cảnh báo ở terminal 1, thế giới vẫn chạy.
- File lưu hỏng, hoặc `version` khác bản đang chạy, thì đều là file không đọc được: báo lỗi kèm đường dẫn, thoát với mã 1, không ghi gì.

**Kiểm tra**

- Mỗi tiêu chí ở trên có ít nhất một test, tên test chép ý của tiêu chí. Luật chơi test ở `core`. Hai tiến trình, chữ in ra và file lưu test bằng server và CLI thật trong cùng máy, cổng tự chọn, nhịp truyền vào từ test chứ không chờ đồng hồ thật.
- Test chạy `node dist/game.js` ở một thư mục khác. Riêng `npm link` kiểm tay một lần trước khi xong: `npm link`, `cd /tmp`, `game time`. Kết quả ghi trong mô tả PR.
- Phần theo dõi nhận màn hình từ ngoài đưa vào: hàm ghi chữ, độ rộng, có phải màn hình thật không, tin báo đổi độ rộng, tin báo Ctrl+C. Vì vậy test đưa vào một màn hình giả, không cần thư viện:
  - Vẽ đè, 70 và 69 cột, thu hẹp giữa chừng, `--compact`, ghi vào file: so chữ và mã ANSI mà màn hình giả nhận được.
  - Ctrl+C và mất kết nối: màn hình giả nhận được mã hiện lại con trỏ ở cuối.
  - Trước khi xong, kiểm tay một lần trên terminal thật: `game body --watch`, thu hẹp cửa sổ, bấm Ctrl+C. Kết quả ghi trong mô tả PR.
- Có test so chờ một lần 600 tick với 600 lần một tick, khi chỉ số sát 0, và khi sát 100 mà còn đồ đang ngấm. Kết quả phải y hệt.
- Ranh giới kiểm bằng một test quét mã nguồn, chạy trong CI:
  - File trong [core/src/](../core/src/) chỉ được import đường dẫn tương đối nằm trong thư mục đó. Import gói ngoài, `node:`, `../../cli` hay `../../server` là lỗi.
  - File trong [core/src/health/](../core/src/health/) chỉ được import trong thư mục đó.
  - Không file nào trong [core/src/](../core/src/) dùng `Date`, `Math.random` hay `import()` động, và không khai báo `class`.
  - Chính test này có các mẫu sai cố ý, mỗi loại một mẫu, và phải bắt được hết.
- Ngoài ra [core/package.json](../core/package.json) không có dependency, và type check của `core` không có kiểu của Node hay trình duyệt.

### Decisions

- **Chỉ số lưu bằng số nguyên, 14400 phần mỗi điểm.** Why: cộng số nguyên không có sai số, nên chờ một lần hay chia nhỏ đều ra y hệt. 14400 đủ để mọi tốc độ trong bảng là số nguyên ở cả 20 tick mỗi giây. Rejected: số thực, vì sai số cộng dồn làm hai cách chờ lệch nhau.
- **Mặc định 5 tick mỗi giây, chỉnh được tới 20.** Why: An cần theo dõi mượt, có biểu đồ, mà vẫn nhẹ. Rejected: 1 tick, vì số nhảy giật từng giây. 20 tick như Minecraft, vì game đó phải tính vật lý và quái vật, còn ở đây từng bước chân là việc của app.
- **Chữ trên terminal là tiếng Anh.** Why: An yêu cầu. Từ khớp với tên lệnh và code, dễ tra, dễ tìm trong nhật ký. Rejected: tiếng Việt, chỉ dành cho chữ người chơi thấy trong client.
- **Một lệnh cho một thứ, thêm `--watch` để theo dõi.** Why: ít lệnh phải nhớ, giống `kubectl get -w`. Rejected: `show` và `monitor` riêng, vì cùng một nội dung.
- **Theo dõi vẽ đè tại chỗ, có `--log` để in từng dòng.** Why: nhìn gọn như `htop`, khi dò lỗi vẫn cuộn lại được. Rejected: thư viện giao diện terminal, vì chỉ vẽ lại vài dòng, và An muốn lệnh thường.
- **Không dùng màu.** Why: An muốn CLI đơn giản. Thanh và số đã đủ rõ. Rejected: màu theo mức, vì thêm code và phải xét từng loại terminal.
- **Số tick và tốc độ là hai cài đặt riêng.** Why: tăng số tick để mượt không được làm nhân vật đói nhanh hơn. Rejected: một cài đặt cho cả hai.
- **Chưa có túi và nơi chốn.** Why: An cần kiểm cơ chế sinh học trước. Giá phải trả: feature thành phố sẽ đổi dạng file lưu, file cũ không mở được, chấp nhận vì mới là bản thử.
- **Nhân vật đang chọn lưu ở CLI, không ở thế giới.** Why: giống git, mỗi máy một lựa chọn, sau này nhiều người dùng chung thế giới không giẫm lên nhau. Rejected: ghi mã ở mọi lệnh, vì gõ dài. Lưu ở server, vì server không cần biết.
- **Một lệnh dùng món, dữ liệu quyết định tác dụng.** Why: thêm món vừa no vừa đỡ khát không phải sửa code. Rejected: hai luật ăn và uống riêng, vì cơ chế giống nhau.
- **Trả thế giới mới, không sửa cái cũ.** Why: lệnh lỗi chắc chắn không làm đổi gì, và test dễ so sánh. Rejected: sửa tại chỗ, nhanh hơn nhưng lỗi giữa chừng để lại trạng thái dở. Xem lại khi có số đo thật với nhiều người.
- **Lưu cả thế giới, không lưu chuỗi lệnh.** Why: mở nhanh, đổi con số trong luật không làm hỏng file cũ. Đổi dạng dữ liệu thì tăng `version`. Từ lúc có người chơi thật thì mỗi lần tăng phải kèm bước chuyển dữ liệu. Rejected: phát lại chuỗi lệnh, vì đổi một con số là mọi file cũ ra kết quả khác.
- **Thế giới chạy riêng, CLI là lệnh gửi vào.** Why: thế giới sống liên tục như game online thật, và phần này là gốc của server sau này. Rejected: CLI tự giữ thế giới, vì tắt CLI là thế giới dừng. TUI, vì An muốn lệnh thường.
- **CLI là một file JavaScript, cần có Node.** Why: máy An đã có Node để chạy thế giới, file nhỏ, build nhanh, một file cho mọi hệ điều hành. Giá phải trả: CI chỉ kiểm trên Linux, không kiểm macOS và Windows. `esbuild` gộp file, chỉ dùng lúc build. Rejected: file nhị phân kèm sẵn Node, vì nặng cả trăm MB và mỗi hệ điều hành một file. Làm khi cần đưa cho máy không có Node.
- **Server và CLI nói qua HTTP trên cùng máy.** Why: mỗi lệnh một yêu cầu là vừa, Node có sẵn, không thêm thư viện. Rejected: WebSocket ngay lúc này, vì chỉ cần khi client phải nhận tin liên tục. Thêm vào ở feature server.
- **Tên mục trong TOML viết snake_case, tên trong code vẫn camelCase.** Why: snake_case là kiểu quen dùng của TOML, camelCase là của TypeScript. Chỗ đổi tên duy nhất là hàm kiểm cấu hình. Giá phải trả: file cài đặt còn tên cũ thì `npm run dev` không mở thế giới và báo mục đó, như `invalid tickRate: unknown key`.
- **Cấu hình viết bằng TOML, một kiểu cho cả hai file.** Why: ghi chú được ngay trong file, dễ sửa tay, ít bẫy. Giá phải trả: thêm một thư viện nhỏ ở server. Rejected: JSON, vì không ghi chú được và dễ sai dấu phẩy. YAML, vì sai thụt dòng là sai nghĩa, và giờ như `06:00` có thể bị hiểu thành số. DB, vì chưa cần.
