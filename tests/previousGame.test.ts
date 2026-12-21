import { describe, expect, it } from "vitest";
import { DEFAULT_RULES } from "../src/core";
import { puzzles } from "../src/puzzles";
import { decodeSave, SAVE_KEY, type SaveFile } from "../src/storage";
import { decodeProgress, PROGRESS_KEY } from "../src/ui/challengeProgress";
import { restorePrevious } from "../src/ui/previousGame";

const archive = "fifo-five.previous-game.v1";
const type = "fifo-five.transfer.v1";
const save = (...moves: number[]) =>
  JSON.stringify({
    saveVersion: 1,
    record: { schemaVersion: 1, rules: DEFAULT_RULES, moves },
    settings: { mode: "同机双人", human: "X", difficulty: "简单", age: true },
  } satisfies SaveFile);
const first = puzzles[0].id,
  second = puzzles[1].id;
const progress = (current: string, ...solved: string[]) => JSON.stringify({ current, solved });
function store() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}
describe("旧网址的练习和残局进度", () => {
  it.each([null, save()])("主站未落子时接着练，保留设置和规则 %s", (current) => {
    const db = store();
    if (current) db.setItem(SAVE_KEY, current);
    const practice = save(0, 1, 2);
    restorePrevious({ type, practice, account: "不会写入", other: true }, db);
    expect(decodeSave(db.getItem(SAVE_KEY)!)).toEqual(JSON.parse(practice));
    expect(db.data.size).toBe(1);
  });
  it.each([save(7, 8), "读不出的存档"])(
    "主站有棋或无法判断时，单独存一份，不覆盖原文 %s",
    (current) => {
      const db = store();
      db.setItem(SAVE_KEY, current);
      const practice = save(15, 16);
      restorePrevious({ type, practice }, db);
      restorePrevious({ type, practice }, db);
      expect(db.getItem(SAVE_KEY)).toBe(current);
      expect(decodeSave(db.getItem(archive)!)).toEqual(JSON.parse(practice));
      expect(db.data.size).toBe(2);
      expect(restorePrevious({ type, practice: save(18) }, db)[0]).toContain("未改动");
      expect(decodeSave(db.getItem(archive)!)).toEqual(JSON.parse(practice));
    },
  );
  it("空白练习和相同对局不会占用第二个位置", () => {
    const db = store();
    const current = save(0, 1);
    db.setItem(SAVE_KEY, current);
    restorePrevious({ type, practice: save() }, db);
    restorePrevious({ type, practice: current }, db);
    expect(db.getItem(SAVE_KEY)).toBe(current);
    expect(db.data.size).toBe(1);
  });
  it("合并已经过的关，只计有效题，保留正在挑战的题", () => {
    const db = store();
    const current = puzzles[19].id;
    db.setItem(PROGRESS_KEY, progress(current, second));
    const data = { type, puzzles: progress(first, first, second, first, "unknown") };
    restorePrevious(data, db);
    restorePrevious(data, db);
    expect(decodeProgress(db.getItem(PROGRESS_KEY)!)).toEqual({ current, solved: [second, first] });
  });
  it("旧版 12 关全通，接着挑战第 13 关", () => {
    const db = store();
    const passed = puzzles.slice(0, 12).map((p) => p.id);
    restorePrevious({ type, puzzles: progress(passed[11], ...passed) }, db);
    expect(decodeProgress(db.getItem(PROGRESS_KEY)!)).toEqual({
      current: puzzles[12].id,
      solved: passed,
    });
  });
  it("其中一项损坏或超出配额，仍能取回另一项，原有进度不动", () => {
    const db = store();
    db.setItem(PROGRESS_KEY, "原始进度");
    expect(
      restorePrevious({ type, practice: save(1), puzzles: progress(second, first) }, db)[1],
    ).toContain("未改动");
    expect(db.getItem(PROGRESS_KEY)).toBe("原始进度");
    expect(db.getItem(SAVE_KEY)).toBeTruthy();
    const other = store();
    restorePrevious({ type, practice: save(1, 1), puzzles: progress(second, first) }, other);
    expect(other.getItem(SAVE_KEY)).toBeNull();
    expect(decodeProgress(other.getItem(PROGRESS_KEY)!).solved).toEqual([first]);
    const blocked = {
      ...other,
      setItem: () => {
        throw Error("存储已满");
      },
    };
    expect(restorePrevious({ type, practice: save(14) }, blocked)[0]).toContain("未改动");
    expect(other.getItem(archive)).toBeNull();
  });
  it("不接受其他来源格式、无内容的文件", () => {
    const db = store();
    expect(() => restorePrevious({ type: "其他格式", practice: save(14) }, db)).toThrow("进度文件");
    expect(() => restorePrevious({ type, practice: null, puzzles: null }, db)).toThrow("没有找到");
    expect(db.data.size).toBe(0);
  });
});
