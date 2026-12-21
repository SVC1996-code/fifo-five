import { describe, expect, it } from "vitest";
import { chooseMove, DEFAULT_DIFFICULTY, DIFFICULTIES } from "../src/ai";
import { practiceHint } from "../src/ai/coach";
import { applyMove, DEFAULT_RULES, initialState, legalMoves, replay } from "../src/core";
import { puzzles } from "../src/puzzles";
import { RANK_RULES, LEVELS } from "../src/league";
import fixtures from "../experiments/fixtures/rule-cases.json";

const puzzle = (number: number) => replay(DEFAULT_RULES, puzzles[number - 1].moves).at(-1)!;
const seeds = Array.from({ length: 20 }, (_, i) => i);

describe("五档电脑", () => {
  it("新玩家默认简单，入门和简单不向后搜索，长线推演留给极难", () => {
    expect(DEFAULT_DIFFICULTY).toBe("简单");
    expect(Object.keys(DIFFICULTIES)).toEqual(["入门", "简单", "正常", "困难", "极难"]);
    expect(Object.values(DIFFICULTIES).map((d) => d.maxDepth)).toEqual([0, 0, 2, 3, 8]);
    expect(LEVELS).toEqual(["正常", "困难"]);
    for (const level of ["入门", "简单"]) {
      const moves = seeds.map((seed) => {
        const result = chooseMove(initialState(), { ...DIFFICULTIES[level], seed });
        expect(result.depth).toBe(0);
        expect(result.nodes).toBe(0);
        expect(result.tacticalNodes).toBeGreaterThan(0);
        return result.move;
      });
      expect(new Set(moves).size).toBeGreaterThan(2);
    }
  });

  it("每档都能抓住眼前的胜着，入门会漏防，简单看得出旧棋先走的假五连", () => {
    const win = puzzle(2);
    const mustBlock = puzzle(3);
    const falseWin = puzzle(4);
    for (const level of Object.values(DIFFICULTIES)) expect(chooseMove(win, level).move).toBe(20);
    const beginner = seeds.map(
      (seed) => chooseMove(mustBlock, { ...DIFFICULTIES.入门, seed }).move,
    );
    expect(beginner).toContain(13);
    expect(beginner.some((move) => move !== 13)).toBe(true);
    for (const seed of seeds) {
      expect(chooseMove(mustBlock, { ...DIFFICULTIES.简单, seed }).move).toBe(13);
      expect(chooseMove(falseWin, { ...DIFFICULTIES.简单, seed }).move).toBe(34);
    }
  });

  it.each(LEVELS)("%s的排位和练习在相同开局下走法一致，使用固定计算量", (level) => {
    const moves = [14, 15, 20, 21];
    const budget = DIFFICULTIES[level];
    const training = chooseMove(replay(DEFAULT_RULES, moves).at(-1)!, budget);
    const ranked = chooseMove(replay(RANK_RULES, moves).at(-1)!, budget);
    expect(budget.timeMs).toBeNull();
    expect(ranked.move).toBe(training.move);
    expect(ranked.nodes).toBeLessThanOrEqual(budget.maxNodes);
    expect(ranked.depth).toBeGreaterThanOrEqual(2);
    expect(ranked.depth).toBeLessThanOrEqual(budget.maxDepth);
    expect(ranked.move).toBe(chooseMove(replay(RANK_RULES, moves).at(-1)!, budget).move);
  });
});

describe("人机练习提示", () => {
  it("能直接赢就先赢，快消失的棋不算进五连", () => {
    expect(practiceHint(puzzle(1))).toMatchObject({ kind: "win", move: 18 });
    expect(practiceHint(puzzle(3))).toMatchObject({ kind: "block", move: 13 });
    expect(practiceHint(puzzle(4))).toMatchObject({ kind: "block", move: 34 });
    expect(practiceHint(applyMove(puzzle(1), 18).state)).toBeNull();
  });
  it.each([
    [5, 21, "fork"],
    [6, 27, "borrow"],
    [7, 19, "fork"],
  ] as const)("第 %i 关提示的两步连五经得住白棋每个合法应手", (number, move, kind) => {
    const s = puzzle(number);
    expect(practiceHint(s)).toMatchObject({ kind, move });
    const black = applyMove(s, move).state;
    for (const reply of legalMoves(black)) {
      const white = applyMove(black, reply).state;
      expect(legalMoves(white).some((m) => applyMove(white, m).state.result?.kind === "win")).toBe(
        true,
      );
    }
  });
  it("已经来不及防守就不画圈，不把和棋当成胜着", () => {
    const moves = fixtures.cases[1].prefixMoves.map(([r, c]) => r * 6 + c);
    expect(practiceHint(replay(DEFAULT_RULES, moves).at(-1)!)).toMatchObject({
      kind: "trapped",
      move: null,
    });
    expect(practiceHint(initialState({ ...DEFAULT_RULES, matchPlyLimit: 1 }))?.kind).toBe("draw");
    expect(practiceHint(initialState())?.kind).toBe("build");
  });
});
