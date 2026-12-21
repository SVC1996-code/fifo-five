import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, afterEach, describe, expect, test, vi } from "vitest";
import { generateKeyPair, exportJWK, SignJWT, type JWTPayload } from "jose";
import { online, type Database, type Statement } from "../server/online";
import { dayAt, type Opponent } from "../server/match";
import type { Hall } from "../src/league";

const clientId = "123456789-web-test.apps.googleusercontent.com";
const keys = await generateKeyPair("RS256");
const jwks = {
  keys: [{ ...(await exportJWK(keys.publicKey)), alg: "RS256", kid: "local-test" }],
};
beforeAll(() => {
  vi.stubGlobal("fetch", async (url: string) => {
    expect(url).toBe("https://www.googleapis.com/oauth2/v3/certs");
    return Response.json(jwks);
  });
});
afterAll(() => vi.unstubAllGlobals());

const cookieOf = (response: Response) => response.headers.get("set-cookie")!.split(";")[0];

async function credential(id: string, nonce: string, now: number, changes: JWTPayload = {}) {
  const time = Math.floor(now / 1000);
  return new SignJWT({
    iss: "https://accounts.google.com",
    aud: clientId,
    sub: id,
    nonce,
    iat: time,
    exp: time + 3600,
    email: "private@example.com",
    name: "未公开的名字",
    ...changes,
  })
    .setProtectedHeader({ alg: "RS256", kid: "local-test" })
    .sign(keys.privateKey);
}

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
      run: async () => ({
        meta: { changes: Number(prepared.run(...args).changes) },
      }),
      all: () => prepared.all(...args),
    };
    return stmt;
  }
  const store: Database = {
    prepare: (sql) => query(sql),
    batch: async (statements) =>
      statements.map((statement) => ({
        results: (statement as ReturnType<typeof query>).all(),
      })),
  };
  let time = Date.UTC(2026, 11, 21, 15, 58);
  const now = () => time;
  const day = dayAt(now());
  const origin = "https://site.test";
  const request = (
    cookie: string,
    action = "hall",
    body?: unknown,
    robot?: Opponent,
    extra?: Record<string, string>,
    googleClientId = clientId,
  ) =>
    online(
      new Request(origin + "/api/" + action, {
        method: body === undefined ? "GET" : "POST",
        headers: {
          "content-type": "application/json",
          "x-five": "1",
          origin,
          cookie,
          ...extra,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
      store,
      { now, robot, googleClientId },
    );
  const prepare = async () => {
    const result = await request("", "google-options", {});
    expect(result.status).toBe(200);
    const { nonce, clientId: audience } = (await result.json()) as {
      nonce: string;
      clientId: string;
    };
    expect(audience).toBe(clientId);
    expect(nonce).toMatch(/^[\w-]{43}$/);
    return { nonce, cookie: cookieOf(result) };
  };
  const login = async (id: string) => {
    const { nonce, cookie } = await prepare();
    const response = await request(cookie, "google", {
      credential: await credential(id, nonce, now()),
    });
    expect(response.status).toBe(200);
    return cookieOf(response);
  };
  const sessions = new Map<string, string>();
  const call = async (
    id: string,
    action = "hall",
    body?: unknown,
    robot?: Opponent,
    extra?: Record<string, string>,
  ) => {
    if (id && !sessions.has(id)) sessions.set(id, await login(id));
    return request(sessions.get(id) ?? "", action, body, robot, extra);
  };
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
    request,
    prepare,
    login,
    now,
    advance: (ms: number) => {
      time += ms;
    },
    nextDay: () => {
      time += 120000;
    },
  };
}
afterEach(() => db.close());

describe("网页版排位", () => {
  test("登录只认本游戏收到的 Google 签名，凭据必须是本次签发的", async () => {
    const { request, prepare, now } = setup();
    const { nonce, cookie } = await prepare();
    const other = await prepare();
    const subject = "test-account";
    const token = await credential(subject, nonce, now());
    const post = (value: unknown, header = cookie) =>
      request(header, "google", { credential: value });
    for (const field of [
      { iss: "https://example.org" },
      { aud: "wrong" },
      { aud: [clientId, "other"] },
      { azp: "other" },
      { sub: "" },
      { nonce: "other" },
      { exp: 1 },
      { iat: 1 },
      { exp: undefined },
      { iat: undefined },
      { sub: undefined },
    ]) {
      expect((await post(await credential(subject, nonce, now(), field))).status).toBe(401);
    }
    expect((await post("not-a-token")).status).toBe(401);
    expect((await post(token.slice(0, -8) + "invalid!")).status).toBe(401);
    expect((await post({ sub: subject })).status).toBe(401);
    expect((await post(token, other.cookie)).status).toBe(401);
    expect((await post(token, "")).status).toBe(401);
    expect((await request("", "google-options", {}, undefined, {}, "")).status).toBe(503);
    expect(
      (
        await request("", "google-options", {}, undefined, {
          origin: "https://other.test",
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(cookie, "google", { credential: token }, undefined, {
          "x-five": "",
        })
      ).status,
    ).toBe(403);
    const results = await Promise.all([post(token), post(token)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 401]);
    const valid = results.find((r) => r.ok)!;
    const session = cookieOf(valid);
    expect(session).not.toBe(cookie);
    expect(valid.headers.get("set-cookie")).toMatch(
      /__Host-fifo-five=.+; Path=\/; Max-Age=604800; Secure; HttpOnly; SameSite=Strict/,
    );
    expect(await valid.json()).toMatchObject({ signedIn: true, account: null });
    expect((await request(session, "google-options", {})).status).toBe(409);
    expect((await request(session, "logout", { player: "" })).status).toBe(200);
    expect((await post(token)).status).toBe(401);
    expect(await (await request(session)).json()).toMatchObject({
      signedIn: false,
    });
    expect(
      db.prepare("SELECT count(*) AS n FROM google_sessions WHERE player IS NOT NULL").get()?.n,
    ).toBe(0);
  });
  test("换设备用同一个 Google 账号接着下，退出和到期后不能再操作", async () => {
    const { request, login, start, advance } = setup();
    const id = "private-google-subject";
    const session = await login(id);
    const second = await login(id);
    await request(session, "register", { name: start.player });
    const started = await request(session, "start", start);
    expect(started.status).toBe(200);
    const result = (await started.json()) as Hall;
    const mine = await (await request(second)).json();
    expect(mine).toEqual(result);
    expect(
      JSON.stringify([
        mine,
        db.prepare("SELECT * FROM players").all(),
        db.prepare("SELECT * FROM google_sessions").all(),
      ]),
    ).not.toMatch(/private@example|private-google|未公开的名字/);
    expect((await request(session, "logout", { player: "别人" })).status).toBe(409);
    const logout = await request(session, "logout", { player: start.player });
    expect(logout.headers.get("Set-Cookie")).toContain("Max-Age=0");
    expect(await logout.json()).toMatchObject({
      signedIn: false,
      account: null,
    });
    expect((await request(session, "start", start)).status).toBe(401);
    expect(await (await request(second)).json()).toEqual(mine);
    const forged = {
      "oai-authenticated-user-id": id,
      "oai-authenticated-user-email": "private@example.com",
    };
    expect(await (await request("", "hall", undefined, undefined, forged)).json()).toMatchObject({
      signedIn: false,
      account: null,
    });
    expect(
      (await request("", "register", { name: "竹音", sub: id }, undefined, forged)).status,
    ).toBe(401);
    advance(7 * 86400 * 1000);
    expect(await (await request(second)).json()).toMatchObject({
      signedIn: false,
      account: null,
    });
    expect((await request(second, "start", start)).status).toBe(401);
    const renewed = await login(id);
    expect(await (await request(renewed)).json()).toMatchObject({
      signedIn: true,
      account: { name: start.player, games: [] },
    });
  });
  test("游客可看榜，一个 Google 账号只配一个棋名，不公开账号信息", async () => {
    const { call, ok, start } = setup();
    expect(await ok("")).toMatchObject({
      signedIn: false,
      account: null,
      leaders: [],
    });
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
      (
        await call("user1", "register", { name: "松风" }, undefined, {
          "x-five": "",
        })
      ).status,
    ).toBe(403);
    expect((await call("user1", "register", { name: "松".repeat(500) })).status).toBe(413);
    const first = await ok("user1", "register", {
      name: " 松Ａ ",
      id: "user2",
    });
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
    expect((await ok("p2")).leaders[0]).toMatchObject({
      name: "竹音",
      points: 0,
      losses: 1,
    });
    expect((await ok("p2")).account!.games).toEqual([]);
    const next = await ok("p1", "start", {
      ...start,
      number: 2,
      difficulty: "困难",
    });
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
