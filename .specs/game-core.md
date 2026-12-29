# Game Core

## Goals

Luật chơi chạy được mà chưa cần hình. An gõ lệnh trong CLI để thử nhân vật ăn, uống, nghỉ và vào phòng, trước khi làm server và client.

### In scope

- Tạo nhân vật bằng biệt danh, 2 đến 16 ký tự, có dấu tiếng Việt được. Trùng tên trong cùng một xóm thì báo lỗi, không phân biệt hoa thường.
- Một xóm có nhiều nhân vật. CLI điều khiển từng nhân vật một.
- Ba chỉ số từ 0 đến 100: no, khát, sức. Số cao là tốt. Nhân vật mới có 80 mỗi chỉ số.
- Chỉ số giảm theo thời gian trong game. Về 0 thì nhân vật mệt, không chết, vẫn ăn, uống, nghỉ và đi lại được.
- Bốn phòng: nhà, đường xóm, chợ, ao cá. Chỉ đi được sang phòng có lối thông. Đường xóm thông với ba phòng kia.
- Túi đồ. Nhân vật mới có sẵn 3 món ăn và 3 món uống. Ăn hoặc uống xong thì món đó mất khỏi túi.
- Nghỉ để hồi sức, chỉ nghỉ được ở nhà.
- Xem được: phòng đang đứng, ai ở cùng phòng, lối đi, chỉ số, túi đồ.
- Lưu và chơi tiếp sau khi tắt CLI. Thời gian không trôi khi đã tắt.
- Lệnh sai hoặc không làm được: báo lý do bằng tiếng Việt, trạng thái giữ nguyên.

### Out of scope

- Nhiều người chơi qua mạng, chat, DB: feature server.
- Tọa độ, đi từng ô trên bản đồ, hình ảnh: feature client.
- Tiền, mua bán, kiếm thêm đồ, lên cấp, mini game.

### Acceptance criteria

- [ ] Khi tạo nhân vật "Mận", thì nhân vật đứng ở nhà, ba chỉ số đều 80, túi có 3 món ăn và 3 món uống.
- [ ] Khi đã có "Mận" mà tạo "mận", thì báo lỗi trùng tên và không thêm nhân vật.
- [ ] Khi ăn một món có trong túi, thì chỉ số no tăng, không quá 100, và túi bớt đúng một món.
- [ ] Khi ăn món không có trong túi, thì báo lỗi và không gì thay đổi.
- [ ] Khi đang ở nhà mà vào thẳng chợ, thì báo lỗi. Khi đi ra đường xóm rồi vào chợ, thì vào được.
- [ ] Khi hai nhân vật ở cùng phòng, thì xem phòng thấy tên cả hai.
- [ ] Khi thời gian trong game trôi rất lâu, thì chỉ số dừng ở 0 và nhân vật vẫn ăn được.
- [ ] Khi nghỉ ở nhà, thì sức tăng. Khi nghỉ ở nơi khác, thì báo lỗi.
- [ ] Khi tắt CLI rồi mở lại, thì phòng, chỉ số và túi đồ y như trước khi tắt.
- [ ] Khi file lưu bị hỏng, thì CLI báo lỗi và không ghi đè file đó.
- [ ] Khi chạy cùng chuỗi lệnh từ cùng trạng thái, thì kết quả giống hệt nhau.
