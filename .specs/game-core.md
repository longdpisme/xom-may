# Game Core

## Goals

Luật chơi chạy được mà chưa cần hình. An gõ lệnh trong CLI để thử nhân vật ăn, uống, ngủ và vào phòng, trước khi làm server và client. CLI là công cụ thử cho người làm game. Người chơi vào game online qua server và client.

### In scope

**Nhân vật**

- Tạo bằng biệt danh. Cắt khoảng trắng hai đầu, chuẩn hóa Unicode NFC, rồi mới đếm: 2 đến 16 ký tự. Chỉ gồm chữ, số và dấu cách đơn ở giữa.
- Trùng tên trong xóm thì báo lỗi. So tên không phân biệt hoa thường, có phân biệt dấu: "Mận" trùng "mận", không trùng "Man".
- Chỉ có một thế giới, gọi là xóm. Mọi nhân vật ở chung xóm. CLI điều khiển từng nhân vật một.

**Chỉ số và thời gian**

- Ba chỉ số nguyên từ 0 đến 100: no, khát, sức. Số cao là tốt. Nhân vật mới có 80 mỗi chỉ số.
- Thời gian trong game bằng thời gian ngoài đời: 1 phút là 1 phút, trôi chung cho cả xóm. Xóm có ngày giờ riêng, theo giờ Việt Nam (UTC+7). Lúc tạo xóm, bên gọi đặt ngày giờ ban đầu.
- Game Core không đọc đồng hồ thật, bên gọi báo đã trôi bao nhiêu phút. CLI báo bằng lệnh chờ. Server sau này báo đúng theo giờ thật. Không hành động nào của nhân vật làm thời gian trôi.
- Lệnh chờ: mỗi lần 1 đến 1440 phút. Chỉ có trong CLI, để thử nhanh mà không phải đợi. Người chơi không có lệnh này.
- Tốc độ giảm: no 1 điểm mỗi 12 phút, khát 1 điểm mỗi 6 phút, sức 1 điểm mỗi 12 phút. Ở bản này tốc độ giống nhau cho mọi nhân vật. Phút lẻ cộng dồn cho lần sau, tính riêng từng chỉ số của từng nhân vật, bằng 0 lúc mới tạo. Chỉ số đang ở 0 thì phút lẻ của nó về 0.
- Ngủ là trạng thái, chỉ bắt đầu được ở nhà. Đang ngủ thì sức tăng 1 điểm mỗi 2 phút thay vì giảm. No, khát vẫn giảm. Người khác không bị ảnh hưởng.
- Đang ngủ thì chỉ dậy được hoặc xem được. Muốn ăn, uống, đi, lục soát thì phải dậy trước, không thì báo lỗi. Không ngủ mà gọi dậy cũng báo lỗi.
- Bắt đầu ngủ và lúc dậy thì phút lẻ của sức về 0. Sức đang 100 vẫn ngủ được, sức giữ ở 100 và phút lẻ bằng 0.
- Có chỉ số bằng 0 thì hiện chữ "mệt". Chỉ để báo, không chặn việc gì. Nhân vật không chết.

**Đồ ăn, đồ uống**

- Nhân vật mới có sẵn mỗi món một phần:

| Món | Loại | Hồi |
| --- | --- | --- |
| Bánh mì | Ăn | 30 no |
| Phở | Ăn | 40 no |
| Xôi | Ăn | 25 no |
| Nước lọc | Uống | 30 khát |
| Trà đá | Uống | 25 khát |
| Sữa đậu nành | Uống | 35 khát |

- Ăn hoặc uống xong thì túi bớt một phần. Chỉ số không vượt 100. Chỉ số đang 100 thì báo lỗi và giữ nguyên túi.
- Hết đồ là hết, chủ ý như vậy ở bản này. Cách kiếm thêm làm cùng chợ.

**Thoát game, xỉu và bệnh viện**

```mermaid
stateDiagram-v2
  state "Thức" as awake
  state "Ngủ" as asleep
  state "Ngủ, đã thoát" as away
  state "Xỉu" as fainted
  state "Nằm viện" as hospital
  [*] --> awake: tạo nhân vật
  awake --> asleep: ngủ, chỉ ở nhà
  asleep --> awake: dậy
  asleep --> away: thoát
  away --> awake: vào lại, ở nhà
  awake --> fainted: thoát
  fainted --> awake: vào lại, tại chỗ
  fainted --> hospital: đủ 5 phút
  hospital --> awake: vào lại, ở cổng bệnh viện
```

- Game Core nhận hai tin từ bên gọi: thoát và vào lại. Bấm nút thoát hay mất kết nối đều là thoát, luật như nhau. CLI có lệnh giả cả hai. Server sau này tự phát hiện.
- Thoát khi đang ngủ ở nhà: an toàn. Nhân vật ngủ tiếp ở nhà, người khác thấy đang ngủ, không lục soát được. Vào lại thì tỉnh dậy ở nhà.
- Thoát trong mọi trường hợp khác, kể cả ở nhà mà chưa ngủ: nhân vật xỉu tại chỗ, người cùng phòng thấy đang xỉu.
- Xỉu đủ 5 phút trong game thì xe cấp cứu chở vào bệnh viện. Nhân vật không còn trong phòng, không ai lục soát được nữa.
- Vào lại khi đã nằm viện: xuất hiện ở cổng bệnh viện. Vào lại khi còn đang xỉu: tỉnh dậy tại chỗ.
- Từ lúc thoát đến lúc vào lại: ba chỉ số và phút lẻ đóng băng, thế giới vẫn chạy. Lệnh điều khiển nhân vật đó báo lỗi, trừ vào lại. Biệt danh vẫn được giữ.
- Thoát khi đã thoát, vào lại khi đang chơi: báo lỗi.
- Game Core báo ra sự kiện để client vẽ hoạt ảnh, mỗi việc một sự kiện:
  - Xỉu: lúc thoát mà không ngủ.
  - Bị lấy đồ: mỗi lần có người lấy một phần.
  - Nhập viện: lúc xe cấp cứu chở đi.
  - Xuất viện: lúc vào lại sau khi đã nhập viện.
  - Tỉnh dậy: lúc gọi lệnh dậy, hoặc vào lại khi còn đang xỉu hay đang ngủ.

**Lục soát**

- Người đang chơi, đang thức, ở cùng phòng với người xỉu thì xem được túi của người đó và lấy đồ. Mỗi lệnh lấy một phần của một món. Được lấy đến khi hết túi.
- Đồ lấy được vào túi người lấy, túi người xỉu bớt đúng phần đó. Không mất chỉ số.
- Nhiều người cùng lục soát được. Ai lấy trước được trước.
- Người xỉu vào lại thì được báo ai đã lấy món gì.
- Lục soát người không xỉu, người khác phòng, chính mình, hoặc lấy món không có: báo lỗi.

**Phòng**

- Năm phòng: nhà, đường xóm, chợ, ao cá, cổng bệnh viện. Đường xóm thông với bốn phòng kia. Chỉ đi được sang phòng có lối thông.
- Xem được: ngày giờ của xóm, phòng đang đứng, ai ở cùng phòng, lối đi, chỉ số, túi đồ, đang thức, ngủ hay xỉu.
- Nhà là phòng chung của cả xóm.

**Lưu và báo lỗi**

- Lưu và chơi tiếp sau khi tắt CLI. Game Core chỉ đổi trạng thái ra dữ liệu và ngược lại. CLI đọc và ghi file.
- Lệnh sai hoặc không làm được: báo lý do bằng tiếng Việt, trạng thái giữ nguyên.

### Out of scope

- Nhiều người chơi qua mạng, chat, DB: feature server.
- Vóc dáng, tập gym, chạy, đi bộ, hơi, tốc độ riêng từng người: feature cơ thể, xem [foundation.md#in-scope](foundation.md#in-scope).
- Phát hiện mất kết nối thật: feature server.
- Tọa độ, đi từng ô trên bản đồ, hình ảnh, hoạt ảnh bác sĩ và xe cấp cứu: feature client.
- Tiền, mua bán, kiếm thêm đồ, lên cấp, mini game.

### Acceptance criteria

- [ ] Khi tạo "Mận", thì nhân vật đứng ở nhà, ba chỉ số đều 80, túi có mỗi món một phần.
- [ ] Khi đã có "Mận" mà tạo "mận", kể cả gõ bằng Unicode NFD, thì báo lỗi trùng tên và không thêm nhân vật. Khi tạo "Man", thì được.
- [ ] Khi tên có 1 hoặc 17 ký tự, hoặc có ký tự lạ như "@", thì báo lỗi. Khi tên có 2 hoặc 16 ký tự, thì được.
- [ ] Khi chờ 60 phút từ lúc mới tạo, thì no 75, khát 70, sức 75. Khi chờ 60 lần, mỗi lần 1 phút, thì kết quả y hệt.
- [ ] Khi tạo "Mận", chờ 5 phút, tạo "Tí", rồi chờ 1 phút, thì khát của Mận là 79, của Tí là 80.
- [ ] Khi vừa tạo mà chờ 6 phút, ngủ, dậy ngay, rồi chờ 6 phút, thì sức là 80. Chờ thêm 6 phút thì là 79.
- [ ] Khi tạo xóm lúc 21:00 ngày 29/12/2026 rồi chờ 180 phút, thì xóm là 00:00 ngày 30/12/2026.
- [ ] Khi chờ 0 hoặc 1441 phút, thì báo lỗi.
- [ ] Khi no 75 mà ăn bánh mì, thì no 100 và túi hết bánh mì. Khi ăn bánh mì lần nữa, thì báo lỗi và không gì thay đổi.
- [ ] Khi khát 20 mà uống trà đá, thì khát 45 và túi hết trà đá.
- [ ] Khi no 100 mà ăn phở, thì báo lỗi và túi vẫn còn phở.
- [ ] Khi chờ 1440 phút, thì ba chỉ số dừng ở 0, nhân vật hiện "mệt" và vẫn ăn, uống, ngủ, đi lại được.
- [ ] Khi sức 50 mà ngủ rồi chờ 60 phút, thì sức 80, no giảm 5, khát giảm 10. Người ở cùng nhà mà không ngủ thì sức giảm 5.
- [ ] Khi sức 100 mà ngủ rồi chờ 60 phút, thì sức vẫn 100, no giảm 5, khát giảm 10.
- [ ] Khi ngủ ở phòng khác nhà, thì báo lỗi. Khi đang ngủ mà ăn, uống hoặc đi, thì báo lỗi.
- [ ] Khi đang ở nhà mà vào thẳng chợ, thì báo lỗi. Khi ra đường xóm rồi vào chợ, thì vào được.
- [ ] Khi "Mận" ở chợ thoát, thì người ở chợ thấy Mận đang xỉu. Chờ 4 phút thì vẫn thấy. Chờ thêm 1 phút thì không còn. Mận vào lại thì đứng ở cổng bệnh viện, chỉ số y như lúc xỉu.
- [ ] Khi "Mận" ở chợ thoát rồi vào lại ngay, thì Mận tỉnh dậy ở chợ.
- [ ] Khi "Mận" ngủ ở nhà rồi thoát, chờ 60 phút, thì Mận vẫn ở nhà, không ai lục soát được. Mận vào lại thì thức ở nhà, chỉ số không đổi. Người chơi khác giảm chỉ số như thường.
- [ ] Khi "Mận" ở nhà mà chưa ngủ rồi thoát, thì Mận xỉu ở nhà.
- [ ] Khi "Mận" xỉu ở chợ và "Tí" ở chợ lấy phở của Mận, thì Tí có 2 phở, Mận còn 0. Lấy lần nữa thì báo lỗi. Mận vào lại thì được báo Tí đã lấy phở.
- [ ] Khi "Tí" lục soát người đang thức, đang ngủ, đã nằm viện hoặc ở phòng khác, thì báo lỗi và không gì thay đổi.
- [ ] Khi điều khiển nhân vật đang xỉu, nằm viện hoặc đã thoát, thì báo lỗi.
- [ ] Khi một nhân vật xỉu, bị lấy một món, nhập viện, xuất viện, thì có đúng bốn sự kiện theo thứ tự đó. Khi vào lại lúc còn đang xỉu, thì có sự kiện tỉnh dậy, không có xuất viện. Khi ngủ rồi gọi dậy, hoặc ngủ, thoát rồi vào lại, thì có đúng một sự kiện tỉnh dậy.
- [ ] Khi dậy mà không ngủ, thoát khi đã thoát, vào lại khi đang chơi, hoặc lục soát chính mình, thì báo lỗi và không gì thay đổi.
- [ ] Khi hai nhân vật ở cùng phòng, thì xem phòng thấy tên cả hai. Khi một người rời đi, thì không còn tên người đó.
- [ ] Khi tắt CLI rồi mở lại, thì ngày giờ của xóm, phòng, chỉ số, túi đồ và trạng thái như ngủ, xỉu, nằm viện y như trước khi tắt. Tắt CLI không tính là người chơi thoát.
- [ ] Khi file lưu bị hỏng, thì CLI báo lỗi và không ghi đè file đó.
- [ ] Khi chạy cùng chuỗi lệnh từ cùng trạng thái, thì kết quả giống hệt nhau.
