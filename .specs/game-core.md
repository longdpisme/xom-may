# Game Core

## Goals

Cơ chế sinh học và đồ ăn chạy được, chưa cần hình, để An thử xem luật có đúng không. File này là luật chơi. Các phần khác:

- [server.md](server.md): `npm run dev`, mở thế giới, đọc cấu hình, lưu.
- [cli.md](cli.md): lệnh `game`, xem và điều khiển thế giới đang chạy.
- [body.md](body.md): mỡ, cơ, máu, tập, giờ ngủ, xỉu, chết. Mở rộng bộ máy sức khỏe ở đây.

### In scope

**Thời gian**

- Thời gian trôi theo tick. Không hành động nào của nhân vật làm thời gian trôi, kể cả ngủ.
- Game có đồng hồ riêng, hiện số ngày, giờ phút, ban ngày hay ban đêm, như `Day 3, 14:05, daytime`. Đồng hồ để hiện ngày đêm. Chỉ khung giờ ngủ ở [body.md](body.md) dùng tới nó.
- Mặc định một ngày trong game dài 48 phút thật. Thế giới mới bắt đầu ở `Day 1, 06:00`. Ban ngày từ 06:00, ban đêm từ 18:00.
- Trong spec này, giây, phút, giờ là thời gian thật ở tốc độ bình thường. Giờ của game thì ghi rõ "trong game".
- Mỗi tick làm theo thứ tự: đồng hồ game, chỉ số và vết thương, sống hay chết, hết hơi, quá yếu hay quá mệt, xỉu hay tỉnh, vóc dáng. Lệnh của nhân vật chạy giữa hai tick.
- Chờ một lần dài hay chia thành nhiều lần ngắn thì kết quả y hệt, kể cả sự kiện.

**Lệnh để thử**

- Chỉ dành cho người làm game. Người chơi không có. Server cho người chơi sau này không nhận các lệnh này.
  - Tốc độ: cho thế giới chạy nhanh gấp 1 đến 3600 lần, số nguyên. Có tác dụng ngay, tắt thế giới thì quên, lần sau lấy lại theo cấu hình.
  - Dừng và chạy tiếp. Đang dừng thì thời gian đứng yên, lệnh khác vẫn dùng được, kể cả lệnh chờ. Dừng lúc đang dừng, hay chạy tiếp lúc đang chạy, thì báo lỗi. Mở thế giới thì luôn đang chạy.
  - Chờ: thế giới nhảy ngay qua một đoạn, không phải đợi thật. Nhận số nguyên giây, phút hoặc giờ, mỗi lần từ 1 giây đến 24 giờ.
  - Đặt chỉ số: đặt thẳng một chỉ số thành số nguyên trong khoảng của nó, mặc định 0 đến 100. Phần đang chờ ngấm giữ nguyên.
  - Làm lại: một nhân vật về như lúc đầu, bỏ hết phần chờ ngấm. Đồng hồ game và nhân vật khác giữ nguyên.

**Nhân vật**

- Một thế giới có nhiều nhân vật, tối đa 20. Thế giới chưa có ai thì tự tạo nhân vật chính theo cấu hình.
- Tạo bằng tên. Cắt khoảng trắng hai đầu, chuẩn hóa Unicode NFC, rồi mới đếm: 2 đến 16 ký tự. Chỉ gồm chữ, số và dấu cách đơn ở giữa.
- Trùng tên thì báo lỗi. So tên không phân biệt hoa thường, có phân biệt dấu: "Mận" trùng "mận", không trùng "Man".
- Người tạo chỉ nhập tên. Hệ thống tự cấp một id: số nguyên 1, 2, 3 theo thứ tự tạo, không đổi, không dùng lại. Lệnh và giao diện gọi nhân vật bằng id. Sau này giao diện vẽ hình theo id, Game Core không giữ hình.
- Lúc đầu: đứng yên, no, khát, sức đều 80, hơi 100.
- Nhân vật luôn ở một trong năm hoạt động: đứng, đi bộ, chạy, tập, ngủ. Luật của tập, và khi xỉu hay chết, ở [body.md](body.md). Đổi bằng lệnh và giữ tới khi đổi lại. Không có lệnh cho từng bước chân.

```mermaid
stateDiagram-v2
  state "Thức" as awake {
    state "Đứng" as stand
    state "Đi bộ" as walk
    state "Chạy" as run
    state "Tập" as train
    stand --> walk: đi bộ
    stand --> train: tập
    walk --> train: tập
    run --> train: tập
    train --> stand: đứng, hoặc hết hơi
    train --> walk: đi bộ, hoặc quá yếu
    train --> run: chạy
    stand --> run: chạy
    walk --> stand: đứng
    walk --> run: chạy
    run --> stand: đứng
    run --> walk: đi bộ, hết hơi, hoặc quá yếu
  }
  state "Ngủ" as sleep
  [*] --> stand
  awake --> sleep: ngủ
  sleep --> stand: dậy
```

- Đang ngủ thì chỉ dậy được, trừ các lệnh để thử thì lúc nào cũng dùng được. Dùng món, đứng, đi bộ, chạy, tập, ngủ, băng lúc đó đều báo lỗi. Đang thức mà dậy thì báo lỗi.
- Đang đứng mà đứng, đang đi bộ mà đi bộ, đang chạy mà chạy thì vẫn được, không đổi gì, không có sự kiện.
- Lệnh sai hoặc không làm được: báo lý do, không gì thay đổi.

**Sức khỏe**

- Bộ máy sức khỏe là phần riêng trong Game Core, giữ mọi chỉ số. Nó chỉ nhận bốn loại tin: nhân vật đang làm gì, vừa dùng món gì, giờ trong game, và vết thương, băng bó, cứu.
- Chỉ bộ máy sức khỏe được đổi chỉ số, luôn bằng cách cộng trừ từ mức đang có. Chỉ có bốn ngoại lệ được đặt thẳng: lúc tạo nhân vật, lúc hồi sinh, lệnh đặt chỉ số và lệnh làm lại.
- Bốn chỉ số no, khát, sức, hơi, từ 0 đến 100, cao là tốt. Khoảng, mức lúc đầu, tốc độ gốc và mốc của mọi chỉ số chỉnh được, xem [stats.md](stats.md). Mỗi chỉ số có một thanh. Mỡ, cơ, máu ở [body.md](body.md). Nhịp tim, thân nhiệt, độ sạch, rượu, độc ở [health.md](health.md). Hơi là sức chạy trước mắt, lên xuống nhanh.
- Mọi chỉ số của mọi nhân vật đổi cùng lúc, ở mỗi tick. 
- Tốc độ gốc của bản này, tính ra điểm mỗi phút. Cơ thể từng người làm nó nhanh hay chậm hơn, xem [body.md](body.md):

| Chỉ số | Đứng | Đi bộ | Chạy | Ngủ |
| --- | --- | --- | --- | --- |
| No | -0,25 | -0,25 | -0,5 | -0,25 |
| Khát | -0,5 | -0,5 | -1 | -0,5 |
| Sức | -0,9 | -0,9 | -1,8 | +3 |
| Hơi | +30 | -3 | -60 | +30 |

- Ngủ là hồi dần: sức nhích lên ở từng tick, dậy lúc nào thì giữ mức lúc đó. Không có chuyện ngủ dậy là đầy. Vài món như cà phê cũng cho chút sức, cũng ngấm dần.
- Hơi về 0 khi đang chạy thì tự chuyển sang đi bộ. Hơi 0 thì không chạy được, báo lỗi. Kể cả lúc đang chạy mà hơi vừa bị đặt về 0.
- Ăn uống là ngấm dần, như tiêu hóa. Dùng một món thì điểm của món vào phần chờ ngấm, rồi mỗi tick ngấm một ít, đều nhau, hết trong số phút ghi ở món đó.
- Dùng nhiều món thì các món ngấm cùng lúc, mỗi món theo tốc độ của nó.
- Đang ngấm thì chỉ số vẫn giảm như thường, thanh đổi theo số chênh lệch. Đang ngủ vẫn ngấm.
- Trong một tick, phần ngấm vào và phần giảm đi gộp thành một số, cộng vào chỉ số, rồi mới chặn ở 0 và 100 một lần. Đã 100 mà vẫn còn đồ đang ngấm thì phần no dư thành mỡ, phần nước và sức dư mất đi.
- No, khát, sức bằng 0 thì hiện lần lượt `hungry`, `thirsty`, `exhausted`. No và khát bằng 0 không chặn việc gì, nhưng nhịn quá lâu thì xỉu rồi chết, xem [body.md](body.md). Sức thấp thì hồi hơi chậm, bằng 0 thì không chạy, không tập được, xem [stats.md#in-scope](stats.md#in-scope).

**Sự kiện**

| Sự kiện | Khi nào |
| --- | --- |
| Tạo nhân vật | Có nhân vật mới, kể cả nhân vật chính tự tạo |
| Dùng món | Ăn hoặc uống được một món, bắt đầu ngấm |
| Ngấm hết | Một món đã ngấm xong |
| Đổi hoạt động | Dùng lệnh đứng, đi bộ, chạy, ngủ, dậy và hoạt động có đổi |
| Quá mệt | Đang chạy hay tập mà sức về 0, tự chuyển sang đi bộ |
| Hết hơi | Đang chạy mà hơi về 0, tự chuyển sang đi bộ. Đặt hơi thành 0 lúc đang chạy thì tính ở tick tới |
| Chạm 0 | No, khát hoặc sức đang trên 0 mà về 0, kể cả do lệnh đặt chỉ số |
| Đặt chỉ số, làm lại | Dùng lệnh để thử |
| Vết thương, xỉu, chết, vóc dáng, giờ ngủ | Xem [body.md](body.md) |
| Bắt đầu, hết say, đau bụng, nóng quá, lạnh, hôi | Xem [health.md](health.md) |

**Đồ ăn, đồ uống**

- Ăn và uống là một việc: dùng món. Món cộng gì, ngấm nhanh hay chậm là do file cấu hình món.
- Mỗi món có:
  - Mã: tiếng Anh, chữ thường, số và gạch dưới, như `draft_beer`. Tên: tiếng Việt. Không trùng nhau.
  - Tên.
  - Loại chính: một mã bất kỳ, như `food`, `drink`, `bag`, `tool`, để xếp nhóm.
  - Khối lượng tính bằng kg, thể tích tính bằng lít, độ bền tối đa. Hình và khối lượng dùng ở [items.md](items.md), thể tích và độ bền chỉ để xem.
  - Không, một hay nhiều tính năng. Đựng được: xem [items.md](items.md). Ăn uống được, gồm:
    - Cách dùng: `eat` hoặc `drink`. Giao diện sau này chọn động tác theo nó, luật thì như nhau.
    - Các tác động lên chỉ số, ít nhất một. Tăng hay giảm đều được, có lợi hay có hại đều được. Các kiểu ở [health.md#in-scope](health.md#in-scope).
    - Số phút ngấm hết, số nguyên từ 1 đến 120.
- Phải có món trong tay, trong túi hay dưới đất gần đó mới dùng được, dùng xong là hết: xem [items.md](items.md). Nguồn đồ là feature riêng sau này.
- Một chỉ số coi là đã đủ khi số trên thanh cộng số còn chờ ngấm từ 100 trở lên. Cộng hai số đang hiện, đã làm tròn lên, để người chơi tự tính được.
- No, khát, sức, rượu: mọi chỉ số trong bốn cái này mà món làm tăng đều đã đủ thì không dùng được, báo lỗi. Còn ít nhất một cái chưa đủ thì dùng được.
- Có sẵn 32 món ăn uống. Món mặn ngọt thường ngày ở dưới, tác động đầy đủ của mọi món ở [item_effects.csv](../data/items/item_effects.csv), món có hại có lợi ở [health.md#in-scope](health.md#in-scope):

| Món | Mã | No | Khát | Sức | Ngấm hết trong |
| --- | --- | --- | --- | --- | --- |
| Phở bò | `pho` | 40 | 10 | 0 | 20 phút |
| Bún chả | `grilled_pork_noodles` | 40 | 0 | 0 | 18 phút |
| Cơm tấm | `broken_rice` | 45 | 0 | 0 | 20 phút |
| Bánh mì | `banh_mi` | 30 | 0 | 0 | 15 phút |
| Xôi | `sticky_rice` | 25 | 0 | 0 | 12 phút |
| Mì gói | `instant_noodles` | 25 | 10 | 0 | 10 phút |
| Trứng vịt lộn | `balut` | 15 | 0 | 0 | 10 phút |
| Chè đậu | `sweet_bean_soup` | 15 | 10 | 3 | 10 phút |
| Chuối | `banana` | 10 | 3 | 2 | 8 phút |
| Nước lọc | `water` | 0 | 30 | 0 | 5 phút |
| Trà đá | `iced_tea` | 0 | 25 | 0 | 5 phút |
| Sữa đậu nành | `soy_milk` | 10 | 30 | 0 | 10 phút |
| Nước mía | `sugarcane_juice` | 5 | 25 | 3 | 6 phút |
| Sinh tố bơ | `avocado_smoothie` | 15 | 15 | 3 | 10 phút |
| Cà phê sữa | `milk_coffee` | 0 | 15 | 10 | 10 phút |

**Trạng thái**

- Cùng trạng thái, cùng chuỗi lệnh thì cùng kết quả. Không có gì ngẫu nhiên.
- Game Core chỉ đổi trạng thái ra dữ liệu và ngược lại. Đọc ghi file là việc của server.

### Out of scope

- Thành phố: đồ vật, lời nói, chữ viết, thoát game. Luật chung nằm ở [foundation.md#in-scope](foundation.md#in-scope).
- Chơi qua mạng, chat. Bản này server chỉ nhận lệnh từ chính máy đang chạy.
- Đồng hồ sinh học, vóc dáng, tập gym, máu: [body.md](body.md).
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
- [x] Khi đặt 20 tick mỗi giây, no 50 và ăn phở, thì sau 20 phút các chỉ số và đồng hồ y như khi đặt 1 tick mỗi giây. Lúc cơ thể đang đổi thì lệch chút ít, xem [body.md](body.md).

**Lệnh để thử**

- [x] Khi đang chạy tốc độ 1 mà đặt 60, thì từ đó mỗi giây thật trôi 60 giây. Đặt 0 hoặc 3601 thì báo lỗi, tốc độ cũ giữ nguyên. Mở lại thế giới thì tốc độ về theo cấu hình.
- [x] Khi dừng, thì đồng hồ và chỉ số đứng yên. Chờ 20 phút lúc đó thì vẫn trôi đúng 20 phút. Chạy tiếp thì trôi như cũ.
- [x] Khi đặt khát thành 5, thì khát là 5, chỉ số khác không đổi. Đặt 101, -1 hoặc 2,5 thì báo lỗi.
- [x] Khi đang ngủ và còn ngấm đồ ăn mà làm lại, thì đang đứng yên, no, khát, sức đều 80, hơi 100, không còn gì chờ ngấm, đồng hồ game không đổi.
- [x] Khi đặt khát thành 1 rồi chờ 2 phút, thì có đúng một sự kiện chạm 0. Chờ thêm thì không có nữa. Khi đặt khát từ 5 thành 0, thì có một sự kiện đặt chỉ số rồi một sự kiện chạm 0.
- [x] Khi đang chạy mà đặt hơi thành 0, thì sau một tick đang đi bộ và có một sự kiện hết hơi.
- [x] Khi đang chạy, đặt hơi thành 0 rồi gõ chạy trước tick tới, thì báo lỗi.
- [x] Khi dừng lúc đang dừng, hoặc chạy tiếp lúc đang chạy, thì báo lỗi.

**Nhân vật**

- [x] Khi mở thế giới mới, thì có đúng một nhân vật là "Na", id 1, đang đứng yên, no, khát, sức đều 80, hơi 100.
- [x] Khi tạo "Mận", "Man", "Bà Tư" và "Đạt", thì id lần lượt là 2, 3, 4, 5. Khi tạo thêm "mận", kể cả gõ bằng Unicode NFD, thì báo lỗi trùng tên và không thêm ai.
- [x] Khi tên có 1 hoặc 17 ký tự, hoặc có ký tự lạ như "@", thì báo lỗi. Khi tên có 2 hoặc 16 ký tự, thì được. Khi đã có 20 nhân vật mà tạo thêm, thì báo lỗi.
- [x] Khi tạo Mận sau Na 1 phút, thì sau 59 giây nữa khát của cả hai là 80. Thêm 1 giây thì Na 79, Mận vẫn 80.
- [x] Khi thử từng lệnh ở từng hoạt động, thì đúng như luật ở phần Nhân vật. Lệnh bị lỗi không làm gì thay đổi.
- [x] Khi đang đứng mà gõ lệnh đứng, thì không báo lỗi, không đổi gì và không có sự kiện. Đi bộ và chạy cũng vậy.
- [x] Khi đang chạy mà ngủ rồi dậy, thì đang đứng yên.

**Sức khỏe**

- [x] Khi chạy test cho bộ máy sức khỏe mà không tạo thế giới, thì vẫn chạy được. Khi nó import phần khác của Game Core, thì CI báo lỗi.
- [x] Khi chờ 20 phút từ lúc mới tạo, thì no 75, khát 70, sức 62.
- [x] Khi sức 50 mà ngủ, thì sau 2 phút là 56, sau 4 phút là 62. Dậy lúc đó thì sức là 62.
- [x] Khi sức 100 mà đứng từ 06:00 rồi chờ 60 phút, thì sức 39, no giảm 15, khát giảm 30. 60 phút là 30 giờ trong game, có 16 phút nằm trong khung giờ ngủ: 16 x 1,35 + 44 x 0,9 = 61,2.
- [x] Khi sức 50 mà ngủ 10 phút ngoài khung giờ ngủ, thì sức 80, no giảm 2,5, khát giảm 5.
- [x] Khi ngủ rồi dậy ngay, thì không chỉ số nào đổi.
- [x] Khi sức 100 mà ngủ rồi chờ 60 phút, thì sức vẫn 100.
- [x] Khi vừa tạo mà chạy 60 giây, thì hơi 40, khát 79. Đứng lại 60 giây thì hơi 70.
- [x] Khi vừa tạo mà chạy 99 giây, thì hơi 1, vẫn đang chạy. Thêm 1 giây thì hơi 0, đang đi bộ, có sự kiện hết hơi. Chạy lúc đó thì báo lỗi.
- [x] Khi vừa tạo mà đi bộ 20 giây, thì hơi 99.
- [x] Khi no, khát bằng 0, thì hiện `hungry`, `thirsty` và vẫn dùng món, ngủ, chạy được.

**Đồ ăn, đồ uống**

- [x] Khi no 75 mà ăn bánh mì, thì no vẫn 75 và hiện còn ngấm 30. Sau 5 phút, no là 84. Sau 15 phút, no là 100 và không còn gì chờ ngấm.
- [x] Khi khát 20 mà uống trà đá, thì khát vẫn 20. Sau 1 phút là 25. Sau 5 phút là 43, vì vừa ngấm vừa khát tiếp, và không còn gì chờ ngấm.
- [x] Khi no 50, khát 50 mà dùng sữa đậu nành, thì sau 10 phút no là 58, khát là 75.
- [x] Khi no 20 mà ăn bánh mì và phở cùng lúc, thì sau 15 phút bánh mì ngấm hết, phở còn ngấm 10, no là 77.
- [x] Khi no 75 mà ăn bánh mì rồi ăn phở ngay, thì báo lỗi, vì 75 cộng 30 đã quá 100. Khi uống nước lọc lúc đó mà khát 70, thì được. Khi no 100, khát 50 mà dùng sữa đậu nành, thì được.
- [x] Khi đang ngấm đồ ăn mà ngủ, thì vẫn ngấm.
- [x] Khi món 1 điểm ngấm trong 120 phút, hoặc món 10 điểm ngấm trong 7 phút, thì ngấm hết đúng ở phút 120 và phút 7, không sớm hơn, tổng ngấm vào đúng bằng điểm của món.

## Solution

### Approach

**Thư mục**

```text
core/src/health/      Bộ máy sức khỏe: chỉ số, tiêu hóa. Không import gì ngoài thư mục này.
core/src/stats/       Kiểm bảng chỉ số.
core/src/time/        Đồng hồ, ngày đêm.
core/src/items/       Món là gì, kiểm danh sách món.
core/src/characters/  Một nhân vật: tên, hành động, tick, sự kiện, kiểm dữ liệu đọc lên.
core/src/world/       Cả thế giới: danh sách nhân vật, tạo nhân vật, chuyển lệnh tới đúng người, chạy tick, cài đặt.
core/src/shared/      Hàm kiểm dữ liệu và `unreachable`, phần nào cũng dùng được trừ `health`.
```

- Mỗi thư mục là một lĩnh vực. Lĩnh vực mới, như túi đồ, là một thư mục mới, tạo khi làm tới.
- Việc của một người thì ở `characters`. Việc của nhiều người, hoặc cần đồng hồ, thì ở `world`.
- Chỉ `world` được ghép mọi lĩnh vực với nhau. `time`, `items`, `stats` chỉ được dùng `health` và `shared`. `characters` dùng thêm `items`, vì một người ăn món.
- Phần này gọi phần kia qua `index.ts`, không gọi thẳng file bên trong.

**Dữ liệu**

```mermaid
classDiagram
  class World {
    time: số phần 1/20 giây đã trôi
    characters: theo thứ tự tạo
  }
  class Character {
    id: số nguyên, tự cấp
    name: tên
    height: cm, không đổi
    activity: stand, walk, run, sleep, train
    life: alive, dead
    body: Body
  }
  class Body {
    mỗi mã chỉ số: số phần, trong khoảng của chỉ số đó
    injuries, reviving, dry, rhythm: xem body.md
    racing: xem health.md
  }
  class Meal {
    item: mã món
    effects: các tác động lúc ăn, xem health.md
    duration, elapsed: thời gian ngấm và đã ngấm, đếm bằng 1/20 giây
  }
  World "1" --> "*" Character
  Character --> Body
  Body "1" --> "*" Meal
```

- Một điểm là 14400000 phần. Chỉ cộng trừ số phần nguyên.
- Thời gian đếm bằng phần 1/20 giây. Một tick dài 20 chia `tick_rate` phần đó. Đổi `tick_rate` thì file lưu cũ vẫn đúng.
- Đồng hồ game tính từ `time` và cài đặt: phút trong game = giờ bắt đầu + `time` x 24 chia (20 x `day_length`), bỏ phần lẻ. Không lưu riêng. Đổi bất kỳ mục nào trong `[clock]` với file lưu cũ thì ngày, giờ, ngày đêm tính lại hết theo cài đặt mới.
- Phần đã ngấm = tổng số phần × `elapsed` / `duration`, chia nguyên, bỏ lẻ. Một tick ngấm phần đã ngấm sau tick trừ phần đã ngấm trước tick. Không lưu tốc độ làm tròn, nên món nào cũng ngấm hết đúng số phút, chia tick kiểu nào cũng ra một kết quả. Các tác động và `duration` lưu kèm món đang ngấm, nên sửa file cấu hình không đổi món đã ăn.

**Hàm của `core`**

| Hàm | Việc |
| --- | --- |
| `createWorld()` | Thế giới mới |
| `parseSettings(data)` | Kiểm cài đặt server đã đọc từ file. Trả dữ liệu, hoặc lỗi kèm chỗ sai |
| `parseItems(tables)` | Nhận các dòng của từng bảng, như `items`, `consumables`, `item_effects`, kiểm rồi ghép tính năng vào món. Trả danh sách món, hoặc lỗi kèm bảng, dòng, cột. Dạng của món ở [database.md](database.md) |
| `parseStats(tables)` | Như `parseItems`, cho hai bảng `stats` và `thresholds`. Xem [stats.md](stats.md) |
| `parseRatings(tables)` | Như trên, cho bảng `ratings`. Xem [health.md](health.md) |
| `clock(world, settings)` | Ngày, giờ phút, ban ngày hay ban đêm |
| `apply(world, rules, command)` | `rules` là danh sách món, bảng chỉ số, chỉ số thẻ và cài đặt. Chạy một lệnh, gồm cả tạo nhân vật. Trả thế giới mới và sự kiện, hoặc mã lỗi |
| `advance(world, rules, ticks)` | Chạy tick. Trả thế giới mới và sự kiện |
| `decode(data, stats)` | Nhận dữ liệu đọc từ file lưu, kiểm từng trường, trả thế giới hoặc chỗ sai. Cách lưu ở [database.md](database.md) |

- `core` không đọc file, không biết TOML hay CSV. Server đọc file, đổi ra dữ liệu, rồi đưa `core` kiểm.
- Không hàm nào sửa thế giới cũ hay ném lỗi khi lệnh sai. Lỗi là một nhánh của kết quả.
- Lệnh, sự kiện, lỗi và kết quả đều là union theo `kind`. Loại không kèm dữ liệu, như hoạt động, là union các chuỗi. Mã món là chuỗi, vì danh sách món nằm ngoài code.
- `core` không có `class`.

Mẫu viết, áp dụng cho mọi union:

```ts
type CharacterCommand =
	| { kind: "use"; item: string }
	| { kind: "move"; to: "stand" | "walk" | "run" | "train" }
	| { kind: "sleep" }
	| { kind: "wake" }
	| { kind: "set"; stat: StatCode; points: number }
	| { kind: "reset" };

function actAwake(character: Character, items: Items, command: CharacterCommand): Result {
	switch (command.kind) {
		case "use":
			return useItem(character, items, command.item);
		case "move":
			return move(character, command.to);
		case "sleep":
			return ok({ ...character, activity: "sleep" });
		case "wake":
			return fail("already-awake");
		case "set":
		case "reset":
			return actDev(character, command);
		default:
			return unreachable(command); // param type is never: a missed kind fails type check
	}
}
```

**Bộ máy sức khỏe**

| Hàm | Việc |
| --- | --- |
| `newBody(stats)` | Cơ thể lúc đầu, không có gì chờ ngấm |
| `setStat(body, stat, points, stats)` | Đặt thẳng một chỉ số, cho lệnh để thử |
| `addMeal(body, item, stats)` | Thêm món vào phần chờ ngấm, hoặc báo đã đủ |
| `step(body, moment, units, stats)` | Chạy một tick dài `units` phần 1/20 giây: ngấm, cộng trừ, rồi chặn trong khoảng của từng chỉ số. `moment` là hoạt động, phút trong game, có đang được cứu không |
| `gauges(body, moment, units, stats)` | Cho từng chỉ số đang bật: tên, khoảng, số trên thanh, chiều, số chính xác, tốc độ, số còn chờ ngấm |

Tốc độ gốc nằm ở [stats.csv](../data/stats/stats.csv), viết bằng điểm mỗi phút. Phần trăm của từng người nhân vào đó, rồi mới đổi ra số phần nguyên mỗi 1/20 giây.

- `advance` lặp từng tick. Không nhân gộp nhiều tick, vì hoạt động đổi giữa chừng khi hết hơi, và chặn sát 0 hay 100 sẽ ra kết quả khác.

**Kiểm tra**

- Mỗi tiêu chí ở trên, ở [cli.md](cli.md) và [server.md](server.md) có ít nhất một test, tên test chép ý của tiêu chí. Luật chơi test ở `core`. Hai tiến trình, chữ in ra và file lưu test bằng server và CLI thật trong cùng máy, cổng tự chọn, nhịp truyền vào từ test chứ không chờ đồng hồ thật.
- Có test so chờ một lần 600 tick với 600 lần một tick, khi chỉ số sát 0, và khi sát 100 mà còn đồ đang ngấm. Kết quả phải y hệt.
- Ranh giới kiểm bằng một test quét mã nguồn, chạy trong CI:
  - File trong [core/src/](../core/src/) chỉ được import đường dẫn tương đối nằm trong thư mục đó. Import gói ngoài, `node:`, `../../cli` hay `../../server` là lỗi.
  - File trong [core/src/health/](../core/src/health/) chỉ được import trong thư mục đó.
  - Các thư mục khác chỉ được import đúng những phần đã cho phép, qua `index.ts`. Bảng cho phép nằm ở [parts.test.ts](../e2e/parts.test.ts). Thêm thư mục mà không khai trong bảng là lỗi.
  - Không file nào trong [core/src/](../core/src/) dùng `Date`, `Math.random` hay `import()` động, và không khai báo `class`.
  - Chính test này có các mẫu sai cố ý, mỗi loại một mẫu, và phải bắt được hết.
- Ngoài ra [core/package.json](../core/package.json) không có dependency, và type check của `core` không có kiểu của Node hay trình duyệt.

### Decisions

- **Chia thư mục theo lĩnh vực, như bounded context của DDD.** Why: túi đồ, lời nói, chữ viết sắp vào, mỗi thứ có một chỗ riêng và không dính nhau. Rejected: DDD đầy đủ, có class Entity, Repository và ba tầng thư mục trong từng phần, vì code còn nhỏ, thêm nhiều file mà luật không rõ hơn.
- **Chỉ số lưu bằng số nguyên, 14400000 phần mỗi điểm.** Why: cộng số nguyên không có sai số, nên chờ một lần hay chia nhỏ đều ra y hệt. Số này đủ lớn để 0,5% của tốc độ nhỏ nhất vẫn là số nguyên ở cả 20 tick mỗi giây. Rejected: số thực, vì sai số cộng dồn làm hai cách chờ lệch nhau.
- **Chưa có đồ vật thật và nơi chốn.** Why: An cần kiểm cơ chế sinh học trước. Nơi chốn chờ có bản đồ. Giá phải trả: feature đồ vật sẽ đổi dạng file lưu, phải kèm một bước nâng cấp, xem [database.md](database.md).
- **Một lệnh dùng món, dữ liệu quyết định tác dụng.** Why: thêm món vừa no vừa đỡ khát không phải sửa code. Rejected: hai luật ăn và uống riêng, vì cơ chế giống nhau.
- **Id nhân vật là số tự cấp.** Why: An chốt. Không trùng, gõ ngắn, đổi tên sau này không ảnh hưởng. Rejected: người chơi tự gõ id, vì dễ trùng và dễ sai. Id sinh từ tên, như `ba-tu`, vì dài và dính vào tên.
- **Trả thế giới mới, không sửa cái cũ.** Why: lệnh lỗi chắc chắn không làm đổi gì, và test dễ so sánh. Rejected: sửa tại chỗ, nhanh hơn nhưng lỗi giữa chừng để lại trạng thái dở. Xem lại khi có số đo thật với nhiều người.
