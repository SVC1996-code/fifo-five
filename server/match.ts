import { type State, applyMove, initialState, legalMoves, replay } from "../src/core/index.ts";
import {
  DAILY_SIDES,
  RANK_RULES,
  type RankLevel,
  type Outcome,
  type RankGame,
} from "../src/league.ts";
export class RequestError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

export function playerName(nameInput: unknown) {
  const name = typeof nameInput === "string" ? nameInput.trim().normalize("NFKC") : "";
  if (!/^[\p{Script=Han}a-zA-Z0-9_]{2,12}$/u.test(name))
    throw new RequestError("棋名用 2 到 12 个字，可以有汉字、字母、数字或下划线。");
  return name;
}

export const outOfDate = () => new RequestError("这盘棋已有变化，请刷新后再继续。", 409);
export const newDay = () => new RequestError("今天的榜单已更新，请回到排行榜重新开局。", 409);
export const dayAt = (time: number) => new Date(time + 8 * 3600000).toISOString().slice(0, 10);

export interface GameRow {
  id: string;
  day: string;
  attempt: number;
  difficulty: RankLevel;
  moves: string;
  outcome: Outcome | null;
}
export function readGame(row: GameRow): RankGame {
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

export const standingsSQL = `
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
`;
export type Opponent = (position: State, difficulty: RankLevel) => Promise<number>;
export async function startGame(
  day: string,
  row: GameRow | undefined,
  body: Record<string, unknown>,
  opponent: Opponent,
) {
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
    const opening = await opponent(position, difficulty);
    applyMove(position, opening);
    moves.push(opening);
  }
  return { number, difficulty: difficulty as RankLevel, moves: JSON.stringify(moves) };
}

export async function nextTurn(
  action: "move" | "resign",
  row: GameRow,
  body: Record<string, unknown>,
  opponent: Opponent,
) {
  if (row.outcome || row.id !== body.id) throw outOfDate();
  const { moves, human } = readGame(row);
  if (body.ply !== moves.length) throw outOfDate();
  let outcome: Outcome | null = "resigned";
  if (action === "move") {
    const cell = body.cell;
    let position = replay(RANK_RULES, moves).at(-1)!;
    if (position.turn !== human || typeof cell !== "number" || !legalMoves(position).includes(cell))
      throw new RequestError("请在空的交叉点落子。");
    position = applyMove(position, cell).state;
    moves.push(cell);
    if (!position.result) {
      const response = await opponent(position, row.difficulty);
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
  return { moves: JSON.stringify(moves), outcome };
}
