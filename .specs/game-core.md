# Game Core

## Goals

Luật chơi chạy được mà chưa cần hình. An gõ lệnh trong CLI để thử nhân vật ăn, uống, nghỉ và vào phòng, trước khi làm server và client.

### In scope

**Nhân vật**

- Tạo bằng biệt danh. Cắt khoảng trắng hai đầu, chuẩn hóa Unicode NFC, rồi mới đếm: 2 đến 16 ký tự. Chỉ gồm chữ, số và dấu cách đơn ở giữa.
- Trùng tên trong xóm thì báo lỗi. So tên không phân biệt hoa thường, có phân biệt dấu: "Mận" trùng "mận", không trùng "Man".
- Chỉ có một thế giới, gọi là xóm. Mọi nhân vật ở chung xóm. CLI điều khiển từng nhân vật một.

**Chỉ số và thời gian**

- Ba chỉ số nguyên từ 0 đến 100: no, khát, sức. Số cao là tốt. Nhân vật mới có 80 mỗi chỉ số.
- Thời gian trong game chỉ trôi khi có lệnh chờ hoặc nghỉ, tính bằng phút, trôi chung cho cả xóm. Các lệnh khác không tốn thời gian. Đồng hồ thật không ảnh hưởng.
- Chờ: mỗi lần 1 đến 1440 phút.
- Tốc độ giảm: no 1 điểm mỗi 12 phút, khát 1 điểm mỗi 6 phút, sức 1 điểm mỗi 12 phút. Phút lẻ cộng dồn cho lần sau, tính riêng từng chỉ số của từng nhân vật, bằng 0 lúc mới tạo. Chỉ số đang ở 0 thì phút lẻ của nó về 0.
- Nghỉ: chỉ ở nhà, mỗi lần 60 phút. Người nghỉ được cộng 30 sức và không bị giảm sức trong lúc đó, phút lẻ của sức giữ nguyên. No, khát của người nghỉ vẫn giảm. Nhân vật khác giảm như khi chờ 60 phút.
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

- Ăn hoặc uống xong thì túi bớt một phần. Chỉ số không vượt 100.
- Hết đồ là hết, chủ ý như vậy ở bản này. Cách kiếm thêm làm cùng chợ.

**Phòng**

- Bốn phòng: nhà, đường xóm, chợ, ao cá. Đường xóm thông với ba phòng kia. Chỉ đi được sang phòng có lối thông.
- Xem được: phòng đang đứng, ai ở cùng phòng, lối đi, chỉ số, túi đồ.
- Nhà là phòng chung của cả xóm.

**Lưu và báo lỗi**

- Lưu và chơi tiếp sau khi tắt CLI. Game Core chỉ đổi trạng thái ra dữ liệu và ngược lại. CLI đọc và ghi file.
- Lệnh sai hoặc không làm được: báo lý do bằng tiếng Việt, trạng thái giữ nguyên.

### Out of scope

- Nhiều người chơi qua mạng, chat, DB: feature server.
- Tọa độ, đi từng ô trên bản đồ, hình ảnh: feature client.
- Tiền, mua bán, kiếm thêm đồ, lên cấp, mini game.

### Acceptance criteria

- [ ] Khi tạo "Mận", thì nhân vật đứng ở nhà, ba chỉ số đều 80, túi có mỗi món một phần.
- [ ] Khi đã có "Mận" mà tạo "mận", kể cả gõ bằng Unicode NFD, thì báo lỗi trùng tên và không thêm nhân vật. Khi tạo "Man", thì được.
- [ ] Khi tên có 1 hoặc 17 ký tự, hoặc có ký tự lạ như "@", thì báo lỗi. Khi tên có 2 hoặc 16 ký tự, thì được.
- [ ] Khi chờ 60 phút từ lúc mới tạo, thì no 75, khát 70, sức 75. Khi chờ 60 lần, mỗi lần 1 phút, thì kết quả y hệt.
- [ ] Khi tạo "Mận", chờ 5 phút, tạo "Tí", rồi chờ 1 phút, thì khát của Mận là 79, của Tí là 80.
- [ ] Khi chờ 6 phút, nghỉ, rồi chờ 6 phút từ lúc mới tạo, thì sức là 99.
- [ ] Khi chờ 0 hoặc 1441 phút, thì báo lỗi.
- [ ] Khi no 75 mà ăn bánh mì, thì no 100 và túi hết bánh mì. Khi ăn bánh mì lần nữa, thì báo lỗi và không gì thay đổi.
- [ ] Khi khát 20 mà uống trà đá, thì khát 45 và túi hết trà đá.
- [ ] Khi chờ 1440 phút, thì ba chỉ số dừng ở 0, nhân vật hiện "mệt" và vẫn ăn, uống, nghỉ, đi lại được.
- [ ] Khi sức 50 mà nghỉ ở nhà, thì sức 80, no giảm 5, khát giảm 10. Khi nghỉ ở phòng khác, thì báo lỗi.
- [ ] Khi đang ở nhà mà vào thẳng chợ, thì báo lỗi. Khi ra đường xóm rồi vào chợ, thì vào được.
- [ ] Khi hai nhân vật ở cùng phòng, thì xem phòng thấy tên cả hai. Khi một người rời đi, thì không còn tên người đó.
- [ ] Khi tắt CLI rồi mở lại, thì phòng, chỉ số và túi đồ y như trước khi tắt.
- [ ] Khi file lưu bị hỏng, thì CLI báo lỗi và không ghi đè file đó.
- [ ] Khi chạy cùng chuỗi lệnh từ cùng trạng thái, thì kết quả giống hệt nhau.
