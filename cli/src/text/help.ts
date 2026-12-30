import type { Group } from "../args.ts";

type Entry = readonly [group: Group, usage: string, meaning: string];

const ENTRIES: readonly Entry[] = [
	["time", "game time", "Giờ trong game, ban ngày hay ban đêm"],
	["char", "game char create <tên>", "Tạo nhân vật, in mã"],
	["char", "game char list", "Mọi nhân vật, dấu * ở người đang chọn"],
	["char", "game char use <mã>", "Chọn nhân vật cho các lệnh sau"],
	["char", "game char consume <món>", "Ăn hoặc uống. eat, drink cũng được"],
	["char", "game char run | walk | stand", "Chạy, đi bộ, đứng yên"],
	["char", "game char sleep | wake", "Ngủ, dậy"],
	["char", "game char reset", "Để thử: làm lại nhân vật"],
	["body", "game body", "Cơ thể: hoạt động và bốn thanh"],
	["body", "game body set <chỉ số> <số>", "Để thử: đặt food, water, energy, breath"],
	["item", "game item list", "Mọi món ăn, đồ uống"],
	["event", "game event", "20 sự kiện gần nhất"],
	["world", "game world speed <số>", "Để thử: chạy nhanh gấp 1 đến 3600 lần"],
	["world", "game world pause | resume", "Để thử: dừng, chạy tiếp"],
	["world", "game world wait <số>s|m|h", "Để thử: chờ giây, phút, giờ"],
];

const OPTIONS: readonly string[] = [
	"--watch            theo dõi liên tục, dùng với time, body, event. Bấm Ctrl+C để thoát",
	"--log              cùng --watch, với time và body: in từng dòng, không vẽ đè",
	"--char <mã>        chọn nhân vật cho riêng lệnh này. body và event nhận nhiều mã: na,man",
];

export function helpLines(group: Group | null): readonly string[] {
	const shown = ENTRIES.filter(([entryGroup]) => group === null || entryGroup === group);
	const width = Math.max(...shown.map(([, usage]) => usage.length));
	const commands = shown.map(([, usage, meaning]) => `  ${usage.padEnd(width)}  ${meaning}`);
	return ["Lệnh:", ...commands, "", "Tùy chọn:", ...OPTIONS.map((option) => `  ${option}`)];
}
