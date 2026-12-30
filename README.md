# Thành phố

Tên tạm, chưa đặt tên game.

Game online 2D, nhìn từ trên xuống, giả lập đời sống trong một thành phố. Luật chơi nằm trong Game Core, tách khỏi giao diện.

## Đang ở đâu

| Phần | Spec | Trạng thái |
| --- | --- | --- |
| Game Core: cơ chế sinh học, đồ ăn, CLI | [game-core.md](.specs/game-core.md), [server.md](.specs/server.md), [cli.md](.specs/cli.md) | Xong, thử bằng lệnh `game` |
| Cơ thể: đồng hồ sinh học, vóc dáng, tập gym | Chưa có | Làm sau Game Core |
| Thành phố: nơi chốn, túi đồ, xỉu, bệnh viện | Chưa có | Làm sau cơ thể |
| Server cho nhiều người, DB | Chưa có | Làm sau thành phố |
| Client Godot: app điện thoại | Chưa có | Làm sau server |
| Mini game | Chưa có | Làm sau client |

## Chạy thử

Cần Node 26. Terminal 1:

```sh
npm ci
npm run build
npm link
npm run dev
```

Terminal 2, ở thư mục nào cũng được:

```sh
game char eat pho
game char run
game body --watch
game help
```

- Sửa cài đặt và món ăn: [settings.toml](data/settings.toml), [items.toml](data/items.toml). Sửa xong thì chạy lại `npm run dev`.
- Làm lại từ đầu: tắt `npm run dev`, xóa file `city.save.json`.

## Đọc gì trước

- [foundation.md](.specs/foundation.md): game là gì, phạm vi, giới hạn chung.
- [AGENTS.md](AGENTS.md): cách người và AI làm việc trong repo này.

## Bản quyền

Hình, tên và nội dung là gốc của dự án. Chưa có giấy phép mở.
