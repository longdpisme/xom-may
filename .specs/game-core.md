# Game Core

## Goals

Luật chơi chạy được mà chưa cần hình. An gõ lệnh trong CLI để thử nhân vật ăn, uống, ngủ, vào phòng, thoát và bị lục đồ, và theo dõi cơ thể xem luật có chạy đúng không, trước khi làm server và client. CLI là công cụ thử cho người làm game. Người chơi vào game online qua server và client.

### In scope

**Thế giới và thời gian**

- Một thế giới, gọi là thành phố. Mọi nhân vật ở chung.
- Thời gian trôi chung cho cả thành phố theo tick. Một tick là một giây thật. Không hành động nào của nhân vật làm thời gian trôi, kể cả ngủ.
- Game có đồng hồ riêng, nhanh gấp 30 lần ngoài đời: 2 tick là 1 phút trong game. Một ngày trong game dài 48 phút thật. Đồng hồ này để hiện ngày đêm, không quyết định tốc độ của chỉ số.
- Đồng hồ hiện số ngày và giờ phút, như `Ngày 3, 14:05`. Thành phố mới tạo bắt đầu ở `Ngày 1, 06:00`.
- Trong spec này, giây, phút, giờ là thời gian thật. Giờ của game thì ghi rõ "trong game".
- Game Core không đọc đồng hồ thật. Bên gọi bảo chạy bao nhiêu tick, từ 1 trở lên, không có mức tối đa. Server sau này chạy mỗi giây một tick.
- Mỗi tick làm theo thứ tự: đồng hồ game, chỉ số, xe cấp cứu. Lệnh của nhân vật chạy giữa hai tick.
- CLI chạy tick bằng hai cách. Người chơi không có các lệnh này:
  - Lệnh chờ: tua ngay một đoạn, nhận giây, phút hoặc giờ. Riêng CLI giới hạn mỗi lần từ 1 giây đến 24 giờ, để tránh gõ nhầm.
  - Lệnh chạy và dừng: thế giới tự trôi mỗi giây thật. Mặc định mỗi giây một tick, chỉnh nhanh hơn được, tối đa 3600 tick mỗi giây. Đang chạy vẫn gõ lệnh khác được. Mở CLI lên thì luôn ở trạng thái dừng.
- Chờ một lần dài hay chia thành nhiều lần ngắn thì kết quả y hệt, kể cả sự kiện.

**Nhân vật**

- Tạo bằng biệt danh. Cắt khoảng trắng hai đầu, chuẩn hóa Unicode NFC, rồi mới đếm: 2 đến 16 ký tự. Chỉ gồm chữ, số và dấu cách đơn ở giữa.
- Trùng tên trong thành phố thì báo lỗi. So tên không phân biệt hoa thường, có phân biệt dấu: "Mận" trùng "mận", không trùng "Man".
- Lúc mới tạo: đang thức, ở nhà, ba chỉ số đều 80, túi có mỗi món một phần.
- Mỗi lệnh của nhân vật đều ghi kèm biệt danh, ví dụ `eat Mận banh-mi`. Nhờ vậy một người thử được nhiều nhân vật xen kẽ. Tên lệnh chính xác chốt ở phần giải pháp.
- Biệt danh không có trong thành phố thì báo lỗi. So tên như lúc tạo: gõ "mận" cũng ra "Mận".

**Sức khỏe**

- Bộ máy sức khỏe là phần riêng trong Game Core, giữ mọi chỉ số. Nó chỉ nhận hai loại tin: nhân vật đang làm gì, và vừa ăn hay uống bao nhiêu điểm. Nó không biết phòng, túi đồ, lục soát.
- Chỉ bộ máy sức khỏe được đổi chỉ số, luôn bằng cách cộng trừ từ mức đang có. Trừ lúc tạo nhân vật, không lệnh nào đặt thẳng chỉ số thành một mức.
- Ba chỉ số no, khát, sức, từ 0 đến 100, cao là tốt. Mỗi chỉ số có một thanh.
- Mọi chỉ số của mọi nhân vật đổi cùng lúc, ở mỗi tick. Không chỉ số nào có đồng hồ riêng.
- Mỗi chỉ số tính độc lập. No về 0 không làm khát hay sức giảm nhanh hơn.
- Mỗi điểm chia thành 7200 phần. Game Core chỉ cộng trừ số phần nguyên, không dùng số lẻ. Mỗi tick đổi bao nhiêu tùy nhân vật đang làm gì. Bản này có bốn tình huống, và tốc độ giống nhau cho mọi người:

| Chỉ số | Thức, mỗi tick | Ngủ, mỗi tick | Ngủ, đã thoát | Xỉu, nằm viện | Tính ra |
| --- | --- | --- | --- | --- | --- |
| No | -30 phần | -30 phần | Đứng yên | Đứng yên | Giảm 1 điểm mỗi 4 phút |
| Khát | -60 phần | -60 phần | Đứng yên | Đứng yên | Giảm 1 điểm mỗi 2 phút |
| Sức | -30 phần | +60 phần | +60 phần | Đứng yên | Thức: giảm 1 điểm mỗi 4 phút. Ngủ: tăng 1 điểm mỗi 2 phút |

- Ngủ là hồi dần: sức nhích lên ở từng tick, dậy lúc nào thì giữ mức lúc đó. Không có chuyện ngủ dậy là đầy.
- Ăn uống là ngấm dần, như tiêu hóa. Đồ ăn, đồ uống vào phần chờ ngấm, rồi mỗi tick ngấm một ít:
  - Đồ ăn: 240 phần mỗi tick, tức 1 điểm no mỗi 30 giây.
  - Đồ uống: 720 phần mỗi tick, tức 1 điểm khát mỗi 10 giây.
  - Ăn thêm hay uống thêm thì phần chờ ngấm cộng dồn, tốc độ ngấm không đổi. Đồ ăn và đồ uống ngấm riêng.
  - Đang ngấm thì chỉ số vẫn giảm như thường, thanh đổi theo số chênh lệch. Đang ngủ vẫn ngấm. Đã thoát thì ngừng ngấm tới khi vào lại.
- Trong một tick, phần ngấm vào và phần giảm đi gộp thành một số, cộng vào chỉ số, rồi mới chặn ở 0 và 100 một lần. Đã 100 mà vẫn còn đồ đang ngấm thì phần dư mất đi. Sau này phần dư thành mỡ, làm ở feature cơ thể.
- Thanh hiện số điểm làm tròn lên, và chiều đang tăng, giảm hay đứng yên. Đứng yên là khi tick tới không làm chỉ số đổi, vì đã chạm 0 hoặc 100. Còn đồ đang ngấm thì hiện thêm số điểm còn chờ, làm tròn lên.
- CLI vẽ thanh bằng chữ, 20 ô, mỗi ô 5 điểm, ô lẻ làm tròn lên. Ví dụ: `Khát [##############......] 70 giảm`, `No [###############.....] 75 tăng, còn ngấm 30`.
- Lệnh theo dõi cơ thể trong CLI hiện một nhân vật và tự cập nhật mỗi giây thật. Dùng được ở mọi trạng thái, kể cả đã thoát, để soi luật. Nó hiện:
  - Đồng hồ game, trạng thái, tốc độ đang chạy hay đang dừng.
  - Từng thanh chỉ số.
  - Bên cạnh mỗi thanh: số điểm chính xác tới 2 số lẻ, số phần sẽ đổi ở tick tới, số điểm còn chờ ngấm.
- Có chỉ số bằng 0 thì hiện chữ "mệt". Chỉ để báo, không chặn việc gì. Nhân vật không chết.

**Đồ ăn, đồ uống**

- Danh sách món nằm trong một file cấu hình, tách khỏi code. Thêm, bớt món hay đổi số điểm chỉ cần sửa file rồi mở lại CLI.
- Mỗi món có mã, tên, loại ăn hay uống, và số điểm hồi, từ 1 đến 100. Mã không trùng nhau.
- File cấu hình sai thì CLI báo lỗi kèm chỗ sai và không chạy.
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
- Đường phố thông với bốn phòng kia. Chỉ đi được sang phòng có lối thông.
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
| Ăn, uống, đi, lục soát | Được | Lỗi | Lỗi |
| Ngủ | Được, chỉ ở nhà | Lỗi | Lỗi |
| Dậy | Lỗi | Được | Lỗi |
| Xem | Được | Được | Lỗi |
| Thoát | Được | Được | Lỗi |
| Vào lại | Lỗi | Lỗi | Được |

- Xem thấy:
  - Đồng hồ game.
  - Phòng đang đứng và lối đi.
  - Thanh chỉ số của mình.
  - Túi đồ của mình.
  - Ai ở cùng phòng, và người đó đang thức, ngủ hay xỉu.
- Lệnh sai hoặc không làm được: báo lý do bằng tiếng Việt, không gì thay đổi.

**Thoát game và bệnh viện**

- Bấm nút thoát hay mất kết nối đều là thoát, luật như nhau. Bên gọi báo cho Game Core. CLI có lệnh giả việc này.
- Đang ngủ ở nhà mà thoát thì an toàn: ngủ tiếp, sức vẫn hồi, không bị lục soát. Nhờ vậy không phải treo máy để ngủ. Mọi trường hợp khác thì xỉu tại chỗ, kể cả ở nhà mà chưa ngủ.
- Xỉu đủ 300 tick, tức 5 phút, thì xe cấp cứu chở vào bệnh viện. Nhân vật không còn trong phòng nào.
- Từ lúc thoát đến lúc vào lại: no, khát và đồ đang ngấm đứng yên. Sức chỉ hồi nếu thoát lúc đang ngủ, còn lại cũng đứng yên. Thế giới vẫn chạy, biệt danh vẫn được giữ.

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
| Bị lấy đồ | Mỗi lần bị lấy một phần |
| Nhập viện | Xe cấp cứu chở đi |
| Xuất viện | Vào lại khi đang nằm viện |
| Tỉnh dậy | Dùng lệnh dậy, hoặc vào lại khi đang ngủ hay đang xỉu |

**Lưu**

- Tắt CLI rồi mở lại thì chơi tiếp được. Tắt CLI không tính là nhân vật thoát.
- File lưu bị hỏng thì báo lỗi kèm đường dẫn, không ghi đè.
- Cùng trạng thái, cùng chuỗi lệnh thì cùng kết quả. Không có gì ngẫu nhiên.
- Game Core chỉ đổi trạng thái ra dữ liệu và ngược lại. CLI đọc và ghi file.

### Out of scope

- Nhiều người chơi qua mạng, chat, DB, phát hiện mất kết nối thật: feature server.
- Đồng hồ sinh học, vóc dáng, tập gym, chạy, đi bộ, hơi, tốc độ riêng từng người: feature cơ thể, xem [foundation.md#in-scope](foundation.md#in-scope).
- Tọa độ, đi từng ô trên bản đồ, hình ảnh, hoạt ảnh bác sĩ và xe cấp cứu: feature client.
- Tiền, mua bán, lên cấp, mini game.

### Acceptance criteria

**Thế giới và thời gian**

- [ ] Khi vừa tạo thành phố, thì đồng hồ là `Ngày 1, 06:00`. Chờ 1 giây thì vẫn vậy. Chờ thêm 1 giây thì là `Ngày 1, 06:01`.
- [ ] Khi vừa tạo thành phố mà chờ 36 phút, thì là `Ngày 2, 00:00`. Chờ thêm 12 phút thì là `Ngày 2, 06:00`.
- [ ] Khi gõ lệnh chờ 0 giây hoặc 24 giờ 1 giây trong CLI, thì báo lỗi. Khi bảo thẳng Game Core chạy 172800 tick, thì kết quả y như hai lần chờ 24 giờ.
- [ ] Khi có người vừa xỉu mà chờ 60 phút một lần, hoặc chờ 3600 lần, mỗi lần 1 giây, thì trạng thái và sự kiện y hệt nhau.
- [ ] Khi vừa tạo "Mận" mà cho chạy 60 tick mỗi giây, thì sau 2 giây thật đồng hồ là `Ngày 1, 07:00`, khát 79. Dừng rồi thì đồng hồ đứng yên.
- [ ] Khi đang chạy mà gõ lệnh ăn, thì ăn được. Khi cho chạy 0 hoặc 3601 tick mỗi giây, hoặc dừng lúc đang dừng, thì báo lỗi.
- [ ] Khi chạy cùng chuỗi lệnh từ cùng trạng thái, thì kết quả giống hệt nhau.

**Nhân vật**

- [ ] Khi tạo "Mận", thì Mận đang thức ở nhà, ba chỉ số đều 80, túi có mỗi món một phần.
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
- [ ] Khi chờ 24 giờ từ lúc mới tạo, thì ba chỉ số dừng ở 0, nhân vật hiện "mệt" và vẫn ăn, uống, ngủ, đi lại được.

- [ ] Khi theo dõi "Mận" lúc khát 69,50 và đang thức, thì hiện khát `69,50`, `-60` phần ở tick tới, chờ ngấm 0. Cho chạy thì số tự đổi mỗi giây. Khi Mận đã thoát, thì vẫn theo dõi được.

**Đồ ăn, đồ uống**

- [ ] Khi thêm món "Chuối", loại ăn, 15 điểm vào file cấu hình rồi mở lại CLI, thì liệt kê thấy Chuối, và nhân vật mới tạo có một phần, ăn được 15 điểm.
- [ ] Khi file cấu hình có hai món trùng mã, hoặc điểm là 0, thì CLI báo lỗi chỉ ra món đó và không chạy.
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

- [ ] Khi tắt CLI lúc có người thức, ngủ, xỉu và nằm viện rồi mở lại, thì mọi thứ y như trước khi tắt, kể cả phần chưa đủ 1 điểm và đồ đang ngấm.
- [ ] Khi file lưu bị hỏng, thì CLI báo lỗi kèm đường dẫn và không ghi đè file đó.

## Solution

### Approach

**Thư mục**

```text
data/items.json    Danh sách món, sửa bằng tay.
core/src/health/   Bộ máy sức khỏe. Không import gì ngoài thư mục này.
core/src/          Thế giới, phòng, túi đồ, thoát, lục soát, lưu.
cli/src/           Đọc lệnh, in chữ tiếng Việt, đọc ghi file.
```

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
    food, water, energy: số phần, 0 đến 720000
    digestingFood, digestingWater: số phần chờ ngấm
  }
  class State {
    awake: phòng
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
- Đồng hồ game tính từ `tick`: phút trong game = 360 + tick chia 2, bỏ phần lẻ. Không lưu riêng.

**Hàm của `core`**

| Hàm | Việc |
| --- | --- |
| `createWorld()` | Thành phố trống, `Ngày 1, 06:00` |
| `parseItems(text)` | Kiểm file cấu hình món. Trả danh sách món, hoặc lỗi kèm chỗ sai |
| `run(world, items, command)` | Chạy một lệnh. Trả thế giới mới và sự kiện, hoặc mã lỗi |
| `advance(world, ticks)` | Chạy tick. Trả thế giới mới và sự kiện |
| `look(world, name)` | Những gì nhân vật thấy |
| `search(world, name, target)` | Túi của người xỉu ở cùng phòng, hoặc mã lỗi. Không đổi thế giới |
| `inspect(world, name)` | Số chính xác của cơ thể ở mọi trạng thái, cho lệnh theo dõi |
| `encode(world)`, `decode(text, items)` | Đổi ra chữ JSON và ngược lại. Có trường `version`. `decode` kiểm từng trường, sai thì trả lỗi |

- `core` không đọc file. CLI đọc `data/items.json`, `parseItems(text)` của `core` kiểm rồi trả danh sách món hoặc lỗi. Danh sách này truyền vào `run` và `decode`, không nằm trong thế giới, nên sửa số điểm có tác dụng với cả file lưu cũ.
- File lưu có món không còn trong cấu hình thì là file không đọc được, câu báo nêu mã món.
- Không hàm nào sửa thế giới cũ hay ném lỗi khi lệnh sai. Lỗi là một nhánh của kết quả.
- `core` không có `class`. Test quét mã ở phần Kiểm tra chặn luôn `class`.
- Lệnh, trạng thái, sự kiện, lỗi và kết quả đều là union theo `kind`. Loại không kèm dữ liệu, như tình huống, phòng, là union các chuỗi. Mã món là chuỗi, vì danh sách món nằm ngoài code; món lạ thì báo lỗi. Trước khi vào `switch`, `run` kiểm bảng ở phần Trạng thái một lần cho mọi lệnh.
- Sự kiện vào lại mang theo danh sách ai đã lấy món gì.

Mẫu viết, áp dụng cho mọi union:

```ts
type State =
	| { kind: "awake"; room: Room }
	| { kind: "asleep" }
	| { kind: "away" }
	| { kind: "fainted"; room: Room; sinceTick: number; taken: Taken[] }
	| { kind: "hospital"; taken: Taken[] };

function activityOf(state: State): Activity {
	switch (state.kind) {
		case "awake":
			return "awake";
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
| `newBody()` | Ba chỉ số 80, không có gì chờ ngấm |
| `eat(body, points)`, `drink(body, points)` | Thêm vào phần chờ ngấm, hoặc báo đã đủ |
| `step(body, activity, ticks)` | Chạy nhiều tick với một tình huống |
| `bars(body, activity)` | Số hiện trên thanh, chiều, số còn ngấm, kèm số phần chính xác và số phần sẽ đổi ở tick tới |

- Tốc độ nằm trong một bảng theo tình huống và chỉ số. Feature cơ thể sau này nhân thêm hệ số từng người vào bảng này.
- `advance` gọi `step` một lần cho mỗi nhân vật với đủ số tick. Được vậy vì tình huống sức khỏe không đổi giữa chừng: xỉu và nằm viện đều đứng yên.
- `step` lặp từng tick: ngấm, cộng trừ, rồi chặn ở 0 và 100. Không nhân gộp nhiều tick rồi mới chặn, vì sát 0 hay 100 sẽ ra kết quả khác.
- Sự kiện của `advance` xếp theo tick, cùng tick thì theo thứ tự tạo nhân vật.

**CLI**

- Mở bằng `npm run game`, gõ từng dòng. Đọc được cả từ pipe, để test chạy đúng như người gõ.
- Tên có dấu cách thì để trong ngoặc kép: `eat "Bà Tư" pho`.

| Lệnh | Việc |
| --- | --- |
| `create <tên>` | Tạo nhân vật |
| `look <tên>` | Xem |
| `list` | Liệt kê mọi món: mã, tên, loại, số điểm |
| `monitor <tên>` | Theo dõi cơ thể, tự cập nhật mỗi giây. Bấm Enter để thôi |
| `eat <tên> <món>`, `drink <tên> <món>` | Ăn, uống |
| `go <tên> <phòng>` | Đi |
| `sleep <tên>`, `wake <tên>` | Ngủ, dậy |
| `leave <tên>`, `join <tên>` | Thoát, vào lại |
| `search <tên> <người xỉu>` | Xem túi người xỉu |
| `take <tên> <người xỉu> <món>` | Lấy một phần |
| `wait <số>s`, `wait <số>m`, `wait <số>h` | Chờ giây, phút, giờ |
| `start`, `start <số>` | Cho thế giới chạy, mỗi giây thật một tick hoặc `<số>` tick |
| `stop` | Dừng thế giới |
| `help`, `quit` | Trợ giúp, thoát CLI |

| Món | Mã |
| --- | --- |
| Bánh mì | `banh-mi` |
| Phở | `pho` |
| Xôi | `xoi` |
| Nước lọc | `nuoc-loc` |
| Trà đá | `tra-da` |
| Sữa đậu nành | `sua-dau-nanh` |

- `data/items.json` là một mảng, mỗi món một dòng như: `{ "code": "pho", "name": "Phở", "kind": "food", "points": 40 }`. `kind` là `food` hoặc `drink`.
- Nhịp chạy nằm ở CLI: mỗi giây thật gọi `advance` một lần với số tick đã chọn, trễ thì không bù. Đồng hồ thật truyền vào từ ngoài, để test dùng đồng hồ giả.
- Mẫu một dòng của `monitor`: `Khát [##############......] 70 giảm, 69,50 điểm, -60 phần/tick, chờ ngấm 0`.
- Đọc từ pipe thì `monitor` in một lần rồi chạy lệnh kế.

| Phòng | Mã |
| --- | --- |
| Nhà | `home` |
| Đường phố | `street` |
| Chợ | `market` |
| Ao cá | `pond` |
| Cổng bệnh viện | `hospital-gate` |

- File lưu mặc định `city.save.json` ở thư mục đang đứng, đổi bằng `--save <đường dẫn>`. Không đưa vào git.
- Lưu sau mỗi lệnh làm đổi thế giới, và mỗi giây khi thế giới đang chạy. Ghi ra file tạm rồi đổi tên, nên tắt giữa chừng không hỏng file.
- File hỏng, hoặc `version` khác bản đang chạy, thì đều là file không đọc được: báo lỗi kèm đường dẫn, thoát với mã 1, không ghi gì.

**Kiểm tra**

- Mỗi tiêu chí ở trên có ít nhất một test, tên test chép ý của tiêu chí. Luật chơi test ở `core`, phần chữ, lưu file test bằng cách chạy CLI thật.
- Có test so chờ một lần 600 tick với 600 lần một tick, khi chỉ số sát 0, và khi sát 100 mà còn đồ đang ngấm. Kết quả phải y hệt.
- Ranh giới kiểm bằng một test quét mã nguồn, chạy trong CI:
  - File trong `core/src` chỉ được import đường dẫn tương đối nằm trong `core/src`. Import gói ngoài, `node:` hay `../../cli` là lỗi.
  - File trong `core/src/health` chỉ được import trong thư mục đó.
  - Không file nào trong `core/src` dùng `Date`, `Math.random` hay `import()` động, và không khai báo `class`.
  - Chính test này có các mẫu sai cố ý, mỗi loại một mẫu, và phải bắt được hết.
- Ngoài ra `core/package.json` không có dependency, và type check của `core` không có kiểu của Node hay trình duyệt.

### Decisions

- **Chỉ số lưu bằng số nguyên, 7200 phần mỗi điểm.** Why: cộng số nguyên không có sai số, nên chờ một lần hay chia nhỏ đều ra y hệt, và 7200 chia hết cho nhiều tốc độ. Rejected: số thực, vì sai số cộng dồn làm hai cách chờ lệch nhau.
- **Trả thế giới mới, không sửa cái cũ.** Why: lệnh lỗi chắc chắn không làm đổi gì, và test dễ so sánh. Rejected: sửa tại chỗ, nhanh hơn nhưng lỗi giữa chừng để lại trạng thái dở. Xem lại khi có số đo thật với nhiều người.
- **Lưu cả thế giới, không lưu chuỗi lệnh.** Why: mở nhanh, đổi con số trong luật không làm hỏng file cũ. Giá phải trả: đổi dạng dữ liệu thì tăng `version`, file cũ không mở được. Chấp nhận khi mới có CLI. Từ lúc có server thì mỗi lần tăng phải kèm bước chuyển dữ liệu. Rejected: phát lại chuỗi lệnh, vì đổi một con số là mọi file cũ ra kết quả khác.
- **CLI gõ từng dòng, không phải mỗi lệnh một lần chạy.** Why: gõ ngắn, thử hai nhân vật xen kẽ nhanh. Rejected: mỗi lệnh một lần chạy, vì phải gõ `npm run` trước từng lệnh.
- **Danh sách món là file JSON, truyền vào `core`.** Why: đổi món không phải sửa code, sau này server dùng chung file này. Rejected: viết món trong code, vì mỗi lần cân chỉnh phải sửa code. Đưa vào DB, vì chưa có DB.
