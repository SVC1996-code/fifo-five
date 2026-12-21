import { expect, it } from "vitest";
import { applyMove, DEFAULT_RULES, legalMoves, replay, type State } from "../src/core";
import {
  playPuzzle,
  puzzleGoal,
  puzzleHint,
  puzzles,
  suggestPuzzleMove,
  type Puzzle,
} from "../src/puzzles";
import { canFinishPuzzle } from "./helpers/puzzleProof";
import { proveMate } from "../src/research/mate";

function canForceWin(state: State, maxPly: number) {
  if (maxPly > 4 && state.ply >= 12) return canFinishPuzzle(state, maxPly);
  const proof = proveMate(state, { attacker: "X", maxPly, maxNodes: 500_000, timeMs: null });
  // 不把搜索未完成的局面算成无解。
  expect(proof.result).not.toBe("unknown");
  return proof.result === "forced-win";
}

it("三十六盘挑战分五组，题名、进度标识和初始棋局各不重复", () => {
  expect(puzzles).toHaveLength(36);
  expect(new Set(puzzles.map((p) => p.id)).size).toBe(puzzles.length);
  expect(new Set(puzzles.map((p) => p.title)).size).toBe(puzzles.length);
  expect(new Set(puzzles.map((p) => p.moves.join())).size).toBe(puzzles.length);
  for (const [index, p] of puzzles.entries()) {
    expect(p.level).toBe(["入门", "简单", "正常", "困难", "极难"][Math.floor((index + 4) / 8)]);
    if (index >= 12) {
      expect(p.moves).toHaveLength(12);
      expect(p.maxPly).toBe(5 + 2 * Math.floor((index - 12) / 8));
      expect(p.followUps).toHaveLength((p.maxPly - 3) / 2);
      expect(puzzleGoal(p)).toContain(["三步", "四步", "五步"][Math.floor((index - 12) / 8)]);
    }
    expect(p.goal === "defend").toBe(p.maxPly === 2);
    expect(puzzleGoal(p)).toMatch(/挡住|连五/);
    expect(p.hint.length).toBeGreaterThan(0);
    expect(p.explanation.length).toBeGreaterThan(0);
    const start = replay(DEFAULT_RULES, p.moves).at(-1)!;
    expect(start.result).toBeNull();
    expect(start.turn).toBe("X");
    expect(() => playPuzzle(p, [], start.queues.X[0])).toThrow(/空格/);
    if (p.maxPly > 2) expect(canForceWin(start, p.maxPly - 2), p.title).toBe(false);
  }
}, 30_000);

it("短残局验证与逐手穷举一致，包括白棋先应和黑棋挡错的位置", () => {
  for (const p of puzzles.filter((p) => p.moves.length === 12 && p.maxPly >= 3)) {
    const seq = p.variations[0];
    const moves = [...p.moves, ...seq.slice(0, -3)];
    const start = replay(DEFAULT_RULES, moves).at(-1)!;
    const first = applyMove(start, seq.at(-3)!).state;
    const another = applyMove(
      start,
      legalMoves(start).find((m) => m !== seq.at(-3))!,
    ).state;
    for (const s of [start, first, another]) {
      const left = s.turn === "X" ? 3 : 2;
      expect(canFinishPuzzle(s, left), p.title).toBe(canForceWin(s, left));
    }
  }
}, 30_000);

function verifyNode(puzzle: Puzzle, played: number[]) {
  const start = replay(DEFAULT_RULES, [...puzzle.moves, ...played]).at(-1)!;
  const left = puzzle.maxPly - played.length;
  const accepted: number[] = [];
  expect(puzzleHint(puzzle, played)).toBeTruthy();
  if (left > 2 && played.length && puzzle.moves.length === 12) {
    expect(canFinishPuzzle(start, left - 2), puzzle.title).toBe(false);
  }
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
  if (puzzle.followUps && !played.length) expect(accepted).toHaveLength(1);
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
