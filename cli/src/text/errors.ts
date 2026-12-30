import { STATS, unreachable } from "@city/core";
import type { ParseError } from "../args.ts";
import type { Reply } from "../client.ts";
import type { ServerError } from "../protocol.ts";

export const BAD_PORT_TEXT = "PORT phải là số nguyên từ 1 đến 65535.";
export const LOST_TEXT = "Mất kết nối: thế giới đã tắt hoặc vừa mở lại. Gõ lại lệnh để xem tiếp.";

export function serverErrorText(error: ServerError): string {
	switch (error.kind) {
		case "bad-name":
			return "Tên cần 2 đến 16 ký tự, chỉ gồm chữ, số và dấu cách đơn ở giữa.";
		case "duplicate-name":
			return `Đã có nhân vật tên ${error.name}.`;
		case "too-many-characters":
			return `Thế giới đã đủ ${error.max} nhân vật.`;
		case "unknown-character":
			return `Không có nhân vật mã ${error.id}. Gõ "game char list" để xem.`;
		case "unknown-item":
			return `Không có món mã ${error.code}. Gõ "game item list" để xem.`;
		case "full":
			return "Đã đủ rồi, chưa dùng thêm món này được.";
		case "asleep":
			return 'Đang ngủ, chỉ dậy được. Gõ "game char wake".';
		case "already-awake":
			return "Đang thức sẵn rồi.";
		case "no-breath":
			return "Hết hơi, chưa chạy được. Đứng nghỉ một lát.";
		case "bad-points":
			return "Chỉ số cần số nguyên từ 0 đến 100.";
		case "bad-speed":
			return "Tốc độ cần số nguyên từ 1 đến 3600.";
		case "bad-wait":
			return "Chỉ chờ được từ 1 giây đến 24 giờ mỗi lần.";
		case "already-paused":
			return "Thế giới đang dừng sẵn rồi.";
		case "not-paused":
			return "Thế giới đang chạy sẵn rồi.";
		case "bad-request":
			return "Thế giới không hiểu lệnh này. Build lại CLI bằng npm run build.";
		default:
			return unreachable(error);
	}
}

export function replyErrorText(reply: Exclude<Reply, { kind: "ok" }>, port: number): string {
	switch (reply.kind) {
		case "unreachable":
			return `Chưa có thế giới nào chạy ở cổng ${port}. Mở terminal khác và gõ "npm run dev".`;
		case "timeout":
			return "Thế giới không trả lời.";
		case "stopped":
			return "Đã dừng.";
		case "not-a-world":
			return `Cổng ${port} đang có chương trình khác dùng, không phải thế giới này.`;
		default:
			return unreachable(reply);
	}
}

export function parseErrorText(error: ParseError): string {
	switch (error.kind) {
		case "unknown-command":
			return `Không có lệnh "game ${error.words}". Gõ "game help" để xem mọi lệnh.`;
		case "unknown-option":
			return `Không có tùy chọn ${error.option}. Gõ "game help" để xem.`;
		case "option-not-allowed":
			return `Lệnh này không dùng ${error.option}.`;
		case "missing-option-value":
			return `Sau ${error.option} cần mã nhân vật.`;
		case "log-without-watch":
			return "--log chỉ dùng cùng --watch.";
		case "one-character-only":
			return "Lệnh này chỉ nhận một nhân vật.";
		case "missing":
			return `Thiếu ${MISSING_LABELS[error.what]}.`;
		case "too-many-words":
			return `Thừa "${error.word}".`;
		case "bad-stat":
			return `Không có chỉ số ${error.text}. Chọn một trong: ${STATS.join(", ")}.`;
		case "bad-number":
			return `"${error.text}" không phải số nguyên.`;
		case "bad-duration":
			return `"${error.text}" không hợp lệ. Viết số nguyên kèm s, m hoặc h, như 30s, 20m, 1h.`;
		default:
			return unreachable(error);
	}
}

const MISSING_LABELS: Readonly<Record<Extract<ParseError, { kind: "missing" }>["what"], string>> = {
	name: "tên nhân vật",
	id: "mã nhân vật",
	item: 'mã món, gõ "game item list" để xem',
	stat: `chỉ số: ${STATS.join(", ")}`,
	points: "số điểm, từ 0 đến 100",
	speed: "tốc độ, từ 1 đến 3600",
	duration: "thời gian chờ, như 30s, 20m, 1h",
};
