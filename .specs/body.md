# Cơ thể

## Goals

Cách sống làm cơ thể thay đổi: ăn dư thì béo, bỏ đói thì gầy, tập thì to cơ. Bị thương thì chảy máu, mất nhiều máu, nhịn đói hay nhịn khát quá lâu thì xỉu, không ai cứu thì chết rồi hồi sinh ở bệnh viện. Mỗi nhân vật có giờ ngủ riêng. Thử bằng lệnh `game`, chưa cần hình.

Mở rộng bộ máy sức khỏe của [game-core.md](game-core.md). Nhịp tim, thân nhiệt, độ sạch, rượu, độc và chỉ số thẻ mở rộng tiếp ở [health.md](health.md). Luật nào không nhắc ở đây thì giữ như ở đó, chỗ đổi liệt kê ở cuối mục [In scope](#in-scope). Phút là phút thật ở tốc độ bình thường. Một ngày trong game dài 48 phút.

### In scope

**Mỡ và cơ**

- Thêm hai chỉ số `fat` và `muscle`, tính bằng kg. Mỡ từ 0 đến 40, cơ từ 13 đến 63. Cơ không về 0, vì tim phổi cũng là cơ. Có thanh, tăng giảm từng tick như các chỉ số khác. Khác một điểm: cao không phải lúc nào cũng tốt.
- Nhân vật mới có mỡ 12 kg, cơ 28 kg. Đây là mức bình thường.
- Mỡ đổi như sau. Các dòng đúng cùng lúc thì cộng lại:

| Khi | Mỡ, kg |
| --- | --- |
| Thanh no đã 100 mà đồ ăn vẫn ngấm | Cứ 25 điểm no dư thành 1 kg mỡ |
| Đi bộ | -0,04 mỗi phút |
| Tập | -0,08 mỗi phút |
| Chạy | -0,2 mỗi phút |
| No bằng 0 | -0,1 mỗi phút |
| Mỡ dưới 12, no từ 50 trở lên | +0,02 mỗi phút, tới 12 thì thôi |

- Cơ đổi theo dòng đầu tiên đúng:

| Khi | Cơ, kg |
| --- | --- |
| Đang tập, no và sức đều trên 0 | +0,25 mỗi phút |
| No bằng 0, mỡ bằng 0 | -0,125 mỗi phút |
| Cơ trên 28 | -0,02 mỗi phút, tới 28 thì thôi |
| Cơ dưới 28, no từ 50 trở lên | +0,025 mỗi phút, tới 28 thì thôi |

- Nước dư, sức dư không thành mỡ.
- Số trong game nhanh hơn người thật nhiều, để thấy cơ thể đổi trong vài ngày trong game.

**Chiều cao và cân nặng**

- Chiều cao là số riêng của từng nhân vật, chọn lúc tạo: số nguyên từ 140 đến 200 cm. Không ghi thì là 165. Sau đó không đổi, lệnh làm lại cũng giữ nguyên.
- Cân nặng tính ra, không lưu: 8 nhân bình phương chiều cao tính bằng mét, cộng mỡ, cộng cơ. Phần đầu là xương, da, nội tạng. Cao 165 cm, mỡ 12, cơ 28 thì nặng 61,8 kg.
- Chiều cao có ảnh hưởng chỉ số thẻ, xem [health.md#in-scope](health.md#in-scope). Chiều cao và cân nặng không ảnh hưởng tốc độ tăng giảm nào. Mỡ và cơ thì có.

**Tập**

- Thêm hoạt động thứ năm: tập, lệnh `game char train`. Giữ tới khi đổi, như đi bộ và chạy. Đang ngủ thì không tập được.
- Tốc độ khi tập, điểm mỗi phút: no -0,75, khát -1,5, sức -3, hơi -30.
- Hơi về 0 thì tự đứng nghỉ, có sự kiện hết hơi. Hơi 0 thì không tập được.
- Bản này tập ở đâu cũng được. Phòng gym là một nơi chốn, làm ở feature thành phố.

**Vóc dáng**

- Mốc của vóc dáng và máu ở dưới chỉnh được, xem [stats.md](stats.md).
- Vóc dáng suy ra từ mỡ và cơ, tính theo số trên thanh, lấy dòng đầu tiên đúng. Client sau này dùng để vẽ nhân vật:

| Vóc dáng | Điều kiện | Chữ hiện ra |
| --- | --- | --- |
| Béo | Mỡ từ 24 | `heavy` |
| To cơ | Cơ từ 43 | `muscular` |
| Gầy | Mỡ dưới 6, hoặc cơ dưới 21 | `thin` |
| Bình thường | Còn lại | `average` |

**Máu và vết thương**

- Thêm chỉ số `blood`, từ 0 đến 100, là phần trăm máu còn trong người. Nhân vật mới có 100. Khác với hơi: hơi là sức chạy trước mắt, máu là thương tích.
- Vết thương là một mục riêng: số thứ tự, chỗ bị thương, chảy bao nhiêu điểm máu mỗi phút, đã băng chưa. Chỗ bị thương: đầu, thân, tay trái, tay phải, chân trái, chân phải. Bản này chỗ nào cũng như nhau, chỉ để hiện.
- Máu giảm theo tổng tốc độ chảy của mọi vết.
- Băng: lệnh `game char bandage <n>`. Vết đã băng chỉ còn chảy một phần tư, sau 10 phút thì lành và biến mất. Không băng thì chảy mãi. Bản này băng không tốn đồ, vì chưa có túi. Đang ngủ thì không băng được.
- Không còn vết nào, no và khát đều trên 0, thì máu tự hồi 0,1 điểm mỗi phút.
- Mốc, tính theo số trên thanh:

| Máu | Chuyện gì xảy ra | Chữ hiện ra |
| --- | --- | --- |
| Dưới 85 | Choáng: tụt hơi nhanh hơn, hồi hơi và hồi sức chậm hơn | `dizzy` |
| Dưới 70 | Yếu: không chạy, không tập được. Đang chạy hay tập thì tự chuyển sang đi bộ | `weak`, thay cho `dizzy` |
| Dưới 60 | Xỉu | |
| Dưới 50 | Chết | |

- Trong game, vết thương do đánh nhau, xem [interactions.md](interactions.md). Lệnh `injure` là để thử. Có lệnh để thử: `game char injure <part> <bleed>`, số nguyên từ 1 đến 20 điểm mỗi phút, mỗi người tối đa 10 vết.

**Xỉu và chết**

- Mỗi nhân vật chỉ có hai trạng thái được lưu: sống và chết. Cuối mỗi tick, chỉ số xuống dưới mốc chết thì thành chết.
- Xỉu không phải trạng thái. Đó là nhãn tính từ chỉ số, như choáng và yếu: chỉ số dưới mốc xỉu, hoặc đang được cứu, thì là đang xỉu. Chỉ số đổi thì nhãn đổi ngay.
- Bắt đầu xỉu, tỉnh, chết, hồi sinh thì sinh một sự kiện, để ghi nhật ký và báo cho client. Sự kiện là kết quả, không phải nguyên nhân.
- Ba nguyên nhân của cơ thể. Ngộ độc, rượu và tim ở [health.md#in-scope](health.md#in-scope):

| Nguyên nhân | Xỉu khi | Chết khi |
| --- | --- | --- |
| Mất máu | Máu dưới 60 | Máu dưới 50 |
| Khát | Khát bằng 0 liên tục 48 phút | Khát bằng 0 liên tục 96 phút |
| Đói | No bằng 0, mỡ bằng 0, cơ dưới 18 | No, mỡ bằng 0, cơ bằng 13 |

- Mốc xỉu luôn cao hơn mốc chết, nên chỉ số giảm dần thì xỉu trước rồi mới chết. Đúng nhiều dòng thì lấy dòng trên.
- Đói không cần đồng hồ riêng: cơ thể đốt mỡ trước, hết mỡ mới đốt cơ. Người béo nhịn đói được lâu hơn. Người mới tạo bỏ ăn thì xỉu vì đói sau khoảng 9 giờ thật: no 80 hết sau 320 phút, mỡ 12 sau 120 phút, cơ từ 28 xuống dưới 18 sau 81 phút, tổng 521 phút. Khát thì tới trước nhiều.
- Đang xỉu: mọi chỉ số vẫn chạy như lúc đứng, đồ ăn vẫn ngấm. Đứng yên, không làm được gì, trừ người khác cứu và băng cho.
- Cứu: lệnh `game char revive <id>`, người cứu đứng gần, xem [interactions.md](interactions.md). Mọi vết đang hở được băng lại, rồi máu, no, khát mỗi thứ tăng đúng 10 điểm mỗi phút cho tới khi máu từ 65, no và khát từ 10 thì cứu xong. Say, đau bụng, tim nhanh thì phải hết đã, xem [health.md#in-scope](health.md#in-scope). Trong lúc đó vết thương không làm mất máu. Cứu hai lần thì báo lỗi.
- Tỉnh khi không còn nguyên nhân nào ở trên, và không còn đang được cứu. Tỉnh thì đứng dậy. Không ai cứu mà máu tự hồi tới 60 thì cũng tỉnh. Được cứu thì tỉnh ở máu 65, để không xỉu lại ngay.
- Chết: mọi thứ đứng yên 1 phút, rồi tự hồi sinh ở bệnh viện. Mọi lệnh cho nhân vật đều báo lỗi, trừ các lệnh để thử.
- Hồi sinh: no, khát, sức 50, hơi 100, máu 100, độ sạch 100, nhịp tim 70, thân nhiệt 37, hết rượu, hết độc, hết vết thương, hết đồ đang ngấm, đang đứng. Mỡ, cơ, khung giờ ngủ giữ nguyên.
- Bệnh viện mới là chữ trong sự kiện. Mất viện phí và đồ đang cầm thì làm khi có tiền, túi đồ và nơi chốn, ở feature thành phố.

```mermaid
stateDiagram-v2
  state "Sống" as alive
  state "Chết" as dead
  [*] --> alive
  alive --> dead: chỉ số xuống dưới mốc chết
  dead --> alive: sau 1 phút, ở bệnh viện
```

**Cơ thể quyết định tốc độ**

- Mọi ảnh hưởng gộp thành một phần trăm cho mỗi tốc độ, để không chồng lên nhau thành vòng xoáy. Ở mỡ 12, cơ 28, máu từ 85 thì là 100%:

| Tốc độ | Mỗi kg cơ trên 28 | Mỗi kg mỡ trên 12 | Máu dưới 85 |
| --- | --- | --- | --- |
| Tụt hơi | -1% | +1,25% | +50% |
| Hồi hơi, hồi sức | +1% | -1,25% | -50% |
| Đói | +1% | Không đổi | Không đổi |
| Khát, mệt | Không đổi | +1,25% | Không đổi |

- Sức dưới 20 thì hồi hơi thêm -50%, hồi sức không đổi.
- Say thì khát thêm +50%. Tim nhanh hơn mức cần thì tụt hơi thêm, xem [health.md#in-scope](health.md#in-scope). Choáng vì tim cũng tính như cột máu dưới 85.
- Dưới 28 kg cơ, 12 kg mỡ thì ngược dấu. Tính theo số kg nguyên, đã làm tròn lên. Cộng hết lại, rồi chặn trong khoảng 50% đến 150%.
- Với sức, tốc độ là: tốc độ gốc, nhân phần trăm vừa chặn, nhân 1,5 nếu đang trong khung giờ ngủ.
- Đây cũng là chỗ thói quen có tác dụng: tập đều thì hồi ngày càng nhanh, bỏ bê thì cơ tụt và hồi chậm lại. Không có thêm chỉ số ẩn nào.

**Đồng hồ sinh học**

- Mỗi nhân vật có một khung giờ ngủ dài 8 giờ trong game, tức 16 phút. Lúc đầu là 22:00 đến 06:00.
- Trong khung mà ngủ thì sức hồi nhanh gấp 1,5. Trong khung mà thức thì sức giảm nhanh gấp 1,5. Ngoài khung thì như cũ.
- Khung dời theo thói quen: khi dậy sau một giấc dài từ 4 giờ trong game, khung dời về phía giờ vừa bắt đầu ngủ, tối đa 1 giờ. Đi theo chiều gần hơn, bằng nhau thì dời muộn hơn.
- Lần dời sau phải cách lần dời trước ít nhất 20 giờ trong game, tính từ lúc dời. Không lấy 24 giờ, vì người dậy sớm dần mỗi ngày sẽ bị lỡ.
- Xỉu lúc đang ngủ thì giấc đó không tính.
- Không ép ngủ. Thức khuya thì mệt nhanh hơn. Mệt có tác dụng gì ở [stats.md#in-scope](stats.md#in-scope).

**Xem và thử**

- `game body` và khi theo dõi có thêm thanh mỡ, cơ, máu, vóc dáng, chiều cao, cân nặng, BMI, phần trăm mỡ, khung giờ ngủ, và mọi nhãn đang đúng cùng lúc. Đang xỉu hay chết thì hiện thay cho hoạt động, kèm nguyên nhân.
- `game char injuries` liệt kê vết thương.
- Lệnh đặt chỉ số nhận mọi mã chỉ số, chỉ nhận số nguyên. Lệnh làm lại đưa mọi thứ về như lúc đầu, kể cả người đang xỉu hay chết, và quên luôn lần dời khung giờ ngủ trước đó.
- Sự kiện mới: bắt đầu tập, đổi vóc dáng, dời khung giờ ngủ, bị thương, băng, lành, yếu nên phải đi bộ, xỉu, được cứu, tỉnh, chết, hồi sinh.
- Từ mới trên terminal:

| Khái niệm | Từ |
| --- | --- |
| Mỡ, cơ, máu | `fat`, `muscle`, `blood` |
| Tập | `training` |
| Vóc dáng | `physique` |
| Khung giờ ngủ | `sleep window` |
| Vết thương, băng, lành | `injury`, `bandaged`, `healed` |
| Đói, khát: no, khát bằng 0 | `hungry`, `thirsty` |
| Mệt, kiệt sức: sức dưới 20, sức bằng 0 | `tired`, `exhausted` |
| Choáng, yếu | `dizzy`, `weak` |
| Xỉu, chết | `unconscious`, `dead` |
| Cứu, đang được cứu | `revive`, `being revived` |
| Hồi sinh, bệnh viện | `respawn`, `hospital` |
| Mất máu, khát, đói, khi là nguyên nhân | `blood loss`, `thirst`, `hunger` |

**Đổi so với Game Core**

- Id nhân vật là số tự cấp 1, 2, 3, thay cho chữ sinh từ tên như `ba-tu`. Nhân vật cũ nhận số theo thứ tự tạo.
- Có mười hai chỉ số và năm hoạt động, thay vì bốn và bốn.
- Tốc độ không còn giống nhau cho mọi người, và các chỉ số ảnh hưởng tới nhau.
- Phần no dư thành mỡ, không mất đi.
- Nhân vật xỉu và chết được. Hồi sinh là ngoại lệ thứ tư được đặt thẳng chỉ số.
- Mệt không còn gộp với đói và khát. Đói và khát có nhãn riêng.
- Đồng hồ game có ảnh hưởng tới tốc độ của sức, qua khung giờ ngủ. Các chỉ số khác thì không.
- Bộ máy sức khỏe nhận thêm hai loại tin: giờ trong game, và vết thương, băng bó, cứu.
- Đổi số tick mỗi giây thì kết quả lệch chút ít, vì tốc độ đổi theo số trên thanh. Lệch dưới 1 điểm sau một giờ. Chờ một lần hay chia nhỏ thì vẫn y hệt.
- Thế giới của bản trước mở được, mỡ, cơ, máu, khung giờ ngủ lấy như nhân vật mới. Ai đang ngủ dở thì ngủ tiếp, nhưng giấc đó không dời khung, vì bản trước không ghi giờ bắt đầu ngủ.

### Out of scope

- Thứ gây thương tích, như té ngã, xe, đánh nhau. Tác dụng riêng của từng chỗ bị thương.
- Bệnh viện, viện phí, mất đồ, phòng gym, tiền tập: feature thành phố.
- Tự ngủ gục khi hết sức.
- Người cứu phải đứng gần: cần nơi chốn, làm ở feature thành phố. Bản này ai cũng cứu được.
- Thoát game thì cơ thể đứng yên: cần có đăng nhập, làm ở feature thành phố và server.
- Tâm trạng, thuốc, và các chỉ số khác trong mục [foundation.md#later](foundation.md#later).
- Giới tính, tuổi.
- Cà phê làm khó ngủ.

### Acceptance criteria

Mỗi tiêu chí dùng thế giới mới ở 06:00, chỉ có Na, 1 tick mỗi giây, trừ khi ghi khác. "Chờ" là lệnh chờ.

**Mỡ, cơ, tập, vóc dáng**

- [x] Khi vừa tạo, thì mỡ 12, cơ 28, máu 100, vóc dáng `average`, khung giờ ngủ 22:00 đến 06:00.
- [x] Khi đặt no 99, ăn phở rồi chờ 20 phút, thì no 100, mỡ 14 trên thanh.
- [x] Khi đặt no 50, ăn phở rồi chờ 20 phút, thì mỡ vẫn 12.
- [x] Khi đặt no 0 rồi chờ 4 phút, thì mỡ 11,6, cơ 28. Khi đặt thêm mỡ 0 rồi chờ 4 phút, thì cơ 27,5.
- [x] Khi đặt mỡ 20 rồi chạy 1 phút, thì hơi 34.
- [x] Khi đặt cơ 38 rồi chạy 1 phút, thì hơi 46.
- [x] Khi tập 2 phút, thì cơ 28,5. Khi tập mà no bằng 0, thì cơ không tăng.
- [x] Khi tập 4 phút, thì đang đứng và có sự kiện hết hơi. Khi hơi 0 mà gõ tập, thì báo lỗi.
- [x] Khi đặt cơ 43, thì vóc dáng là `muscular` và có một sự kiện đổi vóc dáng. Đặt thêm mỡ 24 thì là `heavy`. Mỡ 5 hoặc cơ 20 thì là `thin`.
- [x] Khi tạo nhân vật không ghi chiều cao, thì cao 165 cm, nặng 61,8 kg. Cao 180 cm thì nặng 65,9 kg. Thêm 10 kg mỡ thì nặng thêm đúng 10 kg. Cao 139, 201 hay 165,5 thì báo lỗi, không tạo.
- [x] Khi khát 100, sức 50 mà uống cà phê sữa, thì sau 10 phút sức cao hơn người không uống đúng 10. Khi khát và sức đều 100, thì báo đã đủ.

**Giờ ngủ**

- [x] Khi chờ tới 22:00, đặt sức 50 rồi ngủ 4 phút, thì sức 68.
- [x] Khi chờ tới 22:00, đặt sức 50 rồi đứng 8 phút, thì sức 40.
- [x] Khi chờ tới 10:00, đặt sức 50 rồi ngủ 4 phút, thì sức 62.
- [x] Khi chờ tới 22:00, đặt sức 50, cơ 48 rồi ngủ 5 phút, thì sức 77, vì hồi 3 x 120% x 1,5 mỗi phút.
- [x] Khi ngủ lúc 18:00 rồi dậy lúc 02:00, thì khung là 21:00 đến 05:00 và có một sự kiện. Ngủ rồi dậy sau 3 giờ trong game thì khung không đổi.
- [x] Khi khung vừa dời lúc 02:00, rồi ngủ 4 giờ và dậy lúc 21:00, thì khung không dời nữa. Dậy lúc 23:00 thì dời.

**Máu, xỉu, chết**

- [x] Khi bị một vết chảy 5 điểm mỗi phút rồi chờ 2 phút, thì máu 90. Băng rồi chờ 4 phút, thì máu 85. Chờ thêm 6 phút thì vết biến mất, có sự kiện lành.
- [x] Khi có vết đang chảy và máu 50, 69, 84, thì chạy lần lượt là: xỉu, báo lỗi yếu, chạy được nhưng tụt hơi nhanh gấp 1,5.
- [x] Khi đang chạy hay tập mà máu xuống dưới 70, thì chuyển sang đi bộ và có sự kiện.
- [x] Khi bị một vết 10 điểm mỗi phút và không ai cứu, thì có sự kiện xỉu, chết, rồi hồi sinh sau 1 phút với máu 100, mỡ và cơ như trước khi chết.
- [x] Khi đang xỉu vì mất máu mà được cứu, thì tỉnh lại, đang đứng, máu từ 65, và có sự kiện được cứu, tỉnh.
- [x] Khi đặt khát 0 rồi chờ 47 phút, thì còn sống. Chờ thêm 1 phút thì xỉu vì khát. Uống được trước đó thì tính lại từ đầu.
- [x] Khi đặt no 0, mỡ 0, cơ 17, thì xỉu vì đói ngay. Đặt cơ 13 thì chết ở tick tới.
- [x] Khi đang chạy mà đặt máu 55, thì xỉu ngay, đang đứng, có sự kiện xỉu. Đặt máu 60 thì có sự kiện tỉnh.
- [x] Khi đang xỉu, thì mọi lệnh thường báo lỗi, trừ băng và cứu. Khi đã chết, thì băng và cứu cũng báo lỗi. Khi đang sống mà cứu, thì báo lỗi.
- [x] Khi băng một vết không có, băng hai lần, hay gây vết thứ 11, thì báo lỗi và không gì thay đổi.
- [x] Khi khát, no và sức cùng bằng 0, thì hiện đủ `hungry`, `thirsty`, `exhausted`.

**Chung**

- [x] Khi chờ 10 ngày trong game một lần, hay chia thành từng phút, thì trạng thái và sự kiện y hệt nhau, kể cả khi có xỉu, chết, hồi sinh.
- [x] Khi đặt 1 hay 20 tick mỗi giây rồi chờ một giờ, vừa chạy vừa ngấm đồ ăn, thì mọi chỉ số lệch nhau dưới 1 điểm.
- [x] Khi giả lập nhiều ngày trong game, bắt đầu từ mỡ 12, cơ 28, thì đúng như dưới. Ca nào cũng ăn phở, uống nước lọc mỗi khi khát dưới 50, ngủ từ 22:00 đến 06:00, còn lại đứng yên, trừ khi ghi khác:
  - Ăn khi no và phần chờ ngấm cộng lại dưới 50: sau 30 ngày mỡ vẫn 12, cơ vẫn 28.
  - Đang thức thì ăn mỗi khi ăn được: thành `heavy` trong 4 đến 7 ngày.
  - Không ăn gì: thành `thin` trong 6 đến 9 ngày.
  - Ăn khi no và phần chờ ngấm cộng lại dưới 60. Từ 08:00 đến 16:00 thì tập, hết hơi thì đứng tới khi hơi 100 rồi tập tiếp: thành `muscular` trong 7 đến 16 ngày.
- [x] Khi tắt thế giới rồi mở lại, thì mỡ, cơ, máu, vết thương, đang được cứu, chết, khung giờ ngủ như lần lưu cuối.
- [x] Khi mở bằng DB có người đang xỉu của bản trước, thì người đó là sống, chỉ số và việc đang được cứu còn nguyên.
- [x] Khi mở bằng DB của bản trước, thì no, khát, sức, hơi và đồ đang ngấm còn nguyên, id là số, cao 165 cm, mỡ 12, cơ 28, máu 100, khung ngủ từ 22:00. Người đang ngủ vẫn ngủ, không có giờ bắt đầu ngủ.
- [x] Khi gõ `game body`, thì thấy mười hai thanh, vóc dáng, chiều cao, cân nặng, khung giờ ngủ, mọi nhãn đang đúng và mọi vết thương.

## Solution

### Approach

**Trong `core`**

```text
core/src/health/body.ts           Cơ thể mới, cơ thể sau hồi sinh.
core/src/health/rates.ts          Một phần trăm cho mỗi tốc độ, nhân vào tốc độ gốc.
core/src/health/step.ts           Một tick: ngấm, cộng trừ, chặn, vết thương, đếm lúc khát.
core/src/health/injuries.ts       Vết thương: thêm, băng, chảy, lành.
core/src/health/life.ts           Sống hay chết, và nhãn xỉu, tính từ chỉ số.
core/src/health/rhythm.ts         Khung giờ ngủ, và lúc nào thì dời.
core/src/health/signs.ts          Vóc dáng và các nhãn, suy ra từ chỉ số.
core/src/characters/act.ts        Lệnh cho một nhân vật, chia theo trạng thái.
core/src/characters/tick.ts       Một tick của một nhân vật, và các sự kiện.
core/src/characters/save-body.ts  Kiểm cơ thể đọc từ file lưu.
```

```ts
type Life =
	| { kind: "alive" }
	| { kind: "dead"; since: number; cause: Cause };
// Đủ sáu nguyên nhân ở health.md.
type Cause = "blood-loss" | "poisoning" | "alcohol" | "heart" | "thirst" | "hunger";

// Không lưu. null là đang tỉnh.
type Faint = { readonly cause: Cause | null; readonly reviving: boolean };

type Injury = {
	readonly id: number;
	readonly part: BodyPart;
	readonly bleed: number;
	readonly care: { kind: "open" } | { kind: "bandaged"; left: number };
};
```

- `nextLife` là hàm thuần, `switch (life.kind)` đủ nhánh. `faintOf(body, stats)` trả về nhãn xỉu. `characters` so trước và sau để sinh sự kiện.
- `reviving` nằm trong `Body`, vì đang được cứu thì không suy ra được từ chỉ số. Cứu xong thì tự tắt.
- Lệnh chia theo thứ tự: chết, xỉu, ngủ, thức. Mỗi trường hợp một hàm, mỗi hàm một `switch` đủ nhánh.
- Thứ tự một tick: đồng hồ game, chỉ số và vết thương, sống hay chết, hết hơi, quá yếu hay quá mệt, xỉu hay tỉnh, vóc dáng. Đang xỉu thì bỏ qua bước hết hơi.
- Nhãn không lưu, chỉ tính lúc xem.
- `advance` và `apply` nhận thêm cài đặt đồng hồ, vì khung giờ ngủ cần giờ trong game. Bộ máy sức khỏe chỉ nhận một số: phút trong game từ đầu thế giới. Nó vẫn không biết đồng hồ là gì.
- Một điểm từ 14400 thành 14400000 phần, để 1% của tốc độ nhỏ nhất vẫn là số nguyên hoặc làm tròn không đáng kể. Mỗi tick làm tròn một lần, nên chia lần chờ kiểu nào cũng ra một kết quả.
- Tốc độ đang hiện lấy bằng phần thay đổi của tick tới, đổi ra mỗi phút. Không còn công thức thứ hai để lệch với luật.

**Trong DB**

Bước nâng cấp thứ hai. Bước thứ ba đổi `character_vitals` thành `character_stats`, chuyển `dry_units` sang `characters`, đổi tên `aided` thành `reviving`, xem [stats.md#approach](stats.md#approach). Bước thứ tư đổi mọi người đang `unconscious` thành `alive`. Bước thứ năm thêm `height`, người cũ cao 165 cm, và đổi mỡ, cơ ra kg. Bước thứ sáu thêm `racing_units`, xem [health.md#approach](health.md#approach):

```mermaid
erDiagram
  characters {
    int id PK
    int position
    text name
    int height "cm"
    text activity
    text life "alive, dead"
    int life_since "trống khi sống"
    text life_cause "trống khi sống"
    int reviving "0 hoặc 1"
    int sleep_start "phút trong ngày"
    int asleep_at "trống khi thức"
    int sleep_shifted_at "trống khi chưa dời"
    int dry_units "đã khát bằng 0 bao lâu"
    int racing_units "nhịp tim đã từ 180 bao lâu"
  }
  injuries {
    int character_id PK, FK
    int id PK
    text part
    int bleed
    int healing_left "trống khi chưa băng"
  }
  characters ||--o{ injuries : ""
```

- Id nhân vật đổi từ chữ sang số, nên các bảng nhân vật được tạo lại rồi chép dữ liệu sang.
- Bốn cột chỉ số chuyển từ `characters` sang `character_vitals`, nhân 1000. Đồ đang ngấm cũng nhân 1000.
- Cột trống được thì chỉ vì có trạng thái không cần nó. `core` kiểm lại khi đọc: sống mà có nguyên nhân, hay chết mà thiếu, là dữ liệu sai.

**Trong CLI**

- Thêm lệnh `train`, `injuries`, `bandage`, `revive`, `injure`. `injuries` hỏi server như `game body`, rồi chỉ in phần vết thương.
- Khung theo dõi có thêm ba dòng dưới tên, xem [cli.md#approach](cli.md#approach).

**Spec cũ bị đổi**

- [game-core.md](game-core.md): hoạt động, nhãn, tốc độ, kiểu dữ liệu và id nhân vật.
- [cli.md](cli.md): lệnh mới, mẫu màn hình, `--char` nhận số.
- [server.md](server.md), [database.md](database.md): thời gian chờ, bảng của nhân vật.
- [foundation.md](foundation.md): thêm phòng gym, chuyển luật thoát game sang thành phố, bỏ câu hỏi đã chốt.
- [README.md](../README.md): giới thiệu và lệnh khớp với bản mới.

**Kiểm**

- Luật test ở `core`. Giả lập nhiều ngày chạy bằng lệnh thật trong `core`, không gọi tắt vào bộ máy sức khỏe.
- Nâng cấp test bằng một DB tạo từ đúng bước nâng cấp thứ nhất.

### Decisions

- **Chỉ lưu sống và chết, xỉu là nhãn.** Why: An chốt. Nhìn chỉ số là biết, code nhẹ hơn, không có hai nơi để lệch nhau. Chết vẫn phải lưu, vì cần giờ chết để hồi sinh, và chỉ số tăng lại không làm người chết sống dậy. Rejected: lưu xỉu thành trạng thái riêng. Cái giá: không biết xỉu từ lúc nào, và không ép ai xỉu khi chỉ số còn tốt. Feature thành phố cần cả hai cho người thoát game, nên sẽ lưu giờ thoát ở nhân vật, và nhãn xỉu tính thêm từ giờ đó. Không cần thêm trạng thái.
- **Trạng thái tính từ chỉ số ở mỗi tick, sự kiện chỉ để báo.** Why: nhìn chỉ số là biết trạng thái phải là gì, mở lại file lưu không bao giờ lệch, chia lần chờ kiểu nào cũng như nhau. Rejected: chỉ số bắn sự kiện, sự kiện đổi trạng thái, vì lỡ hay lặp một sự kiện là sai mãi.
- **Hồi sinh như GTA.** Why: An chốt. Người chơi không mất nhân vật. Rejected: chết hẳn, vì dễ làm người chơi bỏ game.
- **Máu là phần trăm máu thật, vết thương là tốc độ chảy.** Why: An muốn theo người thật, và có khoảng thời gian để cứu. Rejected: thanh máu trừ thẳng khi trúng đòn, vì không có lúc nào để cứu.
- **Cứu làm chỉ số tăng dần, không đặt thẳng.** Why: giữ luật chung là mọi chỉ số tăng giảm dần. Rejected: tỉnh ngay, vì chỉ số còn dưới mốc nên tick sau lại xỉu.
- **Mọi ảnh hưởng gộp vào một phần trăm có chặn.** Why: thêm rượu, nhịp tim, hay tâm trạng sau này chỉ là thêm một số cộng vào, không thành vòng xoáy. Rejected: nhân dồn từng hệ số.
- **Đói dùng mỡ và cơ, khát dùng bộ đếm.** Why: mỡ và cơ đã là phần dự trữ của cơ thể, còn nước thì không có gì dự trữ. Rejected: bộ đếm cho cả hai, vì béo hay gầy sẽ nhịn đói như nhau.
- **Giá trị chỉ số nằm ở bảng `character_stats`, mỗi giá trị một dòng.** Why: chỉ số là một bảng riêng để chỉnh được, nhân vật nối với nó nhiều nhiều. Rejected: mỗi chỉ số một cột, vì thêm chỉ số là đổi cấu trúc bảng, và không gắn được với định nghĩa của nó.
- **Cân nặng tính ra, không lưu.** Why: chỉ có một nơi giữ mỡ và cơ, không bao giờ lệch. Rejected: cân nặng cũng là chỉ số, vì ăn một món phải sửa hai chỗ.
- **Chiều cao là cột của nhân vật.** Why: không đổi theo từng tick, không có tốc độ, không có mốc. Rejected: là chỉ số, vì mọi cột của bảng chỉ số đều vô nghĩa với nó.
