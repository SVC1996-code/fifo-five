import type { IncomingMessage, ServerResponse } from "node:http";
import { Accounts, SESSION_SECONDS } from "./auth.ts";
import { Engine, type Opponent } from "./engine.ts";
import { League } from "./league.ts";
import { openStore, RequestError } from "./store.ts";

function tokenFrom(req: IncomingMessage) {
  return req.headers.cookie?.match(/(?:^|;\s*)five_session=([a-f0-9]{64})(?:;|$)/)?.[1] ?? "";
}

async function payload(req: IncomingMessage) {
  if (
    !/^application\/json(?:;|$)/i.test(req.headers["content-type"] ?? "") ||
    req.headers["x-five"] !== "1"
  )
    throw new RequestError("请求格式有误，请刷新页面。", 415);
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4096) throw new RequestError("提交的内容太长了。", 413);
    chunks.push(chunk);
  }
  try {
    const data: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (data && typeof data === "object" && !Array.isArray(data))
      return data as Record<string, unknown>;
  } catch {
    /* return the same message for malformed bodies */
  }
  throw new RequestError("请求格式有误，请刷新页面。");
}

interface Options {
  filename?: string;
  now?: () => number;
  opponent?: Opponent;
}

export function createApi({ filename, now = Date.now, opponent }: Options = {}) {
  const db = openStore(filename);
  const accounts = new Accounts(db, now);
  const engine = new Engine();
  const league = new League(db, accounts, opponent ?? engine.choose, now);
  const attempts = new Map<string, { count: number; until: number }>();
  let hashing = 0;
  function limit(ip: string) {
    const time = now();
    for (const [key, entry] of attempts) if (entry.until <= time) attempts.delete(key);
    const recent = attempts.get(ip) ?? { count: 0, until: time + 60000 };
    if (++recent.count > 16 || hashing >= 4)
      throw new RequestError("操作太频繁，请稍后再试。", 429);
    attempts.set(ip, recent);
  }

  async function handle(req: IncomingMessage, res: ServerResponse) {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    try {
      const action = req.url?.split("?")[0].slice("/api/".length);
      const origin = req.headers.origin;
      const host = req.headers.host;
      if (!host || (origin && origin !== `https://${host}` && origin !== `http://${host}`))
        throw new RequestError("请在游戏页面内操作。", 403);

      let token = tokenFrom(req);
      const changeSession = (newToken: string) => {
        token = newToken;
        const secure =
          origin?.startsWith("https:") || ("encrypted" in req.socket && req.socket.encrypted);
        const flags = `Path=/; HttpOnly; SameSite=Strict; Max-Age=${token ? SESSION_SECONDS : 0}${secure ? "; Secure" : ""}`;
        res.setHeader("Set-Cookie", `five_session=${token}; ${flags}`);
      };
      if (action === "hall") {
        if (req.method !== "GET") throw new RequestError("请重试。", 405);
      } else {
        if (req.method !== "POST") throw new RequestError("请重试。", 405);
        const body = await payload(req);
        switch (action) {
          case "register":
          case "login":
          case "password":
            if (action === "password") accounts.confirm(token, body.player);
            limit(req.socket.remoteAddress ?? "local");
            hashing++;
            try {
              const next =
                action === "password"
                  ? await accounts.change(token, body.password, body.next)
                  : await accounts.enter(action === "register", body.name, body.password, token);
              changeSession(next);
            } finally {
              hashing--;
            }
            break;
          case "logout":
            if (accounts.get(token)) accounts.confirm(token, body.player);
            accounts.revoke(token);
            changeSession("");
            break;
          case "start":
          case "move":
          case "resign":
            await league.act(token, action, body);
            break;
          default:
            throw new RequestError("找不到这个操作。", 404);
        }
      }
      res.end(JSON.stringify(league.hall(token)));
    } catch (error) {
      res.statusCode = error instanceof RequestError ? error.status : 500;
      res.end(
        JSON.stringify({
          error: error instanceof RequestError ? error.message : "服务暂时没有响应，请稍后再试。",
        }),
      );
    }
  }
  return {
    handle,
    close: () => {
      engine.close();
      db.close();
    },
  };
}
