import { expect, it } from "vitest";
import { applyMove, DEFAULT_RULES, legalMoves, replay, type State } from "../src/core";
import { playPuzzle, puzzleGoal, puzzles, suggestPuzzleMove, type Puzzle } from "../src/puzzles";
import { proveMate } from "../src/research/mate";

function canForceWin(state: State, maxPly: number) {
  const proof = proveMate(state, { attacker: "X", maxPly, maxNodes: 500_000, timeMs: null });
  // 不把搜索未完成的局面算成无解。
  expect(proof.result).not.toBe("unknown");
  return proof.result === "forced-win";
}

it("十二盘挑战分三组，题名、进度标识和初始棋局各不重复", () => {
  expect(puzzles).toHaveLength(12);
  expect(new Set(puzzles.map((p) => p.id)).size).toBe(puzzles.length);
  expect(new Set(puzzles.map((p) => p.title)).size).toBe(puzzles.length);
  expect(new Set(puzzles.map((p) => p.moves.join())).size).toBe(puzzles.length);
  for (const [index, p] of puzzles.entries()) {
    expect(p.level).toBe(["入门", "进阶", "高手"][Math.floor(index / 4)]);
    expect(p.goal === "defend").toBe(p.maxPly === 2);
    expect(puzzleGoal(p)).toMatch(/挡住|连五/);
    expect(p.hint.length).toBeGreaterThan(0);
    expect(p.explanation.length).toBeGreaterThan(0);
    const start = replay(DEFAULT_RULES, p.moves).at(-1)!;
    expect(start.result).toBeNull();
    expect(start.turn).toBe("X");
    expect(() => playPuzzle(p, [], start.queues.X[0])).toThrow(/空格/);
    if (p.maxPly > 2) expect(canForceWin(start, p.maxPly - 2)).toBe(false);
  }
});

function verifyNode(puzzle: Puzzle, played: number[]) {
  const start = replay(DEFAULT_RULES, [...puzzle.moves, ...played]).at(-1)!;
  const left = puzzle.maxPly - played.length;
  const accepted: number[] = [];
  const suggestion = suggestPuzzleMove(puzzle, played);
  const choices = puzzle.variations.filter((line) => played.every((m, i) => line[i] === m));
  for (const move of legalMoves(start)) {
    const black = applyMove(start, move).state;
    const result = playPuzzle(puzzle, played, move);
    const context = `${puzzle.title}，续着 ${[...played, move].join("、")}`;
    const white = result.reply !== null ? applyMove(black, result.reply).state : null;
    if (result.status !== "failure") accepted.push(move);
    if (puzzle.goal === "defend") {
      const loses = legalMoves(black).some(
        (reply) => applyMove(black, reply).state.result?.kind === "win",
      );
      expect(result.status, context).toBe(loses ? "failure" : "success");
      if (loses) expect(white?.result, context).toMatchObject({ kind: "win", winner: "O" });
    } else if (left === 1) {
      expect(result.reply, context).toBeNull();
      expect(result.status, context).toBe(black.result?.kind === "win" ? "success" : "failure");
    } else if (result.status === "failure") {
      // 反例必须是一手合法的白棋，使黑棋在剩下的步数里无法保证取胜。
      expect(white, context).not.toBeNull();
      expect(canForceWin(white!, left - 2), context).toBe(false);
    } else {
      // 从白棋应手前开始验证，排除只能靠电脑配合才能过关的解法。
      expect(canForceWin(black, left - 1), context).toBe(true);
      expect(result.status, context).toBe("continue");
      const replies = new Set<number>();
      for (let i = 0; i < choices.length; i++) {
        const turn = playPuzzle(puzzle, played, move, i);
        expect(turn.status, context).toBe("continue");
        expect(turn.reply, context).not.toBeNull();
        if (replies.has(turn.reply!)) continue;
        replies.add(turn.reply!);
        verifyNode(puzzle, [...played, move, turn.reply!]);
      }
      const expected = choices
        .filter((row) => row[played.length] === move)
        .map((row) => row[played.length + 1]);
      expect(replies, context).toEqual(new Set(expected));
    }
  }
  expect(accepted).toContain(suggestion);
  expect(new Set(accepted)).toEqual(new Set(choices.map((row) => row[played.length])));
  if (puzzle.goal === "defend") expect(accepted).toHaveLength(1);
}

for (const puzzle of puzzles) {
  it(`${puzzle.title}：所有能过关的解都认可，每个错着都有反例`, () => {
    verifyNode(puzzle, []);
    for (const line of puzzle.variations) {
      const end = replay(DEFAULT_RULES, [...puzzle.moves, ...line]).at(-1)!;
      expect(line.length).toBe(puzzle.maxPly);
      expect(suggestPuzzleMove(puzzle, line)).toBeNull();
      if (puzzle.goal === "win") {
        expect(end.result).toMatchObject({ kind: "win", winner: "X" });
      } else expect(end.result).toBeNull();
    }
  }, 30000);
}
