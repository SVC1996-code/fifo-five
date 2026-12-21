import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Accounts } from "../server/auth";
import type { Opponent } from "../server/engine";
import { League, dayAt } from "../server/league";
import { openStore } from "../server/store";
import { points, type RankLevel } from "../src/league";
import { type State } from "../src/core";

let db: ReturnType<typeof openStore>, accounts: Accounts, league: League;
let now: number, token: string;
const clock = () => now;
const opponent = vi.fn<Opponent>(
  async (state: State) => [6, 8, 10, 13, 23][Math.floor(state.ply / 2)],
);
beforeEach(async () => {
  now = Date.parse("2026-12-20T15:30:00Z");
  db = openStore(":memory:");
  accounts = new Accounts(db, clock);
  token = await accounts.enter(true, "清风", "test-pass-nine", "");
  opponent.mockClear();
  league = new League(db, accounts, opponent, clock);
});
afterEach(() => db.close());
const profile = () => league.hall(token).account!;
const current = () => profile().games.at(-1)!;
const start = (difficulty: string, number = profile().games.length + 1) =>
  league.act(token, "start", { day: dayAt(now), number, difficulty, player: profile().name });
const at = () => ({ id: current().id, ply: current().moves.length });
const play = (cell: number) => league.act(token, "move", { ...at(), cell });
const resign = () => league.act(token, "resign", at());
const win = async () => {
  for (const cell of [0, 1, 2, 3, 4]) await play(cell);
};

it("每天共三局，胜正常得三分、胜困难得四分，败局不扣分", async () => {
  for (const level of ["入门", "简单", "极难"])
    await expect(start(level)).rejects.toThrow("正常或困难");
  expect(profile().games).toHaveLength(0);
  await start("正常");
  expect(current()).toMatchObject({ human: "X", moves: [], difficulty: "正常" });
  await expect(start("困难")).rejects.toThrow("没下完");
  await win();
  expect(profile().standing).toMatchObject({ points: 3, wins: 1, draws: 0, losses: 0 });
  expect(points(current())).toBe(3);
  await start("困难");
  expect(current()).toMatchObject({ human: "O", moves: [6], difficulty: "困难" });
  expect(opponent.mock.calls.at(-1)?.[1]).toBe("困难");
  await resign();
  expect(profile().standing).toMatchObject({ points: 3, losses: 1 });
  await start("困难");
  await win();
  expect(current()).toMatchObject({ human: "X", outcome: "win" });
  expect(points(current())).toBe(4);
  expect(profile().standing).toMatchObject({
    points: 7,
    wins: 2,
    draws: 0,
    losses: 1,
    winningPlies: 18,
  });
  await expect(start("正常")).rejects.toThrow("明天再来");
  await expect(resign()).rejects.toThrow("已有变化");
  expect(league.hall("").leaders[0].points).toBe(7);
});

it("只有本人能走，不能提交过时手数或已占用的点，得分和难度以开局记录为准", async () => {
  await expect(league.act("", "start", {})).rejects.toThrow("登录");
  await start("正常");
  const second = await accounts.enter(true, "细雨", "another-pass", "");
  const first = {
    ...at(),
    cell: 0,
    difficulty: "困难",
    outcome: "win",
    points: 999,
    moves: [0, 1, 2, 3, 4],
  };
  await expect(league.act(second, "move", first)).rejects.toThrow("已有变化");
  await league.act(token, "move", first);
  await expect(league.act(token, "move", first)).rejects.toThrow("已有变化");
  expect(opponent.mock.calls[0][1]).toBe("正常");
  expect(current()).toMatchObject({ moves: [0, 6], outcome: null, difficulty: "正常" });
  await expect(play(0)).rejects.toThrow("空的交叉点");
  await expect(play(6)).rejects.toThrow("空的交叉点");
  await expect(play(36)).rejects.toThrow("空的交叉点");
  expect(profile().standing).toBeNull();
  expect(league.hall(second).account?.games).toHaveLength(0);
  expect(league.hall("")).toMatchObject({ account: null, leaders: [] });
});

it("同时提交或电脑暂时失败，不会多走、丢手或多占机会", async () => {
  await start("困难");
  let respond: (n: number) => void = () => {};
  opponent.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        respond = resolve;
      }),
  );
  const first = play(0);
  await expect(play(1)).rejects.toThrow("已有变化");
  await expect(resign()).rejects.toThrow("已有变化");
  respond(6);
  await first;
  expect(current().moves).toEqual([0, 6]);
  opponent.mockRejectedValueOnce(new Error("稍后再试"));
  await expect(play(1)).rejects.toThrow("稍后再试");
  expect(current().moves).toEqual([0, 6]);
  await play(1);
  expect(current().moves).toEqual([0, 6, 1, 8]);
  expect(profile().games).toHaveLength(1);
});

it("北京时间零点换榜，跨日回包不能写回旧局", async () => {
  await start("正常");
  await win();
  await start("正常");
  const day = league.hall(token).day;
  expect(day).toBe("2026-12-20");
  const before = at();
  opponent.mockImplementationOnce(async () => {
    now = Date.parse("2026-12-20T16:00:00Z");
    return 8;
  });
  await expect(play(0)).rejects.toThrow("榜单已更新");
  expect(league.hall(token)).toMatchObject({
    day: "2026-12-21",
    leaders: [],
    account: { standing: null, games: [] },
  });
  await expect(
    league.act(token, "start", { day, number: 1, difficulty: "正常", player: profile().name }),
  ).rejects.toThrow("榜单已更新");
  await start("正常");
  expect(current().number).toBe(1);
  await expect(league.act(token, "resign", before)).rejects.toThrow("已有变化");
});

it("电脑连成五子记负，重复和棋两档都得一分", async () => {
  await start("困难");
  const line = [6, 7, 8, 9, 10];
  for (const cell of [0, 2, 4, 12, 14]) {
    opponent.mockResolvedValueOnce(line.shift()!);
    await play(cell);
  }
  expect(current().outcome).toBe("loss");
  expect(profile().standing).toMatchObject({ points: 0, losses: 1 });
  const cycle = [0, 2, 8, 9, 11, 14, 19, 20, 25, 28, 31, 32, 35, 6];
  const scripted: Opponent = async (state) => cycle[state.ply % cycle.length];
  league = new League(db, accounts, scripted, clock);
  for (const level of ["正常", "困难"] as RankLevel[]) {
    await start(level);
    for (let n = 0; n < 40 && !current().outcome; n++)
      await play(cycle[current().moves.length % cycle.length]);
    expect(current().outcome).toBe("draw");
    expect(current().moves.length).toBeLessThan(80);
    expect(points(current())).toBe(1);
  }
  expect(profile().standing).toMatchObject({ points: 2, draws: 2, losses: 1 });
});

it("下满 80 手仍未分胜负才结算和棋，之后不能再落子", async () => {
  // 逐行填空，走满整盘后从第一格继续。第 80 手之前不会形成五连或第三次重复。
  league = new League(db, accounts, async (state) => state.ply % 36, clock);
  await start("困难");
  for (let ply = 0; ply < 78; ply += 2) await play(ply % 36);
  expect(current().moves).toHaveLength(78);
  expect(profile().standing).toBeNull();
  await play(78 % 36);
  expect(current().moves).toHaveLength(80);
  expect(current().outcome).toBe("draw");
  expect(profile().standing).toMatchObject({ points: 1, wins: 0, draws: 1, losses: 0 });
  await expect(play(80 % 36)).rejects.toThrow("已有变化");
  expect(profile().standing?.points).toBe(1);
});

it("其他标签页换过账号后，旧页面不能占用新账号的排位次数", async () => {
  const first = profile().name;
  token = await accounts.enter(true, "落雪", "another-user-test", token);
  await expect(
    league.act(token, "start", { day: dayAt(now), number: 1, difficulty: "正常", player: first }),
  ).rejects.toThrow("账号");
  expect(profile().games).toHaveLength(0);
});

it("同分先比胜局，再比赢棋总手数，完全相同并列，榜外仍能看到个人名次", async () => {
  await start("正常");
  await resign();
  function add(name: string, results: ("win" | "draw")[], plies: number) {
    const id = db
      .prepare("INSERT INTO players(name,password_hash) VALUES (?,?)")
      .run(name, "test").lastInsertRowid;
    results.forEach((outcome, i) =>
      db
        .prepare("INSERT INTO games VALUES(?,?,?,?,?,?,?)")
        .run(
          name + i,
          id,
          dayAt(now),
          i + 1,
          "正常",
          JSON.stringify(Array(plies).fill(0)),
          outcome,
        ),
    );
  }
  add("一一", ["win"], 9);
  add("二二", ["win"], 9);
  add("三三", ["win"], 11);
  for (let n = 0; n < 20; n++) add("棋手" + n, ["draw", "draw", "draw"], 80);
  const hall = league.hall(token);
  expect(hall.leaders).toHaveLength(20);
  expect(hall.leaders.slice(0, 4).map((r) => [r.place, r.wins, r.winningPlies])).toEqual([
    [1, 1, 9],
    [1, 1, 9],
    [3, 1, 11],
    [4, 0, 0],
  ]);
  expect(hall.account?.standing?.place).toBe(24);
});
