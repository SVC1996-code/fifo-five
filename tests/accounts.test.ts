import { createServer } from "node:http";
import { type AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { unlinkSync } from "node:fs";
import { expect, it } from "vitest";
import { createApi } from "../server/api";
import { Accounts, SESSION_SECONDS } from "../server/auth";
import { openStore } from "../server/store";
import type { Hall } from "../src/league";

const password = "sample-test-string";
it("注册保存的是加盐值，数据库重新打开后能恢复账号和会话，过期后须重新登录", async () => {
  const filename = join(tmpdir(), `five-test-${randomUUID()}.sqlite`);
  let db = openStore(filename);
  let now = Date.now();
  try {
    const accounts = new Accounts(db, () => now);
    const first = await accounts.enter(true, "白鹭", password, "");
    const second = await accounts.enter(true, "青松", password, "");
    const rows = db.prepare("SELECT * FROM players ORDER BY id").all();
    expect(rows[0].password_hash).not.toBe(rows[1].password_hash);
    expect(JSON.stringify(rows)).not.toContain(password);
    const sessions = JSON.stringify(db.prepare("SELECT * FROM sessions").all());
    expect(sessions).not.toContain(first);
    expect(sessions).not.toContain(second);
    db.close();
    db = openStore(filename);
    const reopened = new Accounts(db, () => now);
    expect(reopened.get(first)?.name).toBe("白鹭");
    expect(reopened.get(second)?.name).toBe("青松");
    now += SESSION_SECONDS * 1000;
    expect(reopened.get(first)).toBeNull();
    const next = await reopened.enter(false, "白鹭", password, "");
    expect(reopened.get(next)?.name).toBe("白鹭");
  } finally {
    db.close();
    unlinkSync(filename);
  }
});

async function testServer() {
  const api = createApi({ filename: ":memory:" });
  const server = createServer(api.handle);
  await new Promise<void>((res) => server.listen(0, "127.0.0.1", res));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    request: async (
      action: string,
      data?: unknown,
      cookie = "",
      headers: Record<string, string> = {},
    ) => {
      const response = await fetch(`${origin}/api/${action}`, {
        method: data ? "POST" : "GET",
        headers: { "Content-Type": "application/json", "X-Five": "1", origin, cookie, ...headers },
        body: data ? JSON.stringify(data) : undefined,
      });
      const rawCookie = response.headers.get("set-cookie") ?? "";
      const body = (await response.json()) as Hall & { error?: string };
      return { status: response.status, body, rawCookie, cookie: rawCookie.split(";")[0] };
    },
    close: () => {
      server.close();
      api.close();
    },
  };
}
it("改密保留本次登录并注销旧会话，退出后只显示公开排名", async () => {
  const { request, close } = await testServer();
  try {
    const input = { name: "青山Abc", password };
    const first = await request("register", input);
    expect(first.status).toBe(200);
    expect(first.rawCookie).toContain("HttpOnly");
    expect(first.rawCookie).toContain("SameSite=Strict");
    expect(first.body.account?.name).toBe(input.name);
    expect((await request("register", { ...input, name: "青山ABC" })).status).toBe(409);
    expect((await request("login", { ...input, password: "invalid-test" })).status).toBe(401);
    const second = await request("login", input);
    expect(second.cookie).not.toBe(first.cookie);
    const day = first.body.day;
    const start = await request(
      "start",
      { day, number: 1, difficulty: "困难", player: input.name },
      first.cookie,
    );
    const game = start.body.account!.games[0];
    expect(game.difficulty).toBe("困难");
    const played = await request("resign", { id: game.id, ply: 0 }, first.cookie);
    expect(played.body.account?.standing?.losses).toBe(1);
    expect((await request("hall", undefined, second.cookie)).body.account).toEqual(
      played.body.account,
    );
    const next = "new-test-string";
    expect(
      (await request("password", { password, next, player: "旧棋名" }, second.cookie)).status,
    ).toBe(409);
    expect((await request("logout", { player: "旧棋名" }, second.cookie)).status).toBe(409);
    const changed = await request(
      "password",
      { password, next, player: input.name },
      second.cookie,
    );
    expect(changed.status).toBe(200);
    expect(changed.cookie).not.toBe(first.cookie);
    for (const cookie of [first.cookie, second.cookie]) {
      expect((await request("hall", undefined, cookie)).body.account).toBeNull();
    }
    expect((await request("hall", undefined, changed.cookie)).body.account?.name).toBe(input.name);
    expect((await request("login", input)).status).toBe(401);
    const login = await request("login", { ...input, password: next });
    expect(login.status).toBe(200);
    const after = await request("logout", { player: input.name }, login.cookie);
    expect(after.rawCookie).toContain("Max-Age=0");
    expect(after.body.account).toBeNull();
    expect(after.body.leaders[0]).toMatchObject({ name: input.name, points: 0, losses: 1 });
    expect(JSON.stringify(after.body)).not.toContain("moves");
    expect(
      (
        await request(
          "start",
          { day, number: 2, difficulty: "正常", player: input.name },
          login.cookie,
        )
      ).status,
    ).toBe(401);
  } finally {
    close();
  }
}, 15000);
it("不接受跨站提交、错误格式、超大请求和不合要求的棋名密码", async () => {
  const { request, close } = await testServer();
  try {
    const input = { name: "棋友", password };
    expect((await request("register", input, "", { origin: "https://other.example" })).status).toBe(
      403,
    );
    expect((await request("register", input, "", { "X-Five": "" })).status).toBe(415);
    expect((await request("register", { password: "a".repeat(5000) })).status).toBe(413);
    expect((await request("register", { ...input, name: "一" })).status).toBe(400);
    expect((await request("register", { ...input, password: "短密码" })).status).toBe(400);
    expect((await request("hall")).body).toMatchObject({ account: null, leaders: [] });
  } finally {
    close();
  }
});
