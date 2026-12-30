# Cơ thể

## Goals

Cách sống làm cơ thể thay đổi: ăn dư thì béo, bỏ đói thì gầy, tập thì to cơ. Cơ thể thay đổi thì sức chịu đựng cũng đổi. Mỗi nhân vật có giờ ngủ riêng. Thử bằng lệnh `game`, chưa cần hình.

Mở rộng bộ máy sức khỏe của [game-core.md](game-core.md). Luật nào không nhắc ở đây thì giữ như ở đó, chỗ đổi liệt kê ở cuối mục [In scope](#in-scope). Phút là phút thật ở tốc độ bình thường. Một ngày trong game dài 48 phút.

### In scope

**Mỡ và cơ**

- Thêm hai chỉ số `fat` và `muscle`, từ 0 đến 100, có thanh, tăng giảm từng tick như các chỉ số khác. Khác một điểm: cao không phải lúc nào cũng tốt.
- Nhân vật mới có mỡ 30, cơ 30. Đây là mức bình thường.
- Mỡ đổi như sau. Các dòng đúng cùng lúc thì cộng lại:

| Khi | Mỡ |
| --- | --- |
| Thanh no đã 100 mà đồ ăn vẫn ngấm | Cứ 10 điểm no dư thành 1 điểm mỡ |
| Đi bộ | -0,1 mỗi phút |
| Tập | -0,2 mỗi phút |
| Chạy | -0,5 mỗi phút |
| No bằng 0 | -0,25 mỗi phút |
| Mỡ dưới 30, no từ 50 trở lên | +0,05 mỗi phút |

- Cơ đổi theo dòng đầu tiên đúng:

| Khi | Cơ |
| --- | --- |
| Đang tập, no và sức đều trên 0 | +0,5 mỗi phút |
| No bằng 0, mỡ bằng 0 | -0,25 mỗi phút |
| Cơ trên 30 | -0,04 mỗi phút |
| Cơ dưới 30, no từ 50 trở lên | +0,05 mỗi phút |

- Nước dư không thành mỡ.
- Mỡ, cơ về 0 thì dừng ở đó. Nhân vật không chết.

**Tập**

- Thêm hoạt động thứ năm: tập, lệnh `game char train`. Giữ tới khi đổi, như đi bộ và chạy. Đang ngủ thì không tập được.
- Tốc độ khi tập, điểm mỗi phút: no -0,75, khát -1,5, sức -1, hơi -30.
- Hơi về 0 thì tự đứng nghỉ, có sự kiện hết hơi. Hơi 0 thì không tập được.
- Bản này tập ở đâu cũng được. Phòng gym là một nơi chốn, làm ở feature thành phố.

**Vóc dáng**

- Vóc dáng suy ra từ mỡ và cơ, tính theo số trên thanh, lấy dòng đầu tiên đúng. Client sau này dùng để vẽ nhân vật:

| Vóc dáng | Điều kiện | Chữ hiện ra |
| --- | --- | --- |
| Béo | Mỡ từ 60 | `heavy` |
| To cơ | Cơ từ 60 | `muscular` |
| Gầy | Mỡ hoặc cơ dưới 15 | `thin` |
| Bình thường | Còn lại | `average` |

**Cơ thể quyết định tốc độ**

- Ở mỡ 30, cơ 30 thì tốc độ như Game Core. Lệch khỏi mức đó thì mỗi điểm đổi 0,5%:

| Tốc độ | Mỗi điểm cơ trên 30 | Mỗi điểm mỡ trên 30 |
| --- | --- | --- |
| Tụt hơi | -0,5% | +0,5% |
| Hồi hơi, hồi sức | +0,5% | -0,5% |
| Đói | +0,5% | Không đổi |
| Khát, mệt | Không đổi | +0,5% |

- Dưới 30 thì ngược dấu. Tính theo số trên thanh, đã làm tròn lên. Cộng phần của cơ và mỡ, rồi chặn trong khoảng 50% đến 150%.
- Với sức, tốc độ là: tốc độ gốc, nhân phần trăm vừa chặn, nhân 1,5 nếu đang trong khung giờ ngủ.
- Đây cũng là chỗ thói quen có tác dụng: tập đều thì hồi ngày càng nhanh, bỏ bê thì cơ tụt và hồi chậm lại. Không có thêm chỉ số ẩn nào.

**Đồng hồ sinh học**

- Mỗi nhân vật có một khung giờ ngủ dài 8 giờ trong game, tức 16 phút. Lúc đầu là 22:00 đến 06:00.
- Trong khung mà ngủ thì sức hồi nhanh gấp 1,5. Trong khung mà thức thì sức giảm nhanh gấp 1,5. Ngoài khung thì như cũ.
- Khung dời theo thói quen: khi dậy sau một giấc dài từ 4 giờ trong game, khung dời về phía giờ vừa bắt đầu ngủ, tối đa 1 giờ. Đi theo chiều gần hơn, bằng nhau thì dời muộn hơn.
- Lần dời sau phải cách lần dời trước ít nhất 20 giờ trong game, tính từ lúc dời. Không lấy 24 giờ, vì người dậy sớm dần mỗi ngày sẽ bị lỡ.
- Không ép ngủ. Thức khuya chỉ mệt nhanh hơn.

**Xem và thử**

- `game body` và khi theo dõi có thêm thanh mỡ, cơ, vóc dáng, và khung giờ ngủ.
- Sự kiện mới: bắt đầu tập, đổi vóc dáng, dời khung giờ ngủ.
- Lệnh đặt chỉ số nhận thêm `fat`, `muscle`. Lệnh làm lại đưa mỡ, cơ, khung giờ ngủ về như lúc đầu.
- Từ mới trên terminal:

| Khái niệm | Từ |
| --- | --- |
| Mỡ, cơ | `fat`, `muscle` |
| Tập | `training` |
| Vóc dáng | `physique` |
| Khung giờ ngủ | `sleep window` |

**Đổi so với Game Core**

- Có sáu chỉ số và năm hoạt động, thay vì bốn và bốn.
- Tốc độ không còn giống nhau cho mọi người.
- Phần no dư thành mỡ, không mất đi.
- Đồng hồ game có ảnh hưởng tới tốc độ của sức, qua khung giờ ngủ. Các chỉ số khác thì không.
- Bộ máy sức khỏe nhận thêm loại tin thứ ba: giờ trong game.
- Tiêu chí "sức 50, ngủ 60 phút" ở [game-core.md](game-core.md) đổi từ 80 thành 84. 60 phút thật là 30 giờ trong game, từ 06:00 tới 12:00 hôm sau, nên có 16 phút nằm trong khung: 16 x 0,75 + 44 x 0,5 = 34.

### Out of scope

- Phòng gym, máy tập, tiền tập: feature thành phố.
- Ngủ gục khi hết sức, xỉu vì đói khát: chưa chốt.
- Thoát game thì cơ thể đứng yên: cần có đăng nhập, làm ở feature thành phố và server.
- Bệnh, tinh thần, vệ sinh và các chỉ số khác trong mục [foundation.md#later](foundation.md#later).
- Chiều cao, giới tính, tuổi.
- Mở file lưu của bản cũ, vì mới là bản thử. `npm run dev` báo lỗi kèm đường dẫn, nhắc xóa file để có thế giới mới, và không đụng file đó.

### Acceptance criteria

Mỗi tiêu chí dùng thế giới mới ở 06:00, chỉ có Na, trừ khi ghi khác. "Chờ" là lệnh chờ.

- [ ] Khi vừa tạo, thì mỡ 30, cơ 30, vóc dáng `average`, khung giờ ngủ 22:00 đến 06:00.
- [ ] Khi đặt no 99, ăn phở rồi chờ 20 phút, thì no 100, mỡ 34.
- [ ] Khi đặt no 50, ăn phở rồi chờ 20 phút, thì mỡ vẫn 30.
- [ ] Khi đặt no 0 rồi chờ 4 phút, thì mỡ 29, cơ 30. Khi đặt thêm mỡ 0 rồi chờ 4 phút, thì cơ 29.
- [ ] Khi đặt mỡ 50 rồi chạy 1 phút, thì hơi 34.
- [ ] Khi đặt cơ 50 rồi chạy 1 phút, thì hơi 46.
- [ ] Khi tập 2 phút, thì cơ 31. Khi tập mà no bằng 0, thì cơ không tăng.
- [ ] Khi tập 4 phút, thì đang đứng và có sự kiện hết hơi. Khi hơi 0 mà gõ tập, thì báo lỗi.
- [ ] Khi đặt cơ 60, thì vóc dáng là `muscular` và có một sự kiện đổi vóc dáng. Đặt thêm mỡ 60 thì là `heavy`. Đặt mỡ 14, cơ 30 thì là `thin`.
- [ ] Khi chờ tới 22:00, đặt sức 50 rồi ngủ 4 phút, thì sức 53.
- [ ] Khi chờ tới 22:00, đặt sức 50 rồi đứng 8 phút, thì sức 47.
- [ ] Khi chờ tới 10:00, đặt sức 50 rồi ngủ 4 phút, thì sức 52.
- [ ] Khi chờ tới 22:00, đặt sức 50, cơ 70 rồi ngủ 16 phút, thì sức 65, vì hồi 0,5 x 120% x 1,5 mỗi phút.
- [ ] Khi ngủ lúc 18:00 rồi dậy lúc 02:00, thì khung là 21:00 đến 05:00 và có một sự kiện. Ngủ rồi dậy sau 3 giờ trong game thì khung không đổi.
- [ ] Khi khung vừa dời lúc 02:00, rồi ngủ 4 giờ và dậy lúc 21:00, thì khung không dời nữa. Dậy lúc 23:00 thì dời.
- [ ] Khi chờ 10 ngày trong game một lần, hay chia thành từng phút, thì trạng thái và sự kiện y hệt nhau. Đặt 1 hay 20 tick mỗi giây cũng vậy.
- [ ] Khi giả lập nhiều ngày trong game, bắt đầu từ mỡ 30, cơ 30, thì đúng như dưới. Ca nào cũng chỉ ăn phở, không uống, ngủ từ 22:00 đến 06:00, còn lại đứng yên, trừ khi ghi khác:
  - Ăn khi no và phần chờ ngấm cộng lại dưới 50: sau 30 ngày mỡ và cơ vẫn 30.
  - Đang thức thì ăn mỗi khi ăn được: thành `heavy` trong 4 đến 7 ngày.
  - Không ăn gì: thành `thin` trong 6 đến 9 ngày.
  - Ăn khi no và phần chờ ngấm cộng lại dưới 60. Từ 08:00 đến 16:00 thì tập, hết hơi thì đứng tới khi hơi 100 rồi tập tiếp: thành `muscular` trong 8 đến 16 ngày.
- [ ] Khi tắt thế giới rồi mở lại, thì mỡ, cơ, khung giờ ngủ như lần lưu cuối.
- [ ] Khi mở bằng file lưu của bản trước, thì `npm run dev` báo lỗi kèm đường dẫn, nhắc xóa file, và file không đổi.
