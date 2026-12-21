import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, test } from "vitest";
import { online, type Database, type Statement } from "../server/online";
import { dayAt, type Opponent } from "../server/match";
import type { Hall } from "../src/league";

let db: DatabaseSync;
function setup() {
  db = new DatabaseSync(":memory:");
  for (const file of readdirSync("drizzle")
    .filter((n) => n.endsWith(".sql"))
    .sort())
    db.exec(readFileSync("drizzle/" + file, "utf8"));
  function query(sql: string, args: (string | number | null)[] = []) {
    const prepared = db.prepare(sql);
    const stmt: Statement & { all: () => unknown[] } = {
      bind: (...values) => query(sql, values),
      first: async <T>() => (prepared.get(...args) as T) ?? null,
      run: async () => ({ meta: { changes: Number(prepared.run(...args).changes) } }),
      all: () => prepared.all(...args),
    };
    return stmt;
  }
  const store: Database = {
    prepare: (sql) => query(sql),
    batch: async (statements) =>
      statements.map((statement) => ({ results: (statement as ReturnType<typeof query>).all() })),
  };
  let time = Date.UTC(2026, 11, 21, 15, 58);
  const now = () => time;
  const day = dayAt(now());
  const origin = "https://site.test";
  const call = (
    id: string,
    action = "hall",
    body?: unknown,
    robot?: Opponent,
    extra?: Record<string, string>,
  ) =>
    online(
      new Request(origin + "/api/" + action, {
        method: body === undefined ? "GET" : "POST",
        headers: {
          "content-type": "application/json",
          "x-five": "1",
          origin,
          ...(id ? { "oai-authenticated-user-id": id } : {}),
          ...extra,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
      store,
      now,
      robot,
    );
  const ok = async (...args: Parameters<typeof call>) => {
    const response = await call(...args);
    expect(response.status).toBe(200);
    return (await response.json()) as Hall;
  };
  const start = { day, player: "竹音", number: 1, difficulty: "正常" };
  return {
    call,
    ok,
    start,
    nextDay: () => {
      time += 120000;
    },
  };
}
afterEach(() => db.close());

describe("网页版排位", () => {
  test("游客可看榜，站点身份只配一个棋名，不公开账号信息", async () => {
    const { call, ok, start } = setup();
    expect(await ok("")).toMatchObject({ signedIn: false, account: null, leaders: [] });
    expect((await call("", "register", { name: "青山", id: "user1" })).status).toBe(401);
    expect((await call("", "start", start)).status).toBe(401);
    expect((await call("user1", "start", start)).status).toBe(401);
    expect((await call("user1", "register", { name: "松" })).status).toBe(400);
    expect(
      (
        await call("user1", "register", { name: "松风" }, undefined, {
          origin: "https://other.test",
        })
      ).status,
    ).toBe(403);
    expect(
      (await call("user1", "register", { name: "松风" }, undefined, { "x-five": "" })).status,
    ).toBe(403);
    expect((await call("user1", "register", { name: "松".repeat(500) })).status).toBe(413);
    const first = await ok("user1", "register", { name: " 松Ａ ", id: "user2" });
    expect(first.account?.name).toBe("松A");
    expect(first.signedIn).toBe(true);
    expect((await call("user2", "register", { name: "松a" })).status).toBe(409);
    expect((await call("user1", "register", { name: "其他" })).status).toBe(409);
    expect((await ok("user2")).account).toBeNull();
    expect((await call("user1", "login", {})).status).toBe(404);
    expect((await call("user1")).headers.get("Cache-Control")).toContain("no-store");
    expect(JSON.stringify(first)).not.toContain("user1");
  });
  test("只有本人能下，刷新、并发和反复提交只算一次，真实电脑能回应", async () => {
    const { call, ok, start } = setup();
    await ok("p1", "register", { name: "竹音" });
    await ok("p2", "register", { name: "溪风" });
    expect((await call("p1", "start", { ...start, difficulty: "简单" })).status).toBe(400);
    expect((await call("p2", "start", start)).status).toBe(409);
    const race = async (action: string, body: unknown) => {
      const replies = await Promise.all([call("p1", action, body), call("p1", action, body)]);
      expect(replies.map((r) => r.status).sort()).toEqual([200, 409]);
    };
    await race("start", start);
    const game = (await ok("p1")).account!.games[0];
    const move = { id: game.id, ply: 0, cell: 14, outcome: "win", points: 100 };
    expect((await call("p2", "move", move)).status).toBe(409);
    expect((await call("p1", "move", { ...move, cell: 50 })).status).toBe(400);
    await race("move", move);
    const refresh = (await ok("p1")).account!.games[0];
    expect(refresh.moves[0]).toBe(14);
    expect(refresh.moves.length).toBe(2);
    expect(refresh.outcome).toBe(null);
    expect((await call("p1", "start", { ...start, number: 2 })).status).toBe(409);
    expect((await call("p2", "resign", { id: game.id, ply: 2 })).status).toBe(409);
    await race("resign", { id: game.id, ply: 2 });
    expect((await ok("p2")).leaders[0]).toMatchObject({ name: "竹音", points: 0, losses: 1 });
    expect((await ok("p2")).account!.games).toEqual([]);
    const next = await ok("p1", "start", { ...start, number: 2, difficulty: "困难" });
    expect(next.account!.games[1].moves).toHaveLength(1);
  });
  test("两名玩家同榜，获胜各计 3 或 4 分，三盘共用次数，北京零点换榜", async () => {
    const { ok, call, start, nextDay } = setup();
    const robot: Opponent = async (position) => [6, 7, 8, 9][position.queues.O.length];
    for (const [id, player, difficulty] of [
      ["id-a", "竹音", "正常"],
      ["id-b", "溪风", "困难"],
    ]) {
      await ok(id, "register", { name: player });
      const data = await ok(id, "start", { ...start, player, difficulty });
      const game = data.account!.games[0];
      for (let i = 0; i < 5; i++) await ok(id, "move", { id: game.id, ply: i * 2, cell: i }, robot);
    }
    const guest = await ok("");
    expect(guest.leaders.map((r) => [r.name, r.points, r.wins, r.place])).toEqual([
      ["溪风", 4, 1, 1],
      ["竹音", 3, 1, 2],
    ]);
    expect(JSON.stringify(guest)).not.toMatch(/id-a|id-b|moves/);
    for (const number of [2, 3]) {
      const h = await ok("id-a", "start", { ...start, number }, async () => 12);
      const game = h.account!.games.at(-1)!;
      await ok("id-a", "resign", { id: game.id, ply: game.moves.length });
    }
    expect((await call("id-a", "start", { ...start, number: 4 })).status).toBe(409);
    expect((await ok("id-a")).account?.standing?.points).toBe(3);
    nextDay();
    const next = await ok("id-b");
    expect(next.day).not.toEqual(start.day);
    expect(next.leaders).toEqual([]);
    expect(next.account?.games).toEqual([]);
    expect((await call("id-a", "start", start)).status).toBe(409);
  });
  test("电脑思考时跨日不再写入旧局", async () => {
    const { ok, call, start, nextDay } = setup();
    await ok("a", "register", { name: "竹音" });
    const game = (await ok("a", "start", start)).account!.games[0];
    const res = await call("a", "move", { id: game.id, ply: 0, cell: 1 }, async () => {
      nextDay();
      return 2;
    });
    expect(res.status).toBe(409);
    expect(db.prepare("SELECT moves FROM games").get()?.moves).toBe("[]");
  });
});
