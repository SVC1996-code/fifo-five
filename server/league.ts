import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { WIN_POINTS, DRAW_POINTS, type Hall, type Standing } from "../src/league.ts";
import type { Accounts } from "./auth.ts";
import {
  dayAt,
  outOfDate,
  newDay,
  readGame,
  standingsSQL,
  startGame,
  nextTurn,
  type GameRow,
  type Opponent,
} from "./match.ts";
export { dayAt } from "./match.ts";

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
      .prepare(standingsSQL)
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
        const { number, difficulty, moves } = await startGame(day, row, body, this.opponent);
        verify();
        const created = this.db
          .prepare(
            `INSERT INTO games (id,player,day,attempt,difficulty,moves) VALUES (?,?,?,?,?,?)
          ON CONFLICT DO NOTHING`,
          )
          .run(randomUUID(), id, day, number, difficulty, moves);
        if (!created.changes) throw outOfDate();
        return;
      }
      if (!row) throw outOfDate();
      const { moves, outcome } = await nextTurn(action, row, body, this.opponent);
      verify();
      const saved = this.db
        .prepare(
          `UPDATE games SET moves=?,outcome=?
        WHERE id=? AND player=? AND moves=? AND outcome IS NULL`,
        )
        .run(moves, outcome, row.id, id, row.moves);
      if (!saved.changes) throw outOfDate();
    } finally {
      this.playing.delete(id);
    }
  }
}
