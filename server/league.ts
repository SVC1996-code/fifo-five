import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { applyMove, initialState, legalMoves, replay } from "../src/core/index.ts";
import {
  DAILY_SIDES,
  RANK_RULES,
  WIN_POINTS,
  DRAW_POINTS,
  type RankLevel,
  type Hall,
  type Outcome,
  type RankGame,
  type Standing,
} from "../src/league.ts";
import type { Accounts } from "./auth.ts";
import type { Opponent } from "./engine.ts";
import { RequestError } from "./store.ts";

const outOfDate = () => new RequestError("这盘棋已有变化，请刷新后再继续。", 409);
const newDay = () => new RequestError("今天的榜单已更新，请回到排行榜重新开局。", 409);
export const dayAt = (time: number) => new Date(time + 8 * 3600000).toISOString().slice(0, 10);

interface GameRow {
  id: string;
  day: string;
  attempt: number;
  difficulty: RankLevel;
  moves: string;
  outcome: Outcome | null;
}
function readGame(row: GameRow): RankGame {
  return {
    id: row.id,
    day: row.day,
    number: row.attempt,
    difficulty: row.difficulty,
    human: DAILY_SIDES[row.attempt - 1],
    moves: JSON.parse(row.moves),
    outcome: row.outcome,
  };
}

export class League {
  private playing = new Set<number>();
  constructor(
    private db: DatabaseSync,
    private accounts: Accounts,
    private opponent: Opponent,
    private now: () => number,
  ) {}

  hall(token: string): Hall {
    const player = this.accounts.get(token),
      day = dayAt(this.now());
    const scores = this.db
      .prepare(
        `
      WITH totals AS (
        SELECT p.name,
          sum(CASE g.outcome WHEN 'win' THEN CASE g.difficulty WHEN '困难' THEN ? ELSE ? END WHEN 'draw' THEN ? ELSE 0 END) AS points,
          sum(g.outcome='win') AS wins, sum(g.outcome='draw') AS draws,
          sum(g.outcome IN ('loss','resigned')) AS losses,
          sum(CASE WHEN g.outcome='win' THEN json_array_length(g.moves) ELSE 0 END) AS winningPlies
        FROM games g JOIN players p ON g.player=p.id
        WHERE g.day=? AND g.outcome IS NOT NULL GROUP BY p.id
      ), places AS (
        SELECT *,rank() OVER (ORDER BY points DESC,wins DESC,winningPlies ASC) AS place FROM totals
      ), leaders AS (SELECT * FROM places ORDER BY place,name LIMIT 20)
      SELECT * FROM leaders UNION SELECT * FROM places WHERE name=? ORDER BY place,name
    `,
      )
      .all(
        WIN_POINTS.困难,
        WIN_POINTS.正常,
        DRAW_POINTS,
        day,
        player?.name ?? null,
      ) as unknown as Standing[];
    const games = player
      ? (this.db
          .prepare("SELECT * FROM games WHERE player=? AND day=? ORDER BY attempt")
          .all(player.id, day) as unknown as GameRow[])
      : [];
    return {
      day,
      leaders: scores.slice(0, 20),
      account: player
        ? {
            name: player.name,
            standing: scores.find((row) => row.name === player.name) ?? null,
            games: games.map(readGame),
          }
        : null,
    };
  }

  async act(token: string, action: "start" | "move" | "resign", body: Record<string, unknown>) {
    const { id } =
      action === "start" ? this.accounts.confirm(token, body.player) : this.accounts.require(token);
    if (this.playing.has(id)) throw outOfDate();
    this.playing.add(id);
    const day = dayAt(this.now());
    const verify = () => {
      if (this.accounts.require(token).id !== id) throw outOfDate();
      if (dayAt(this.now()) !== day) throw newDay();
    };
    try {
      const row = this.db
        .prepare("SELECT * FROM games WHERE player=? AND day=? ORDER BY attempt DESC LIMIT 1")
        .get(id, day) as unknown as GameRow | undefined;
      if (action === "start") {
        if (body.day !== day) throw newDay();
        const difficulty = body.difficulty;
        if (difficulty !== "正常" && difficulty !== "困难")
          throw new RequestError("排位只能选正常或困难。");
        if (row && !row.outcome) throw new RequestError("今天还有一盘没下完，先继续这盘吧。", 409);
        const number = (row?.attempt ?? 0) + 1;
        if (number > DAILY_SIDES.length)
          throw new RequestError("今天的排位局都下完了，明天再来吧。", 409);
        if (body.number !== number) throw outOfDate();
        const moves: number[] = [];
        if (DAILY_SIDES[number - 1] === "O") {
          const position = initialState(RANK_RULES);
          const opening = await this.opponent(position, difficulty);
          applyMove(position, opening);
          moves.push(opening);
        }
        verify();
        const created = this.db
          .prepare(
            `INSERT INTO games (id,player,day,attempt,difficulty,moves) VALUES (?,?,?,?,?,?)
          ON CONFLICT DO NOTHING`,
          )
          .run(randomUUID(), id, day, number, difficulty, JSON.stringify(moves));
        if (!created.changes) throw outOfDate();
        return;
      }
      if (!row || row.outcome || row.id !== body.id) throw outOfDate();
      const { moves, human } = readGame(row);
      if (body.ply !== moves.length) throw outOfDate();
      let outcome: Outcome | null = "resigned";
      if (action === "move") {
        const cell = body.cell;
        let position = replay(RANK_RULES, moves).at(-1)!;
        if (
          position.turn !== human ||
          typeof cell !== "number" ||
          !legalMoves(position).includes(cell)
        )
          throw new RequestError("请在空的交叉点落子。");
        position = applyMove(position, cell).state;
        moves.push(cell);
        if (!position.result) {
          const response = await this.opponent(position, row.difficulty);
          position = applyMove(position, response).state;
          moves.push(response);
        }
        const result = position.result;
        outcome = !result
          ? null
          : result.kind === "draw"
            ? "draw"
            : result.winner === human
              ? "win"
              : "loss";
      }
      verify();
      const saved = this.db
        .prepare(
          `UPDATE games SET moves=?,outcome=?
        WHERE id=? AND player=? AND moves=? AND outcome IS NULL`,
        )
        .run(JSON.stringify(moves), outcome, row.id, id, row.moves);
      if (!saved.changes) throw outOfDate();
    } finally {
      this.playing.delete(id);
    }
  }
}
