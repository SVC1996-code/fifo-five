import { applyMove, legalMoves, lines, other, type State } from "../core";
import { chooseMove, DIFFICULTIES } from "./index";

export type PracticeHint = {
  kind: "win" | "block" | "borrow" | "fork" | "build" | "draw" | "trapped";
  move: number | null;
  idea: string;
};

function direction(line: number[], n: number) {
  const step = line[1] - line[0];
  if (step === 1) return `第 ${Math.floor(line[0] / n) + 1} 行`;
  if (step === n) return `第 ${(line[0] % n) + 1} 列`;
  return step === n + 1 ? "向右下的斜线" : "向左下的斜线";
}

// 只在能逐一接住对手每种应手时，才提示“两步能赢”。预筛时也要扣掉自己
// 第二次落子会失去的棋，并允许对方即将消失的棋给我们让路。
function twoMoveHint(s: State, cells: number[]): PracticeHint | null {
  const { rules, turn } = s;
  const limit = rules.retention.kind === "fifo" ? rules.retention.maxStones : Infinity;
  if (s.queues[turn].length < rules.winLength - 2) return null;
  const theirs = s.queues[other(turn)];
  const leaving = theirs.length === limit ? theirs[0] : null;
  for (const move of cells) {
    const child = applyMove(s, move).state;
    if (child.result) continue;
    const own = child.queues[turn];
    const remaining = new Set(own.length === limit ? own.slice(1) : own);
    const holes = new Set<number>();
    for (const line of lines(rules)) {
      const empty = line.filter((x) => !remaining.has(x));
      if (empty.length !== 1) continue;
      const x = empty[0];
      if (!own.includes(x) && (!theirs.includes(x) || x === leaving)) holes.add(x);
    }
    const borrow = leaving !== null && holes.has(leaving);
    if (!borrow && holes.size < 2) continue;
    const replies = legalMoves(child);
    const forced = replies.every((reply) => {
      const next = applyMove(child, reply).state;
      return (
        !next.result &&
        [...holes].some((x) => x !== reply && applyMove(next, x).state.result?.kind === "win")
      );
    });
    if (forced) {
      return borrow
        ? { kind: "borrow", move, idea: "对手有枚棋要消失了。先接一枚，等它让路。" }
        : { kind: "fork", move, idea: "找个能留下两个赢棋位置的点，对手只能挡一处。" };
    }
  }
  return null;
}

export function practiceHint(s: State): PracticeHint | null {
  const cells = legalMoves(s);
  if (!cells.length) return null;
  const { move, safeMoves } = chooseMove(s, DIFFICULTIES.正常, "tactical");
  if (move === null) return null;
  const child = applyMove(s, move).state;
  if (child.result?.kind === "win") {
    const where = direction(child.result.line, s.rules.boardSize);
    return { kind: "win", move, idea: `看看${where}，这一步就能赢。` };
  }
  if (!safeMoves) {
    return {
      kind: "trapped",
      move: null,
      idea: "这一步已经守不住了。试试再悔一步，提前堵住对手。",
    };
  }
  const plan = twoMoveHint(s, cells);
  if (plan) return plan;
  if (child.result?.kind === "draw") {
    return { kind: "draw", move, idea: "有一步能让这盘棋和棋。" };
  }
  if (safeMoves < cells.length) {
    return { kind: "block", move, idea: "对手下一手就能赢，先堵住那个缺口。" };
  }
  if (!s.queues[s.turn].length) {
    return { kind: "build", move, idea: "先往中间靠，横、竖、斜都方便接。" };
  }
  const own = child.queues[s.turn];
  const enemy = child.queues[other(s.turn)];
  const count = (line: number[]) => line.filter((x) => own.includes(x)).length;
  const line = lines(s.rules)
    .filter((row) => row.includes(move) && !row.some((x) => enemy.includes(x)))
    .sort((a, b) => count(b) - count(a))[0];
  const idea =
    line && count(line) > 1
      ? `试着顺着${direction(line, s.rules.boardSize)}接一枚，给下一手留空间。`
      : "留意双方的棋，找个既能接应又能拦路的位置。";
  return { kind: "build", move, idea };
}
