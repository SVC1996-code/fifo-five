import { configuredClient, prepareGoogle, readSession, signIn, signOut } from "./google.ts";
import { chooseMove } from "../src/ai/index.ts";
import { DRAW_POINTS, WIN_POINTS, type Hall, type Standing } from "../src/league.ts";
import {
  dayAt,
  newDay,
  nextTurn,
  outOfDate,
  playerName,
  readGame,
  RequestError,
  standingsSQL,
  startGame,
  type GameRow,
  type Opponent,
} from "./match.ts";

export interface Statement {
  bind(...values: (string | number | null)[]): Statement;
  first<T>(): Promise<T | null>;
  run(): Promise<{ meta: { changes: number } }>;
}
export interface Database {
  prepare(sql: string): Statement;
  batch(statements: Statement[]): Promise<{ results: unknown[] }[]>;
}

const opponent: Opponent = async (position, difficulty) => {
  // Worker 执行计算期间时钟不一定前进，用固定节点上限约束每手的计算量。
  const { move } = chooseMove(position, {
    maxNodes: difficulty === "困难" ? 1400 : 240,
    maxDepth: difficulty === "困难" ? 5 : 3,
    seed: 1,
    timeMs: null,
  });
  if (move === null) throw new RequestError("电脑没能落子，请再试一次。", 503);
  return move;
};

const json = (data: unknown, status = 200, cookie?: string) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      ...(cookie ? { "Set-Cookie": cookie } : {}),
    },
  });

async function input(request: Request, limit: number) {
  const origin = request.headers.get("origin");
  if (
    origin !== new URL(request.url).origin ||
    request.headers.get("x-five") !== "1" ||
    request.headers.get("content-type")?.split(";")[0].trim() !== "application/json"
  ) {
    throw new RequestError("请回到游戏页面操作。", 403);
  }
  const reader = request.body?.getReader();
  if (!reader) throw new RequestError("请重新提交这一步。");
  const decoder = new TextDecoder();
  let size = 0,
    text = "";
  for (;;) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.length;
    if (size > limit) {
      await reader.cancel();
      throw new RequestError("提交的内容过长。", 413);
    }
    text += decoder.decode(part.value, { stream: true });
  }
  let data;
  try {
    data = JSON.parse(text + decoder.decode());
  } catch {
    throw new RequestError("请重新提交这一步。");
  }
  if (!data || typeof data !== "object" || Array.isArray(data))
    throw new RequestError("请重新提交这一步。");
  return data as Record<string, unknown>;
}

type Player = { name: string };
const userRow = (db: Database, id: string) =>
  db.prepare("SELECT name FROM players WHERE id=?").bind(id).first<Player>();

async function hall(db: Database, id: string | null, day: string): Promise<Hall> {
  const player = id ? await userRow(db, id) : null;
  const scores = db
    .prepare(standingsSQL)
    .bind(WIN_POINTS.困难, WIN_POINTS.正常, DRAW_POINTS, day, player?.name ?? null);
  const statements = [scores];
  if (player)
    statements.push(
      db.prepare("SELECT * FROM games WHERE player=? AND day=? ORDER BY attempt").bind(id, day),
    );
  const [ranking, games] = await db.batch(statements);
  const rows = ranking.results as Standing[];
  return {
    day,
    signedIn: !!id,
    leaders: rows.slice(0, 20),
    account: player
      ? {
          name: player.name,
          standing: rows.find((row) => row.name === player.name) ?? null,
          games: (games.results as GameRow[]).map(readGame),
        }
      : null,
  };
}

export async function online(
  request: Request,
  db: Database,
  {
    now = Date.now,
    robot = opponent,
    googleClientId,
  }: {
    now?: () => number;
    robot?: Opponent;
    googleClientId?: string;
  } = {},
) {
  try {
    const action = new URL(request.url).pathname.slice("/api/".length);
    const time = now();
    const day = dayAt(time);
    const { key, id } = await readSession(request, db, time);
    if (action === "hall" && request.method === "GET") return json(await hall(db, id, day));
    if (
      request.method !== "POST" ||
      !["google-options", "google", "logout", "register", "start", "move", "resign"].includes(
        action,
      )
    )
      throw new RequestError("没有找到这个操作。", 404);
    const data = await input(request, action === "google" ? 8192 : 1024);
    if (action === "google-options" || action === "google") {
      if (id) throw new RequestError("这个浏览器已经登录了，刷新一下吧。", 409);
      const client = configuredClient(googleClientId);
      if (action === "google-options") {
        const { clientId, nonce, cookie } = await prepareGoogle(client);
        return json({ clientId, nonce }, 200, cookie);
      }
      const login = await signIn(db, client, key, data.credential, time);
      return json(await hall(db, login.id, dayAt(now())), 200, login.cookie);
    }
    if (action === "logout") {
      const player = id ? await userRow(db, id) : null;
      if (id && data.player !== (player?.name ?? "")) throw outOfDate();
      const clear = await signOut(db, key, time);
      return json(await hall(db, null, day), 200, clear);
    }
    if (!id) throw new RequestError("请先用 Google 账号登录，再参加排位。", 401);
    if (action === "register") {
      const name = playerName(data.name);
      const created = await db
        .prepare("INSERT INTO players(id,name) VALUES(?,?) ON CONFLICT DO NOTHING")
        .bind(id, name)
        .run();
      if (!created.meta.changes) {
        const current = await userRow(db, id);
        if (!current) throw new RequestError("这个棋名已有人使用，换一个试试。", 409);
        if (current.name !== name)
          throw new RequestError("这个账号已有棋名，刷新后就能看到。", 409);
      }
    } else {
      const player = await userRow(db, id);
      if (!player) throw new RequestError("先取个棋名吧。", 401);
      const row = await db
        .prepare("SELECT * FROM games WHERE player=? AND day=? ORDER BY attempt DESC LIMIT 1")
        .bind(id, day)
        .first<GameRow>();
      let save: Statement;
      if (action === "start") {
        if (data.player !== player.name) throw outOfDate();
        const { number, difficulty, moves } = await startGame(day, row ?? undefined, data, robot);
        save = db
          .prepare(
            "INSERT INTO games (id,player,day,attempt,difficulty,moves) VALUES (?,?,?,?,?,?) ON CONFLICT DO NOTHING",
          )
          .bind(crypto.randomUUID(), id, day, number, difficulty, moves);
      } else {
        if (!row || (action !== "move" && action !== "resign")) throw outOfDate();
        const { moves, outcome } = await nextTurn(action, row, data, robot);
        save = db
          .prepare(
            "UPDATE games SET moves=?,outcome=? WHERE id=? AND player=? AND day=? AND moves=? AND outcome IS NULL",
          )
          .bind(moves, outcome, row.id, id, day, row.moves);
      }
      if (dayAt(now()) !== day) throw newDay();
      if (!(await save.run()).meta.changes) throw outOfDate();
    }
    return json(await hall(db, id, dayAt(now())));
  } catch (err) {
    if (err instanceof RequestError) return json({ error: err.message }, err.status);
    return json({ error: "暂时连不上排位，稍后刷新一下吧。" }, 503);
  }
}
