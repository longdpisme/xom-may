import {
	existsSync,
	readFileSync,
	symlinkSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, test } from "vitest";
import { lines } from "../cli/test/harness.ts";
import {
	type Folder,
	makeFolder,
	openCity,
	readTables,
	SETTINGS,
	tryStart,
} from "./harness.ts";

function editFile(path: string, from: string, to: string): void {
	const text = readFileSync(path, "utf8");
	expect(text).toContain(from);
	writeFileSync(path, text.replace(from, to));
}

function runSql(path: string, sql: string): void {
	const db = new DatabaseSync(path);
	db.exec(sql);
	db.close();
}

async function startError(folder: Folder): Promise<string> {
	const result = await tryStart(folder);
	return result.kind === "error" ? result.message : "started";
}

test("a new world: city.db holds every item, Na, and says so to any tool", async () => {
	const city = await openCity();
	const tables = readTables(city.folder.save);
	const { items, consumables, characters } = tables;
	expect(items).toHaveLength(32);
	expect(items).toContainEqual(
		expect.objectContaining({
			code: "pho",
			weight: 0.8,
			volume: 1,
			durability_max: null,
		}),
	);
	expect(consumables).toContainEqual({
		item_id: 12,
		action: "drink",
		digest_min: 10,
	});
	expect(tables.item_effects).toContainEqual({
		item_id: 12,
		stat_id: 6,
		mode: "boost",
		position: 2,
		amount: 20,
	});
	expect(tables.ratings).toHaveLength(3);
	expect(characters).toMatchObject([{ id: 1, name: "Na", height: 165 }]);
	expect(tables.character_stats).toHaveLength(12);
	expect(tables.character_stats).toContainEqual({
		character_id: 1,
		stat_id: 1,
		parts: 80 * 14_400_000,
	});
});

test("stat list shows all twelve stats with their thresholds", async () => {
	const city = await openCity();
	const { out } = await city.game("stat", "list");
	const lines = out.trimEnd().split("\n");
	expect(lines.map((line) => line.split(" ")[0])).toEqual([
		"CODE",
		"satiety",
		"hydration",
		"energy",
		"stamina",
		"blood",
		"heart_rate",
		"temperature",
		"fat",
		"muscle",
		"hygiene",
		"alcohol",
		"toxin",
	]);
	for (const thresholds of [
		"fed 50%",
		"tired 20%",
		"thin 6kg, heavy 24kg",
		"faint 18kg, thin 21kg, muscular 43kg",
		"dead 50%, faint 60%, wake 65%, weak 70%, dizzy 85%",
		"dizzy 180bpm",
		"cold 35°C, overheated 39°C",
	]) {
		expect(lines.some((line) => line.endsWith(thresholds))).toBe(
			true,
		);
	}
});

test("stats edited in the CSV files reach the DB and the running world", async () => {
	const folder = makeFolder();
	const first = await openCity(folder);
	await first.stop();
	const before = readTables(folder.save);
	editFile(folder.stats.stats, "hydration,Nước,%", "hydration,Thirst,%");
	editFile(
		folder.stats.stats,
		"energy,Năng lượng,%,0,yes",
		"energy,Năng lượng,%,0,no",
	);
	editFile(folder.stats.thresholds, "blood,dizzy,85", "blood,dizzy,80");
	const city = await openCity(folder);
	const { out } = await city.game("stat", "list");
	expect(out).toMatch(/hydration +Thirst +0-100% +80%/);
	expect(out).toMatch(/energy +Năng lượng +off/);
	expect(out).toMatch(/weak 70%, dizzy 80%/);
	const body = (await city.game("body")).out;
	expect(body).toContain("Thirst");
	expect(body).not.toContain("Năng lượng");
	expect(
		(await city.game("body", "set", "hydration", "0")).out,
	).toContain("thirst depleted");
	expect((await city.game("body", "set", "energy", "5")).err).toContain(
		"Năng lượng is turned off",
	);
	const ids = (tables: typeof before) =>
		tables.stats?.map((row) => Object(row).id);
	expect(ids(readTables(folder.save))).toEqual(ids(before));
});

test("a bad stats file names the file, line and column; the save stays", async () => {
	const folder = makeFolder();
	await (await openCity(folder)).stop();
	const before = readFileSync(folder.save);
	editFile(folder.stats.thresholds, "blood,faint,60", "blood,faint,50");
	expect(await tryStart(folder)).toEqual({
		kind: "error",
		message: `${folder.stats.thresholds} line 10, points: must be an integer from 51 to 100`,
	});
	expect(readFileSync(folder.save)).toEqual(before);
});

test("item list lines up, with units", async () => {
	const city = await openCity();
	const list = lines(await city.game("item", "list"));
	expect([list[0], list[1], list[15]]).toEqual([
		"CODE                  NAME            KIND   WEIGHT  VOLUME  ACTION  DIGESTS IN  EFFECTS",
		"pho                   Phở bò          food   0.8kg   1l      eat     20min       +40% độ no, +10% nước",
		"milk_coffee           Cà phê sữa      drink  0.2kg   0.25l   drink   10min       +15% nước, +10% năng lượng, +10bpm nhịp tim meanwhile",
	]);
});

test("deleting city.db gives a new world, even with leftover side files", async () => {
	const city = await openCity();
	await city.game("char", "create", "Mận");
	await city.stop();
	unlinkSync(city.folder.save);
	writeFileSync(`${city.folder.save}-wal`, "leftover");
	const again = await openCity(city.folder);
	expect(readTables(again.folder.save).characters).toHaveLength(1);
});

test("added, changed and removed items reach the list and the database; meals stay", async () => {
	const city = await openCity();
	const { items, save } = city.folder;
	await city.game("body", "set", "satiety", "10");
	await city.game("char", "eat", "pho");
	await city.game("char", "eat", "sticky_rice");
	await city.stop();
	const { meals } = readTables(save);
	expect(meals).toHaveLength(2);

	editFile(items.items, "sticky_rice,Xôi,food", "cam,Cam,food");
	editFile(items.consumables, "sticky_rice,eat,12", "cam,eat,5");
	editFile(items.consumables, "pho,eat,20", "pho,eat,25");
	editFile(
		items.item_effects,
		"sticky_rice,satiety,add,25",
		"cam,satiety,add,15",
	);
	editFile(
		items.item_effects,
		"pho,satiety,add,40",
		"pho,satiety,add,45",
	);
	const again = await openCity(city.folder);
	const list = (await again.game("item", "list")).out;
	expect(list).toMatch(/cam +Cam .* 5min +\+15% độ no$/m);
	expect(list).toMatch(/pho +Phở bò .* 25min +\+45% độ no, \+10% nước$/m);
	expect(list).not.toContain("sticky_rice");
	const after = readTables(save);
	expect(after.items).toHaveLength(32);
	expect(after.meals).toEqual(meals);
});

test("an item changed by hand in the database goes back to the file", async () => {
	const city = await openCity();
	await city.stop();
	const before = readTables(city.folder.save);
	runSql(
		city.folder.save,
		"UPDATE items SET name = 'Bún'; UPDATE consumables SET digest_min = 1",
	);
	const again = await openCity(city.folder);
	expect(readTables(again.folder.save)).toEqual(before);
});

test("spreadsheet files are read: BOM, CRLF, other column order, blank rows, quotes", async () => {
	const folder = makeFolder();
	writeFileSync(
		folder.items.items,
		'\uFEFFname,kind,code,volume,weight,durability_max,\r\n"Phở, đặc biệt",food,pho,1,0.8,,\r\n,,,,,,\r\n\r\nXôi,food,sticky_rice,0.3,0.25,,\r\n',
	);
	writeFileSync(
		folder.items.consumables,
		"digest_min,action,item_code\r\n12,eat,sticky_rice\r\n20,eat,pho\r\n",
	);
	writeFileSync(
		folder.items.item_effects,
		"amount,stat,item_code,mode\r\n25,satiety,sticky_rice,add\r\n40,satiety,pho,add\r\n",
	);
	const city = await openCity(folder);
	const list = (await city.game("item", "list")).out;
	expect(list).toMatch(
		/pho +Phở, đặc biệt .* 20min +\+40% độ no\n *sticky_rice/,
	);
});

const HEADER = "item_code,stat,mode,amount";
const PHO = "pho,satiety,add,40";
test.each([
	[
		PHO,
		"pho,satiety,add,many",
		/ line 2, amount: must be a number from -100 to 100/,
	],
	[PHO, "pho,satiety,add,0", / line 2, amount: must not be 0/],
	[PHO, "pho,luck,add,40", / line 2, stat: must be one of satiety, /],
	[PHO, "pho,satiety,set,40", / line 2, mode: must be one of add, /],
	[PHO, "bun,satiety,add,40", / line 2, item_code: no .*with this code/],
	[HEADER, "item_code;stat;mode", / line 1: .*not semicolons$/],
	[HEADER, "item_code,stat,mode", / line 1, amount: column is missing$/],
	[HEADER, `${HEADER},price`, / line 1, price: unknown column$/],
	[HEADER, `${HEADER},mode`, / line 1, mode: column appears twice$/],
	[PHO, `${PHO},5`, / line 2: more cells than columns/],
	[PHO, 'pho,satiety,add,"40', /Cannot read /],
])(
	"bad effects, %s -> %s: says where, database unchanged",
	async (from, to, message) => {
		const city = await openCity();
		await city.stop();
		const { items, save } = city.folder;
		const before = readFileSync(save);
		editFile(items.item_effects, from, to);
		const error = await startError(city.folder);
		expect(error).toContain(items.item_effects);
		expect(error).toMatch(message);
		expect(readFileSync(save)).toEqual(before);
	},
);

test("a rating with a bad number stops the start and says where", async () => {
	const folder = makeFolder();
	editFile(folder.ratings.ratings, "speed,Tốc độ,60", "speed,Tốc độ,100");
	expect(await startError(folder)).toBe(
		`${folder.ratings.ratings} line 2, start: must be an integer from 0 to 99`,
	);
	editFile(folder.ratings.ratings, "speed,Tốc độ,100", "speed,,60");
	expect(await startError(folder)).toContain("line 2, name: ");
});

test.each(["items", "consumables", "item_effects"] as const)(
	"no %s file, an empty one, only a header, or not UTF-8: an error, items kept",
	async (table) => {
		const city = await openCity();
		await city.stop();
		const { items, save } = city.folder;
		const before = readFileSync(save);
		const path = items[table];
		const [header = ""] = readFileSync(path, "utf8").split("\n");
		const latin = Buffer.from(`${header}\ncà,cà,food\n`, "latin1");
		for (const content of ["", header, latin]) {
			writeFileSync(path, content);
			expect(await startError(city.folder)).toContain(".csv");
		}
		expect(await startError(city.folder)).toContain("UTF-8");
		unlinkSync(path);
		expect(await startError(city.folder)).toContain(path);
		expect(readFileSync(save)).toEqual(before);
	},
);

test("many characters, asleep, running and digesting, come back exactly", async () => {
	const city = await openCity();
	await city.game("char", "create", "Mận");
	await city.game("char", "create", "Bà Tư");
	await city.game("char", "eat", "pho");
	await city.game("char", "run");
	await city.game("char", "sleep", "--char", "2");
	await city.game("char", "drink", "iced_tea", "--char", "3");
	city.seconds(7);
	await city.stop();
	const body = ["body", "--char", "1,2,3"];
	const before = readTables(city.folder.save);
	const again = await openCity(city.folder);
	expect(readTables(again.folder.save)).toEqual(before);
	const { out } = await again.game(...body);
	expect(out).toMatch(/Na, running[\s\S]*Mận, sleeping[\s\S]*Bà Tư/);
});

test("another tool holds the save: a warning, the world runs on, the next save has all", async () => {
	const city = await openCity();
	const other = new DatabaseSync(city.folder.save);
	other.exec("BEGIN IMMEDIATE");
	city.seconds(2);
	expect(city.terminal.join("\n")).toMatch(
		/Warning: cannot save .*city\.db/,
	);
	expect((await city.game("char", "walk")).code).toBe(0);
	other.exec("ROLLBACK");
	other.close();
	city.seconds(1);
	expect(readTables(city.folder.save)).toMatchObject({
		world: [{ time: 60 }],
		characters: [{ activity: "walk" }],
	});
});

test("a database of another program is refused and stays untouched", async () => {
	const folder = makeFolder();
	runSql(folder.save, "CREATE TABLE notes (text TEXT)");
	const before = readFileSync(folder.save);
	expect(await startError(folder)).toContain(folder.save);
	expect(readFileSync(folder.save)).toEqual(before);
});

test.each([
	"UPDATE character_stats SET parts = -1",
	"DELETE FROM character_stats",
	"UPDATE characters SET life = 'dead'",
	"UPDATE characters SET life_cause = 'thirst'",
	"UPDATE characters SET life_since = 0",
	"UPDATE characters SET height = 139",
	"UPDATE characters SET sleep_start = 1440",
	"UPDATE characters SET asleep_at = 5",
	"INSERT INTO injuries VALUES (1, 1, 'tail', 5, NULL)",
	"INSERT INTO injuries VALUES (1, 1, 'head', 21, NULL)",
	"INSERT INTO injuries VALUES (1, 1, 'head', 5, 0)",
	"UPDATE characters SET activity = 'fly'",
	"UPDATE meals SET elapsed = duration",
	"UPDATE meal_effects SET amount = 101",
	"UPDATE meal_effects SET mode = 'set'",
	"UPDATE characters SET racing_units = -1",
	"UPDATE world SET time = -1",
	"DELETE FROM world",
])("bad data, %s: says where, not one byte changes", async (sql) => {
	const city = await openCity();
	await city.game("char", "eat", "pho");
	await city.stop();
	const { save, items } = city.folder;
	runSql(save, `PRAGMA journal_mode = DELETE; ${sql}`);
	const before = readFileSync(save);
	editFile(items.consumables, "pho,eat,20", "pho,eat,25");
	expect(await startError(city.folder)).toMatch(
		/city\.db is corrupted at: (characters\[0\]|time)$/,
	);
	expect(readFileSync(save)).toEqual(before);
});

test("a second world on the same save fails, by any name of the file; the first keeps its items", async () => {
	const city = await openCity();
	const { save, items } = city.folder;
	editFile(items.consumables, "pho,eat,20", "pho,eat,25");
	const link = join(city.folder.dir, "link.db");
	symlinkSync(save, link);
	for (const path of [save, link]) {
		expect(await startError({ ...city.folder, save: path })).toBe(
			`Save file ${path} is already in use by another world.`,
		);
	}
	expect((await city.game("item", "list")).out).toMatch(/pho.*\+40% /);
	expect(readTables(save).item_effects).toContainEqual(
		expect.objectContaining({ item_id: 1, amount: 40 }),
	);
	await city.game("char", "walk");
	expect(readTables(save).characters).toMatchObject([
		{ activity: "walk" },
	]);
	await city.stop();
	expect(await startError(city.folder)).toBe("started");
});

test("after a clean stop city.db alone is the whole world", async () => {
	const city = await openCity(makeFolder(SETTINGS));
	await city.game("char", "eat", "pho");
	city.seconds(5);
	await city.stop();
	expect(existsSync(`${city.folder.save}-wal`)).toBe(false);
	const copy = makeFolder();
	writeFileSync(copy.save, readFileSync(city.folder.save));
	const again = await openCity(copy);
	expect(readTables(again.folder.save)).toEqual(
		readTables(city.folder.save),
	);
});
