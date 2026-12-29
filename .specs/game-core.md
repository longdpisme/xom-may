# Game Core

## Goals

Luật chơi chạy được mà chưa cần hình, để An thử trước khi làm client. Cần hai terminal:

- Terminal 1: `npm run dev` đọc cấu hình, mở thế giới và cho thế giới tự chạy.
- Terminal 2: gõ từng lệnh CLI vào thế giới đang chạy. Xem giờ trong game, theo dõi chỉ số cơ thể, cho nhân vật ăn, uống, chạy, ngủ, vào phòng, thoát, lục đồ.

CLI là lệnh thường: gõ một lệnh, in chữ, xong. Không phải TUI, không chiếm màn hình. Nó là công cụ thử cho người làm game. Người chơi sau này vào game bằng client.

### In scope

**Thế giới và thời gian**

- Một thế giới, gọi là thành phố. Mọi nhân vật ở chung.
- Thời gian trôi chung cho cả thành phố theo tick. Một tick là một giây thật. Không hành động nào của nhân vật làm thời gian trôi, kể cả ngủ.
- Game có đồng hồ riêng. Mặc định một ngày trong game dài 48 phút thật, tức 2 tick là 1 phút trong game. Đồng hồ để hiện ngày đêm, không quyết định tốc độ của chỉ số.
- Đồng hồ hiện số ngày, giờ phút, và ban ngày hay ban đêm, như `Ngày 3, 14:05, ban ngày`. Mặc định thế giới mới bắt đầu ở `Ngày 1, 06:00`, ban ngày từ 06:00, ban đêm từ 18:00.
- Trong spec này, giây, phút, giờ là thời gian thật. Giờ của game thì ghi rõ "trong game".
- Game Core không đọc đồng hồ thật. Bên gọi bảo chạy bao nhiêu tick, từ 1 trở lên, không có mức tối đa. Bình thường là mỗi giây thật một tick.
- Mỗi tick làm theo thứ tự: đồng hồ game, chỉ số, hết hơi, xe cấp cứu. Lệnh của nhân vật chạy giữa hai tick.
- Để thử nhanh có hai cách. Người chơi không có:
  - Cấu hình số tick mỗi giây thật, từ 1 đến 3600.
  - Lệnh chờ: tua ngay một đoạn, nhận giây, phút hoặc giờ, mỗi lần từ 1 giây đến 24 giờ. Tính theo tốc độ bình thường: 1 giây là 1 tick, dù cấu hình đang chạy nhanh hơn. Vậy mỗi lần tối đa 86400 tick.
- Chờ một lần dài hay chia thành nhiều lần ngắn thì kết quả y hệt, kể cả sự kiện.

**Cấu hình**

- Có hai file cấu hình, tách khỏi code: cài đặt thế giới và danh sách món. Đọc lúc chạy `npm run dev`, sửa thì chạy lại mới có tác dụng.
- Cài đặt thế giới gồm:
  - Một ngày trong game dài bao nhiêu phút thật, số nguyên từ 1 đến 1440.
  - Giờ bắt đầu của thế giới mới.
  - Giờ bắt đầu ban ngày, giờ bắt đầu ban đêm. Ban ngày phải trước ban đêm.
  - Số tick mỗi giây thật.
  - Tên nhân vật chính, theo cùng luật tên ở phần Nhân vật.
- File cấu hình sai thì `npm run dev` báo lỗi kèm chỗ sai, không mở thế giới, không đụng file lưu.

**Nhân vật**

- Nhân vật chính tự có khi thế giới chưa có ai tên đó. Lệnh CLI không ghi tên thì là cho nhân vật chính.
- Tạo thêm nhân vật khác được, để thử hai người. Lệnh cho người khác thì ghi kèm biệt danh.
- Tạo bằng biệt danh. Cắt khoảng trắng hai đầu, chuẩn hóa Unicode NFC, rồi mới đếm: 2 đến 16 ký tự. Chỉ gồm chữ, số và dấu cách đơn ở giữa.
- Trùng tên trong thành phố thì báo lỗi. So tên không phân biệt hoa thường, có phân biệt dấu: "Mận" trùng "mận", không trùng "Man".
- Lúc mới tạo: đang thức, đứng yên, ở nhà. No, khát, sức đều 80, hơi 100. Túi có mỗi món một phần.
- Biệt danh không có trong thành phố thì báo lỗi. So tên như lúc tạo: gõ "mận" cũng ra "Mận".

**Sức khỏe**

- Bộ máy sức khỏe là phần riêng trong Game Core, giữ mọi chỉ số. Nó chỉ nhận hai loại tin: nhân vật đang làm gì, và vừa ăn hay uống bao nhiêu điểm. Nó không biết phòng, túi đồ, lục soát.
- Chỉ bộ máy sức khỏe được đổi chỉ số, luôn bằng cách cộng trừ từ mức đang có. Trừ lúc tạo nhân vật, không lệnh nào đặt thẳng chỉ số thành một mức.
- Bốn chỉ số no, khát, sức, hơi, từ 0 đến 100, cao là tốt. Mỗi chỉ số có một thanh. Hơi là sức chạy trước mắt, lên xuống nhanh.
- Mọi chỉ số của mọi nhân vật đổi cùng lúc, ở mỗi tick. Không chỉ số nào có đồng hồ riêng.
- Mỗi chỉ số tính độc lập. No về 0 không làm khát hay sức giảm nhanh hơn.
- Mỗi điểm chia thành 7200 phần. Game Core chỉ cộng trừ số phần nguyên, không dùng số lẻ. Mỗi tick đổi bao nhiêu tùy nhân vật đang làm gì. Bản này có sáu tình huống, và tốc độ giống nhau cho mọi người. Số phần đổi mỗi tick:

| Chỉ số | Đứng | Đi bộ | Chạy | Ngủ | Ngủ, đã thoát | Xỉu, nằm viện |
| --- | --- | --- | --- | --- | --- | --- |
| No | -30 | -30 | -60 | -30 | 0 | 0 |
| Khát | -60 | -60 | -120 | -60 | 0 | 0 |
| Sức | -30 | -30 | -60 | +60 | +60 | 0 |
| Hơi | +3600 | -360 | -7200 | +3600 | 0 | 0 |

- Đổi ra điểm:
  - Đứng hay đi bộ: no và sức giảm 1 điểm mỗi 4 phút, khát 1 điểm mỗi 2 phút. Chạy thì nhanh gấp đôi.
  - Ngủ: sức tăng 1 điểm mỗi 2 phút.
  - Hơi: chạy tốn 1 điểm mỗi giây, đi bộ 1 điểm mỗi 20 giây, đứng yên hay ngủ hồi 1 điểm mỗi 2 giây.
- Đứng, đi bộ, chạy là kiểu đi, đổi bằng lệnh và giữ tới khi đổi lại, kể cả khi vào phòng khác. Ngủ rồi dậy, hay thoát rồi vào lại, thì đứng yên. Không có lệnh cho từng bước chân.
- Hơi về 0 khi đang chạy thì tự chuyển sang đi bộ. Hơi 0 thì không chạy được, báo lỗi.
- Ngủ là hồi dần: sức nhích lên ở từng tick, dậy lúc nào thì giữ mức lúc đó. Không có chuyện ngủ dậy là đầy.
- Ăn uống là ngấm dần, như tiêu hóa. Đồ ăn, đồ uống vào phần chờ ngấm, rồi mỗi tick ngấm một ít:
  - Đồ ăn: 240 phần mỗi tick, tức 1 điểm no mỗi 30 giây.
  - Đồ uống: 720 phần mỗi tick, tức 1 điểm khát mỗi 10 giây.
  - Ăn thêm hay uống thêm thì phần chờ ngấm cộng dồn, tốc độ ngấm không đổi. Đồ ăn và đồ uống ngấm riêng.
  - Đang ngấm thì chỉ số vẫn giảm như thường, thanh đổi theo số chênh lệch. Đang ngủ vẫn ngấm. Đã thoát thì ngừng ngấm tới khi vào lại.
- Trong một tick, phần ngấm vào và phần giảm đi gộp thành một số, cộng vào chỉ số, rồi mới chặn ở 0 và 100 một lần. Đã 100 mà vẫn còn đồ đang ngấm thì phần dư mất đi. Sau này phần dư thành mỡ, làm ở feature cơ thể.
- Thanh hiện số điểm làm tròn lên, và chiều đang tăng, giảm hay đứng yên. Đứng yên là khi tick tới không làm chỉ số đổi, vì đã chạm 0 hoặc 100. Còn đồ đang ngấm thì hiện thêm số điểm còn chờ, làm tròn lên.
- CLI vẽ thanh bằng chữ, 20 ô, mỗi ô 5 điểm, ô lẻ làm tròn lên. Ví dụ: `Khát [##############......] 70 giảm`, `No [###############.....] 75 tăng, còn ngấm 30`.
- Theo dõi: CLI in thêm một dòng mỗi giây thật, tới khi bấm Ctrl+C. Không vẽ lại màn hình. Có hai lệnh:
  - Theo dõi giờ: đồng hồ game, ban ngày hay ban đêm.
  - Theo dõi cơ thể: đồng hồ game, trạng thái, kiểu đi, và cho từng chỉ số là số điểm tới 2 số lẻ, số phần sẽ đổi ở tick tới, số điểm còn chờ ngấm. Dùng được cả khi nhân vật đã thoát, để soi luật.
- No, khát hoặc sức bằng 0 thì hiện chữ "mệt". Chỉ để báo, không chặn việc gì. Nhân vật không chết.

**Đồ ăn, đồ uống**

- Danh sách món nằm trong file cấu hình món.
- Mỗi món có mã, tên, loại ăn hay uống, và số điểm hồi, từ 1 đến 100. Mã không trùng nhau.
- CLI có lệnh liệt kê mọi món.
- Món có sẵn lúc đầu:

| Món | Loại | Hồi khi ngấm hết |
| --- | --- | --- |
| Bánh mì | Ăn | 30 no |
| Phở | Ăn | 40 no |
| Xôi | Ăn | 25 no |
| Nước lọc | Uống | 30 khát |
| Trà đá | Uống | 25 khát |
| Sữa đậu nành | Uống | 35 khát |

- Ăn hoặc uống thì túi bớt một phần ngay. Chỉ số tăng dần theo luật ngấm ở phần Sức khỏe.
- Số trên thanh cộng số còn chờ ngấm mà từ 100 trở lên thì không ăn, uống thêm loại đó được, báo lỗi. Cộng hai số đang hiện, đã làm tròn lên, để người chơi tự tính được.
- Bản này chưa có cách kiếm thêm đồ, trừ lấy của người xỉu.

**Phòng**

- Năm phòng:
  - Nhà.
  - Đường phố.
  - Chợ.
  - Ao cá.
  - Cổng bệnh viện.
- Đường phố thông với bốn phòng kia. Chỉ vào được phòng có lối thông với phòng đang đứng.
- Nhà là phòng chung, ai cũng vào được.

**Trạng thái**

```mermaid
stateDiagram-v2
  state "Thức" as awake
  state "Ngủ" as asleep
  state "Đã thoát" as offline {
    state "Ngủ, đã thoát" as away
    state "Xỉu" as fainted
    state "Nằm viện" as hospital
    fainted --> hospital: đủ 300 tick, 5 phút
  }
  [*] --> awake: tạo nhân vật
  awake --> asleep: ngủ, chỉ ở nhà
  asleep --> awake: dậy
  awake --> fainted: thoát
  asleep --> away: thoát
  away --> awake: vào lại, ở nhà
  fainted --> awake: vào lại, tại chỗ
  hospital --> awake: vào lại, ở cổng bệnh viện
```

| Lệnh | Thức | Ngủ | Đã thoát |
| --- | --- | --- | --- |
| Ăn, uống, đổi kiểu đi, vào phòng, lục soát | Được | Lỗi | Lỗi |
| Ngủ | Được, chỉ ở nhà | Lỗi | Lỗi |
| Dậy | Lỗi | Được | Lỗi |
| Xem | Được | Được | Lỗi |
| Thoát | Được | Được | Lỗi |
| Vào lại | Lỗi | Lỗi | Được |

- Xem thấy:
  - Đồng hồ game.
  - Phòng đang đứng và lối đi.
  - Thanh chỉ số và kiểu đi của mình.
  - Túi đồ của mình.
  - Ai ở cùng phòng, và người đó đang thức, ngủ hay xỉu. Ngủ rồi thoát thì vẫn hiện là đang ngủ.
- Lệnh sai hoặc không làm được: báo lý do bằng tiếng Việt, không gì thay đổi.

**Thoát game và bệnh viện**

- Bấm nút thoát hay mất kết nối đều là thoát, luật như nhau. Bên gọi báo cho Game Core. CLI có lệnh giả việc này.
- Đang ngủ ở nhà mà thoát thì an toàn: ngủ tiếp, sức vẫn hồi, không bị lục soát. Nhờ vậy không phải treo máy để ngủ. Mọi trường hợp khác thì xỉu tại chỗ, kể cả ở nhà mà chưa ngủ.
- Xỉu đủ 300 tick, tức 5 phút, thì xe cấp cứu chở vào bệnh viện. Nhân vật không còn trong phòng nào.
- Từ lúc thoát đến lúc vào lại: no, khát, hơi và đồ đang ngấm đứng yên. Sức chỉ hồi nếu thoát lúc đang ngủ, còn lại cũng đứng yên. Thế giới vẫn chạy, biệt danh vẫn được giữ. Vào lại thì đứng yên.

**Lục soát**

- Lục soát được người đang xỉu ở cùng phòng: xem túi, và lấy đồ. Mỗi lệnh lấy một phần của một món, lấy đến khi hết túi.
- Đồ chuyển từ túi người xỉu sang túi người lấy. Chỉ số của người xỉu không đổi.
- Nhiều người cùng lục soát được. Ai lấy trước được trước.
- Vào lại thì được báo ai đã lấy món gì.

**Sự kiện**

Game Core báo ra sự kiện để client vẽ hoạt ảnh:

| Sự kiện | Khi nào |
| --- | --- |
| Xỉu | Thoát mà không ngủ |
| Hết hơi | Đang chạy mà hơi về 0 |
| Bị lấy đồ | Mỗi lần bị lấy một phần |
| Nhập viện | Xe cấp cứu chở đi |
| Xuất viện | Vào lại khi đang nằm viện |
| Tỉnh dậy | Dùng lệnh dậy, hoặc vào lại khi đang ngủ hay đang xỉu |

**Lưu**

- Tắt `npm run dev` thì thế giới dừng, chạy lại thì tiếp từ chỗ cũ. Không tính là nhân vật thoát. Lệnh CLI xong thì nhân vật vẫn ở đó.
- File lưu bị hỏng thì báo lỗi kèm đường dẫn, không ghi đè.
- Chưa có thế giới đang chạy mà gõ CLI thì báo lỗi, nhắc chạy `npm run dev`. Chạy `npm run dev` lần hai cùng cổng thì báo lỗi, không đụng file lưu.
- Cùng trạng thái, cùng chuỗi lệnh thì cùng kết quả. Không có gì ngẫu nhiên.
- Game Core chỉ đổi trạng thái ra dữ liệu và ngược lại. Đọc ghi file là việc của server.

### Out of scope

- Nhiều người chơi qua mạng, chat, DB, phát hiện mất kết nối thật: feature server. Bản này server chỉ nhận lệnh từ chính máy đang chạy.
- Đồng hồ sinh học, vóc dáng, tập gym, tốc độ riêng từng người: feature cơ thể, xem [foundation.md#in-scope](foundation.md#in-scope).
- Tọa độ, đi từng bước trên bản đồ, hình ảnh, hoạt ảnh bác sĩ và xe cấp cứu: feature client.
- Tiền, mua bán, lên cấp, mini game.

### Acceptance criteria

**Thế giới và thời gian**

- [ ] Khi vừa tạo thành phố, thì đồng hồ là `Ngày 1, 06:00, ban ngày`. Chờ 1 giây thì vẫn vậy. Chờ thêm 1 giây thì là `Ngày 1, 06:01`.
- [ ] Khi vừa tạo thành phố mà chờ 24 phút, thì là `Ngày 1, 18:00, ban đêm`. Chờ thêm 12 phút thì là `Ngày 2, 00:00`. Chờ thêm 12 phút thì là `Ngày 2, 06:00`.
- [ ] Khi gõ lệnh chờ 0 giây hoặc 25 giờ trong CLI, thì báo lỗi. Khi bảo thẳng Game Core chạy 172800 tick, thì kết quả y như hai lần chờ 24 giờ.
- [ ] Khi có người vừa xỉu mà chờ 60 phút một lần, hoặc chờ 3600 lần, mỗi lần 1 giây, thì trạng thái và sự kiện y hệt nhau.
- [ ] Khi cấu hình 60 tick mỗi giây và vừa mở thế giới mới, thì sau 2 giây thật đồng hồ là `Ngày 1, 07:00`, khát 79.
- [ ] Khi chạy cùng chuỗi lệnh từ cùng trạng thái, thì kết quả giống hệt nhau.

**Cấu hình và hai terminal**

- [ ] Khi `npm run dev` đang chạy và gõ một lệnh CLI ở terminal khác, thì lệnh tác động vào thế giới đó, in kết quả rồi thoát.
- [ ] Khi đổi một ngày thành 24 phút và ban đêm từ 19:00, rồi mở thế giới mới, thì chờ 13 phút là `Ngày 1, 19:00, ban đêm`.
- [ ] Khi cài đặt sai, như một ngày 0 phút, giờ `25:00` hoặc tên nhân vật chính là "@", thì `npm run dev` báo lỗi nêu đúng mục đó, không mở thế giới, file lưu không đổi.
- [ ] Khi chưa có thế giới chạy mà gõ CLI, thì báo lỗi nhắc chạy `npm run dev`. Khi chạy `npm run dev` lần hai cùng cổng, thì báo lỗi và thế giới đầu vẫn chạy bình thường.
- [ ] Khi theo dõi giờ hoặc cơ thể, thì mỗi giây có thêm một dòng mới, dòng cũ còn nguyên.

**Nhân vật**

- [ ] Khi mở thế giới mới với cài đặt lúc đầu, thì có sẵn nhân vật chính là "Na". Khi gõ lệnh ăn không kèm tên, thì nhân vật chính ăn.
- [ ] Khi tạo "Mận", thì Mận đang thức, đứng yên ở nhà, no, khát, sức đều 80, hơi 100, túi có mỗi món một phần.
- [ ] Khi đã có "Mận" mà tạo "mận", kể cả gõ bằng Unicode NFD, thì báo lỗi trùng tên và không thêm nhân vật. Khi tạo "Man", thì được.
- [ ] Khi có "Mận" và "Tí" mà gõ lệnh xen kẽ cho hai người, thì mỗi lệnh chỉ đổi đúng người được gọi tên. Khi gõ lệnh cho "Bòng" chưa tạo, thì báo lỗi.
- [ ] Khi tên có 1 hoặc 17 ký tự, hoặc có ký tự lạ như "@", thì báo lỗi. Khi tên có 2 hoặc 16 ký tự, thì được.

**Sức khỏe**

- [ ] Khi chạy test cho bộ máy sức khỏe mà không tạo thành phố, phòng hay túi đồ, thì vẫn chạy được. Khi nó import phần khác của Game Core, thì CI báo lỗi.
- [ ] Khi sức 50 mà ngủ, thì sau 2 phút là 51, sau 4 phút là 52. Dậy lúc đó thì sức là 52.
- [ ] Khi chờ 20 phút từ lúc mới tạo, thì no 75, khát 70, sức 75.
- [ ] Khi tạo "Mận", chờ 1 phút, tạo "Tí", rồi chờ 59 giây, thì khát của cả hai là 80. Chờ thêm 1 giây thì Mận 79, Tí vẫn 80.
- [ ] Khi vừa tạo mà chờ 2 phút, ngủ, dậy ngay, rồi chờ 1 phút 59 giây, thì sức là 80. Chờ thêm 1 giây thì là 79. Ngủ rồi dậy ngay không thêm bớt sức.
- [ ] Khi vừa tạo mà ngủ, chờ 1 phút, thoát, vào lại, rồi chờ 5 phút 59 giây, thì sức là 80. Chờ thêm 1 giây thì là 79.
- [ ] Khi sức 50 mà ngủ rồi chờ 60 phút, thì sức 80, no giảm 15, khát giảm 30. Người ở cùng nhà mà không ngủ thì sức giảm 15.
- [ ] Khi xem lúc khát 70 và đang thức, thì CLI hiện `Khát [##############......] 70 giảm`. Khi đang ngủ mà sức dưới 100, thì thanh sức hiện "tăng". Khi khát là 0, thì hiện "đứng yên".
- [ ] Khi tạo "Mận" và "Tí" liền nhau, thì sau 3 phút 59 giây cả hai vẫn hiện no 80, sức 80. Chờ thêm 1 giây thì cả hai cùng hiện no 79, khát 78, sức 79.
- [ ] Khi sức 100 mà ngủ rồi chờ 60 phút, thì sức vẫn 100.
- [ ] Khi chờ 24 giờ từ lúc mới tạo, thì no, khát, sức dừng ở 0, hơi 100, nhân vật hiện "mệt" và vẫn ăn, uống, ngủ, đi lại được.

- [ ] Khi theo dõi "Mận" lúc khát 69,50 và đang đứng, thì dòng in ra có khát `69,50`, `-60` phần ở tick tới, chờ ngấm 0. Khi Mận đã thoát, thì vẫn theo dõi được.
- [ ] Khi vừa tạo mà chạy 60 giây, thì hơi 40, khát 79. Đứng lại 60 giây thì hơi 70.
- [ ] Khi vừa tạo mà chạy 99 giây, thì hơi 1, vẫn đang chạy. Thêm 1 giây thì hơi 0, đang đi bộ, có sự kiện hết hơi. Chạy lúc đó thì báo lỗi.
- [ ] Khi vừa tạo mà đi bộ 20 giây, thì hơi 99. Đứng yên lúc hơi 100 thì thanh hơi hiện "đứng yên".
- [ ] Khi vừa tạo mà chạy 60 giây, ngủ, dậy ngay rồi chờ 10 giây, thì đang đứng yên, hơi 45.
- [ ] Khi đang chạy mà ra đường phố, thì vẫn đang chạy.
- [ ] Khi đang chạy ở chợ mà thoát rồi vào lại ngay, thì đang đứng yên, hơi y như lúc thoát.

**Đồ ăn, đồ uống**

- [ ] Khi thêm món "Chuối", loại ăn, 15 điểm vào file cấu hình rồi chạy lại `npm run dev`, thì liệt kê thấy Chuối, và nhân vật mới tạo có một phần, ăn được 15 điểm.
- [ ] Khi file cấu hình có hai món trùng mã, hoặc điểm là 0, thì `npm run dev` báo lỗi chỉ ra món đó và không mở thế giới.
- [ ] Khi no 75 mà ăn bánh mì, thì túi hết bánh mì ngay, no vẫn 75 và hiện còn ngấm 30. Sau 5 phút, no là 84. Sau 15 phút, no là 100 và không còn gì chờ ngấm.
- [ ] Khi khát 20 mà uống trà đá, thì khát vẫn 20. Sau 1 phút là 26. Sau 4 phút 10 giây là 43, vì vừa ngấm vừa khát tiếp.
- [ ] Khi no 75 mà ăn bánh mì rồi ăn phở ngay, thì báo lỗi, vì 75 cộng 30 đã quá 100. Khi uống nước lọc lúc đó mà khát 70, thì được.
- [ ] Khi vừa tạo mà chờ 21 phút rồi ăn xôi, thì hiện no 75, còn ngấm 25. Ăn phở ngay thì báo lỗi, dù no thật chưa tới 75.
- [ ] Khi đang ngấm đồ ăn mà ngủ, thì vẫn ngấm. Khi đang ngấm mà thoát, thì lúc vào lại số còn chờ ngấm y như lúc thoát.
- [ ] Khi no 100 mà ăn phở, thì báo lỗi và túi vẫn còn phở.

**Phòng và trạng thái**

- [ ] Khi đang ở nhà mà vào thẳng chợ, thì báo lỗi. Khi ra đường phố rồi vào chợ, thì vào được.
- [ ] Khi hai nhân vật ở cùng phòng, thì xem phòng thấy tên cả hai. Khi một người rời đi, thì không còn tên người đó.
- [ ] Khi thử từng lệnh ở từng trạng thái, thì đúng như bảng ở phần Trạng thái. Lệnh bị lỗi không làm gì thay đổi.
- [ ] Khi ngủ ở phòng khác nhà, thì báo lỗi.
- [ ] Khi "Mận" ngủ ở nhà, thì Tí ở nhà thấy Mận đang ngủ. Mận thoát thì Tí vẫn thấy Mận đang ngủ.

**Thoát, bệnh viện, lục soát**

- [ ] Khi "Mận" ở chợ thoát, thì người ở chợ thấy Mận đang xỉu. Chờ 4 phút 59 giây thì vẫn thấy. Chờ thêm 1 giây thì không còn. Mận vào lại thì đứng ở cổng bệnh viện, chỉ số y như lúc xỉu.
- [ ] Khi "Mận" ở chợ thoát rồi vào lại ngay, thì Mận thức ở chợ.
- [ ] Khi "Mận" có sức 50, ngủ ở nhà rồi thoát, chờ 60 phút, thì Mận vẫn ở nhà, không ai lục soát được. Mận vào lại thì thức ở nhà, sức 80, no và khát không đổi. Người đang chơi giảm chỉ số như thường.
- [ ] Khi "Mận" ở nhà mà chưa ngủ rồi thoát, thì Mận xỉu ở nhà.
- [ ] Khi "Mận" xỉu ở chợ và "Tí" ở chợ lấy phở của Mận, thì Tí có 2 phở, Mận còn 0. Lấy lần nữa thì báo lỗi. Mận vào lại thì được báo Tí đã lấy phở.
- [ ] Khi "Tí" lục soát chính mình, người đang thức, đang ngủ, đã nằm viện hoặc ở phòng khác, thì báo lỗi.
- [ ] Khi một nhân vật xỉu, bị lấy một món, nhập viện, xuất viện, thì có đúng bốn sự kiện theo thứ tự đó.
- [ ] Khi vào lại lúc đang xỉu, hoặc ngủ rồi dậy, hoặc ngủ, thoát rồi vào lại, thì có đúng một sự kiện tỉnh dậy, không có xuất viện.

**Lưu**

- [ ] Khi tắt `npm run dev` lúc có người thức, đang chạy, ngủ, xỉu và nằm viện rồi mở lại, thì mọi thứ y như lần lưu cuối, kể cả phần chưa đủ 1 điểm và đồ đang ngấm.
- [ ] Khi thêm một món vào cấu hình rồi mở lại thế giới cũ, thì mở được, túi mọi người có 0 món đó. Khi xóa một món không ai còn, thì mở được. Khi xóa một món còn trong túi ai đó, hoặc vừa bị lấy của người chưa vào lại, thì báo lỗi nêu mã món, file lưu không đổi. Thêm món lại thì mở được.
- [ ] Khi file lưu bị hỏng, thì `npm run dev` báo lỗi kèm đường dẫn và không ghi đè file đó.

## Solution

### Approach

**Thư mục**

```text
data/settings.toml   Cài đặt thế giới, sửa bằng tay.
data/items.toml      Danh sách món, sửa bằng tay.
core/src/health/     Bộ máy sức khỏe. Không import gì ngoài thư mục này.
core/src/            Thế giới, phòng, túi đồ, thoát, lục soát, đổi dữ liệu.
server/src/          Tiến trình của `npm run dev`: cấu hình, nhịp tick, HTTP, file lưu.
cli/src/             Gửi một lệnh tới server, in chữ tiếng Việt.
```

**Hai tiến trình**

```mermaid
sequenceDiagram
  participant T2 as Terminal 2, CLI
  participant T1 as Terminal 1, server
  participant core
  T1->>core: đọc cấu hình, mở hoặc tạo thế giới
  loop mỗi giây thật
    T1->>core: advance
    T1->>T1: lưu file
  end
  T2->>T1: một lệnh, HTTP
  T1->>core: apply
  core-->>T1: thế giới mới, sự kiện, hoặc mã lỗi
  T1-->>T2: kết quả JSON
  T2->>T2: in chữ rồi thoát
```

- Server chỉ nghe ở `127.0.0.1`, cổng 4600, đổi bằng biến môi trường `PORT`. Máy khác không vào được.
- Một địa chỉ `POST /command`, chỉ nhận `application/json`, và header `Host` phải là `127.0.0.1` hoặc `localhost` kèm đúng cổng, để trang web lạ mở trên cùng máy không gửi lệnh được. Sai thì từ chối, có test. Mọi yêu cầu được kiểm trước khi dùng.
- Server xử lý lần lượt từng lệnh và từng nhịp tick, không có hai việc cùng lúc. Lúc đang tua thì lệnh khác phải đợi. Chấp nhận được, vì tối đa 86400 tick và chỉ có vài nhân vật thử.
- Mở cổng xong mới đọc ghi file lưu. Cổng bận thì báo cổng đang có chương trình khác dùng, có thể là một thế giới đang chạy, rồi thoát mã 1. Đổi `PORT` để chạy hai thế giới thì phải đổi cả `SAVE`, vì không có khóa trên file lưu.
- `ticksPerSecond` là số tick mỗi nhịp một giây. Nhịp trễ thì không bù.
- Terminal 1 in sự kiện của thế giới, như ai xỉu, ai nhập viện.

**Dữ liệu**

```mermaid
classDiagram
  class World {
    tick: số tick từ lúc tạo thành phố
    characters: theo thứ tự tạo
  }
  class Character {
    name: biệt danh
    body: Body
    bag: số phần của từng món
    state: State
  }
  class Body {
    food, water, energy, breath: số phần, 0 đến 720000
    digestingFood, digestingWater: số phần chờ ngấm
  }
  class State {
    awake: phòng, kiểu đi
    asleep
    away
    fainted: phòng, tick xỉu, ai lấy gì
    hospital: ai lấy gì
  }
  World "1" --> "*" Character
  Character --> Body
  Character --> State
```

- `State` là union theo `kind`, tên trùng với sơ đồ ở phần Trạng thái. Trạng thái nào mới có dữ liệu của trạng thái đó, nên không thể vừa xỉu vừa ngủ.
- `asleep` và `away` không ghi phòng, vì luôn ở `home`. Người khác ở nhà thấy cả hai là đang ngủ.
- Đồng hồ game tính từ `tick` và cài đặt: phút trong game = giờ bắt đầu + tick x 24 chia `dayMinutes`, bỏ phần lẻ. Không lưu riêng. Đổi bất kỳ mục nào trong `[clock]` với file lưu cũ thì ngày, giờ, ngày đêm tính lại hết theo cài đặt mới.

**Hàm của `core`**

| Hàm | Việc |
| --- | --- |
| `createWorld()` | Thành phố trống, tick 0 |
| `clock(world, settings)` | Ngày, giờ phút, ban ngày hay ban đêm |
| `parseSettings(data)`, `parseItems(data)` | Kiểm dữ liệu cấu hình đã đọc từ TOML. Trả dữ liệu, hoặc lỗi kèm chỗ sai |
| `apply(world, items, command)` | Chạy một lệnh. Trả thế giới mới và sự kiện, hoặc mã lỗi |
| `advance(world, ticks)` | Chạy tick. Trả thế giới mới và sự kiện |
| `look(world, name)` | Những gì nhân vật thấy, hoặc mã lỗi khi đã thoát |
| `search(world, name, target)` | Túi của người xỉu ở cùng phòng, hoặc mã lỗi. Không đổi thế giới |
| `inspect(world, name)` | Số chính xác của cơ thể ở mọi trạng thái, cho lệnh theo dõi |
| `encode(world)`, `decode(text, items)` | Đổi ra chữ JSON và ngược lại. Có trường `version`. `decode` kiểm từng trường, sai thì trả lỗi |

- `core` không đọc file, không biết TOML. Server đọc file, đổi TOML ra dữ liệu bằng `smol-toml`, rồi đưa `core` kiểm. Cấu hình không nằm trong thế giới, nên sửa số điểm của món có tác dụng với cả file lưu cũ.
- Túi chỉ lưu món còn từ 1 phần. File lưu có món không còn trong cấu hình, trong túi hay trong danh sách bị lấy, thì là file không đọc được, câu báo nêu mã món và nhắc thêm món đó lại vào cấu hình. File lưu còn nguyên, nên thêm lại là mở được. Món mới trong cấu hình mà túi cũ chưa có thì coi là 0 phần.
- Không hàm nào sửa thế giới cũ hay ném lỗi khi lệnh sai. Lỗi là một nhánh của kết quả.
- `core` không có `class`. Test quét mã ở phần Kiểm tra chặn luôn `class`.
- Lệnh, trạng thái, sự kiện, lỗi và kết quả đều là union theo `kind`. Loại không kèm dữ liệu, như tình huống, phòng, là union các chuỗi. Mã món là chuỗi, vì danh sách món nằm ngoài code; món lạ thì báo lỗi. Trước khi vào `switch`, `apply` kiểm bảng ở phần Trạng thái một lần cho mọi lệnh. `look` và `search` dùng chung hàm kiểm đó.
- Vào lại sau khi xỉu thì sự kiện tỉnh dậy, sau khi nằm viện thì sự kiện xuất viện, mang theo danh sách ai đã lấy món gì.

Mẫu viết, áp dụng cho mọi union:

```ts
type State =
	| { kind: "awake"; room: Room; move: "stand" | "walk" | "run" }
	| { kind: "asleep" }
	| { kind: "away" }
	| { kind: "fainted"; room: Room; sinceTick: number; taken: Taken[] }
	| { kind: "hospital"; taken: Taken[] };

function activityOf(state: State): Activity {
	switch (state.kind) {
		case "awake":
			return state.move;
		case "asleep":
			return "asleep";
		case "away":
			return "away";
		case "fainted":
		case "hospital":
			return "still";
		default:
			return unreachable(state); // param type is never: a missed kind fails type check
	}
}
```

**Bộ máy sức khỏe**

| Hàm | Việc |
| --- | --- |
| `newBody()` | No, khát, sức 80, hơi 100, không có gì chờ ngấm |
| `eat(body, points)`, `drink(body, points)` | Thêm vào phần chờ ngấm, hoặc báo đã đủ |
| `step(body, activity)` | Chạy một tick: ngấm, cộng trừ, rồi chặn ở 0 và 100 |
| `bars(body, activity)` | Số hiện trên thanh, chiều, số còn ngấm, kèm số phần chính xác và số phần sẽ đổi ở tick tới |

- Tốc độ nằm trong một bảng theo tình huống và chỉ số. Feature cơ thể sau này nhân thêm hệ số từng người vào bảng này.
- `advance` lặp từng tick cho cả thế giới. Không nhân gộp nhiều tick, vì tình huống đổi giữa chừng khi hết hơi, và chặn sát 0 hay 100 sẽ ra kết quả khác.
- Sự kiện của `advance` xếp theo tick, cùng tick thì theo thứ tự tạo nhân vật.

**CLI**

- Mỗi lần gõ là một lệnh: `npm run cli <lệnh>`, ví dụ `npm run cli eat pho`. Thành công thì mã thoát 0, lỗi thì 1.
- Không ghi tên thì là nhân vật chính. Cho người khác thì thêm `as=<tên>`, như `npm run cli eat pho as=Tí`. Tên có dấu cách: `"as=Bà Tư"`. Không dùng `--as`, vì npm nuốt mất.

| Lệnh | Việc |
| --- | --- |
| `time` | Giờ trong game, ban ngày hay ban đêm |
| `monitor time` | Theo dõi giờ, mỗi giây một dòng |
| `status` | Xem: giờ, phòng, thanh chỉ số, túi, người cùng phòng |
| `monitor body` | Theo dõi cơ thể, mỗi giây một dòng |
| `list` | Mọi món: mã, tên, loại, số điểm |
| `eat <món>`, `drink <món>` | Ăn, uống |
| `run`, `walk`, `stand` | Chạy, đi bộ, đứng yên |
| `enter <phòng>` | Vào phòng khác |
| `sleep`, `wake` | Ngủ, dậy |
| `leave`, `join` | Giả thoát game, vào lại |
| `create <tên>` | Tạo nhân vật khác |
| `search <người xỉu>` | Xem túi người xỉu |
| `take <người xỉu> <món>` | Lấy một phần |
| `wait <số>s`, `wait <số>m`, `wait <số>h` | Tua giây, phút, giờ |
| `help` | Trợ giúp |

Mẫu của `monitor body`, mỗi giây một dòng. Trong ngoặc là số phần đổi ở tick tới, `ngấm` chỉ hiện khi còn:

```text
Ngày 1, 06:00 | thức, chạy | no 79,99 (-60) | khát 79,98 (-120) | sức 79,99 (-60) | hơi 99,00 (-7200)
Ngày 1, 06:01 | thức, chạy | no 79,98 (-60) | khát 79,96 (-120) | sức 79,98 (-60) | hơi 98,00 (-7200)
```

| Món | Mã |
| --- | --- |
| Bánh mì | `banh-mi` |
| Phở | `pho` |
| Xôi | `xoi` |
| Nước lọc | `nuoc-loc` |
| Trà đá | `tra-da` |
| Sữa đậu nành | `sua-dau-nanh` |

- `data/items.toml`, mỗi món một khối, `kind` là `food` hoặc `drink`:

```toml
[[items]]
code = "pho"
name = "Phở"
kind = "food"
points = 40
```

- Số điểm chính xác thì bỏ phần lẻ sau 2 số, không làm tròn lên như trên thanh. Ví dụ 80 điểm trừ 120 phần là 79,983, in `79,98`.

`data/settings.toml` lúc đầu:

```toml
mainCharacter = "Na"
ticksPerSecond = 1 # tăng lên để thử nhanh, tối đa 3600

[clock]
dayMinutes = 48 # một ngày trong game dài bao nhiêu phút thật
startTime = "06:00"
dayStart = "06:00"
nightStart = "18:00"
```

| Phòng | Mã |
| --- | --- |
| Nhà | `home` |
| Đường phố | `street` |
| Chợ | `market` |
| Ao cá | `pond` |
| Cổng bệnh viện | `hospital-gate` |

- File lưu là `city.save.json` ở thư mục gốc, đổi bằng biến môi trường `SAVE`. Không đưa vào git. Xóa file là có thế giới mới.
- Lưu sau mỗi lệnh làm đổi thế giới, mỗi nhịp một giây, và khi bấm Ctrl+C. Ghi ra file tạm rồi đổi tên, nên tắt giữa chừng không hỏng file.
- File hỏng, hoặc `version` khác bản đang chạy, thì đều là file không đọc được: báo lỗi kèm đường dẫn, thoát với mã 1, không ghi gì.

**Kiểm tra**

- Mỗi tiêu chí ở trên có ít nhất một test, tên test chép ý của tiêu chí. Luật chơi test ở `core`. Hai tiến trình, chữ in ra và file lưu test bằng server và CLI thật trong cùng máy, cổng tự chọn, nhịp giây truyền vào từ test chứ không chờ đồng hồ thật.
- Có test so chờ một lần 600 tick với 600 lần một tick, khi chỉ số sát 0, và khi sát 100 mà còn đồ đang ngấm. Kết quả phải y hệt.
- Ranh giới kiểm bằng một test quét mã nguồn, chạy trong CI:
  - File trong `core/src` chỉ được import đường dẫn tương đối nằm trong `core/src`. Import gói ngoài, `node:`, `../../cli` hay `../../server` là lỗi.
  - File trong `core/src/health` chỉ được import trong thư mục đó.
  - Không file nào trong `core/src` dùng `Date`, `Math.random` hay `import()` động, và không khai báo `class`.
  - Chính test này có các mẫu sai cố ý, mỗi loại một mẫu, và phải bắt được hết.
- Ngoài ra `core/package.json` không có dependency, và type check của `core` không có kiểu của Node hay trình duyệt.

### Decisions

- **Chỉ số lưu bằng số nguyên, 7200 phần mỗi điểm.** Why: cộng số nguyên không có sai số, nên chờ một lần hay chia nhỏ đều ra y hệt, và 7200 chia hết cho nhiều tốc độ. Rejected: số thực, vì sai số cộng dồn làm hai cách chờ lệch nhau.
- **Trả thế giới mới, không sửa cái cũ.** Why: lệnh lỗi chắc chắn không làm đổi gì, và test dễ so sánh. Rejected: sửa tại chỗ, nhanh hơn nhưng lỗi giữa chừng để lại trạng thái dở. Xem lại khi có số đo thật với nhiều người.
- **Lưu cả thế giới, không lưu chuỗi lệnh.** Why: mở nhanh, đổi con số trong luật không làm hỏng file cũ. Giá phải trả: đổi dạng dữ liệu thì tăng `version`, file cũ không mở được. Chấp nhận khi mới có CLI. Từ lúc có server thì mỗi lần tăng phải kèm bước chuyển dữ liệu. Rejected: phát lại chuỗi lệnh, vì đổi một con số là mọi file cũ ra kết quả khác.
- **Thế giới chạy riêng, CLI là lệnh gửi vào.** Why: thế giới sống liên tục như game online thật, và phần này là gốc của server sau này. Rejected: CLI tự giữ thế giới, vì tắt CLI là thế giới dừng. TUI, vì An muốn lệnh thường.
- **Server và CLI nói qua HTTP trên cùng máy.** Why: mỗi lệnh một yêu cầu là vừa, Node có sẵn, không thêm thư viện. Rejected: WebSocket ngay lúc này, vì chỉ cần khi client phải nhận tin liên tục. Thêm vào ở feature server.
- **Cấu hình viết bằng TOML, một kiểu cho cả hai file.** Why: ghi chú được ngay trong file, dễ sửa tay, ít bẫy. Giá phải trả: thêm một thư viện nhỏ ở server. Rejected: JSON, vì không ghi chú được và dễ sai dấu phẩy. YAML, vì sai thụt dòng là sai nghĩa, và giờ như `06:00` có thể bị hiểu thành số. DB, vì chưa cần.
