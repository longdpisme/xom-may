# Game Core

## Goals

Luật chơi chạy được mà chưa cần hình. An gõ lệnh trong CLI để thử nhân vật ăn, uống, nghỉ và vào phòng, trước khi làm server và client. CLI là công cụ thử cho người làm game. Người chơi vào game online qua server và client.

### In scope

**Nhân vật**

- Tạo bằng biệt danh. Cắt khoảng trắng hai đầu, chuẩn hóa Unicode NFC, rồi mới đếm: 2 đến 16 ký tự. Chỉ gồm chữ, số và dấu cách đơn ở giữa.
- Trùng tên trong xóm thì báo lỗi. So tên không phân biệt hoa thường, có phân biệt dấu: "Mận" trùng "mận", không trùng "Man".
- Chỉ có một thế giới, gọi là xóm. Mọi nhân vật ở chung xóm. CLI điều khiển từng nhân vật một.

**Chỉ số và thời gian**

- Ba chỉ số nguyên từ 0 đến 100: no, khát, sức. Số cao là tốt. Nhân vật mới có 80 mỗi chỉ số.
- Thời gian trong game tính bằng phút, trôi chung cho cả xóm. Game Core không đọc đồng hồ thật, bên gọi báo đã trôi bao nhiêu phút. CLI báo bằng lệnh chờ. Server sau này báo theo giờ thật. Không hành động nào của nhân vật làm thời gian trôi.
- Lệnh chờ: mỗi lần 1 đến 1440 phút.
- Tốc độ giảm: no 1 điểm mỗi 12 phút, khát 1 điểm mỗi 6 phút, sức 1 điểm mỗi 12 phút. Phút lẻ cộng dồn cho lần sau, tính riêng từng chỉ số của từng nhân vật, bằng 0 lúc mới tạo. Chỉ số đang ở 0 thì phút lẻ của nó về 0.
- Nghỉ là trạng thái, chỉ bắt đầu được ở nhà. Đang nghỉ thì sức tăng 1 điểm mỗi 2 phút thay vì giảm. No, khát vẫn giảm. Người khác không bị ảnh hưởng.
- Hết nghỉ khi gọi lệnh dậy hoặc khi rời nhà. Đang nghỉ vẫn ăn, uống được. Đang nghỉ mà nghỉ nữa, hoặc không nghỉ mà gọi dậy, thì báo lỗi.
- Bắt đầu nghỉ và hết nghỉ thì phút lẻ của sức về 0. Sức đang 100 vẫn nghỉ được, sức giữ ở 100 và phút lẻ bằng 0.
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

**Thoát game và bệnh viện**

- Game Core nhận ba tin từ bên gọi: thoát bình thường, mất kết nối, vào lại. CLI có lệnh giả cả ba. Server sau này tự phát hiện.
- Thoát bình thường: nhân vật rời khỏi xóm, không ai thấy. Vào lại thì đứng đúng phòng cũ.
- Mất kết nối: nhân vật xỉu tại chỗ, người cùng phòng thấy đang xỉu. Sau 1 phút trong game, xe cấp cứu chở vào bệnh viện, nhân vật không còn trong phòng.
- Vào lại khi đã nằm viện: xuất hiện ở cổng bệnh viện. Vào lại khi còn đang xỉu: tỉnh dậy tại chỗ.
- Xỉu không mất đồ, không mất điểm.
- Người đã thoát, đang xỉu hoặc nằm viện: ba chỉ số và phút lẻ đóng băng, thế giới vẫn chạy. Đang nghỉ thì hết nghỉ. Lệnh điều khiển nhân vật đó báo lỗi, trừ vào lại. Biệt danh vẫn được giữ.
- Tin không hợp trạng thái, như vào lại khi đang chơi: báo lỗi.
- Game Core báo ra sự kiện xỉu, xe cấp cứu đến, xuất viện, để client vẽ hoạt ảnh.

**Phòng**

- Năm phòng: nhà, đường xóm, chợ, ao cá, cổng bệnh viện. Đường xóm thông với bốn phòng kia. Chỉ đi được sang phòng có lối thông.
- Xem được: phòng đang đứng, ai ở cùng phòng, lối đi, chỉ số, túi đồ, có đang nghỉ không.
- Nhà là phòng chung của cả xóm.

**Lưu và báo lỗi**

- Lưu và chơi tiếp sau khi tắt CLI. Game Core chỉ đổi trạng thái ra dữ liệu và ngược lại. CLI đọc và ghi file.
- Lệnh sai hoặc không làm được: báo lý do bằng tiếng Việt, trạng thái giữ nguyên.

### Out of scope

- Nhiều người chơi qua mạng, chat, DB: feature server.
- Phát hiện mất kết nối thật: feature server.
- Tọa độ, đi từng ô trên bản đồ, hình ảnh, hoạt ảnh bác sĩ và xe cấp cứu: feature client.
- Tiền, mua bán, kiếm thêm đồ, lên cấp, mini game.

### Acceptance criteria

- [ ] Khi tạo "Mận", thì nhân vật đứng ở nhà, ba chỉ số đều 80, túi có mỗi món một phần.
- [ ] Khi đã có "Mận" mà tạo "mận", kể cả gõ bằng Unicode NFD, thì báo lỗi trùng tên và không thêm nhân vật. Khi tạo "Man", thì được.
- [ ] Khi tên có 1 hoặc 17 ký tự, hoặc có ký tự lạ như "@", thì báo lỗi. Khi tên có 2 hoặc 16 ký tự, thì được.
- [ ] Khi chờ 60 phút từ lúc mới tạo, thì no 75, khát 70, sức 75. Khi chờ 60 lần, mỗi lần 1 phút, thì kết quả y hệt.
- [ ] Khi tạo "Mận", chờ 5 phút, tạo "Tí", rồi chờ 1 phút, thì khát của Mận là 79, của Tí là 80.
- [ ] Khi vừa tạo mà chờ 6 phút, nghỉ, dậy ngay, rồi chờ 6 phút, thì sức là 80. Chờ thêm 6 phút thì là 79.
- [ ] Khi chờ 0 hoặc 1441 phút, thì báo lỗi.
- [ ] Khi no 75 mà ăn bánh mì, thì no 100 và túi hết bánh mì. Khi ăn bánh mì lần nữa, thì báo lỗi và không gì thay đổi.
- [ ] Khi khát 20 mà uống trà đá, thì khát 45 và túi hết trà đá.
- [ ] Khi no 100 mà ăn phở, thì báo lỗi và túi vẫn còn phở.
- [ ] Khi chờ 1440 phút, thì ba chỉ số dừng ở 0, nhân vật hiện "mệt" và vẫn ăn, uống, nghỉ, đi lại được.
- [ ] Khi sức 50 mà nghỉ rồi chờ 60 phút, thì sức 80, no giảm 5, khát giảm 10. Người ở cùng nhà mà không nghỉ thì sức giảm 5.
- [ ] Khi sức 100 mà nghỉ rồi chờ 60 phút, thì sức vẫn 100, no giảm 5, khát giảm 10.
- [ ] Khi nghỉ ở phòng khác nhà, thì báo lỗi. Khi đang nghỉ mà ra đường xóm, thì hết nghỉ.
- [ ] Khi đang ở nhà mà vào thẳng chợ, thì báo lỗi. Khi ra đường xóm rồi vào chợ, thì vào được.
- [ ] Khi "Mận" ở chợ mất kết nối, thì người ở chợ thấy Mận đang xỉu. Chờ 1 phút thì không còn thấy. Mận vào lại thì đứng ở cổng bệnh viện, đồ và chỉ số y như lúc xỉu.
- [ ] Khi "Mận" ở chợ mất kết nối rồi vào lại ngay, thì Mận tỉnh dậy ở chợ.
- [ ] Khi "Mận" ở chợ thoát bình thường, chờ 60 phút rồi vào lại, thì Mận ở chợ, chỉ số không đổi. Người chơi khác giảm chỉ số như thường.
- [ ] Khi điều khiển nhân vật đang xỉu, nằm viện hoặc đã thoát, thì báo lỗi.
- [ ] Khi một nhân vật xỉu, được chở đi, xuất viện, thì mỗi việc có đúng một sự kiện.
- [ ] Khi hai nhân vật ở cùng phòng, thì xem phòng thấy tên cả hai. Khi một người rời đi, thì không còn tên người đó.
- [ ] Khi tắt CLI rồi mở lại, thì phòng, chỉ số, túi đồ và trạng thái như nghỉ, xỉu, nằm viện y như trước khi tắt. Tắt CLI không tính là người chơi thoát.
- [ ] Khi file lưu bị hỏng, thì CLI báo lỗi và không ghi đè file đó.
- [ ] Khi chạy cùng chuỗi lệnh từ cùng trạng thái, thì kết quả giống hệt nhau.
