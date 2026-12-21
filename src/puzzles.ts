import { applyMove, DEFAULT_RULES, replay } from "./core";
import { advancedPuzzles } from "./advancedPuzzles";

export const puzzleLevels = {
  入门: "一步连五，或挡住白棋。",
  简单: "两三步，等旧棋让路。",
  正常: "三步连五，别忘了防守。",
  困难: "四步连五，试着换方向。",
  极难: "五步连五，算准棋子寿命。",
} as const;

export interface Puzzle {
  id: string;
  title: string;
  level: keyof typeof puzzleLevels;
  hint: string;
  explanation: string;
  goal: "win" | "defend";
  /** 从题面开始，黑白双方合计的手数。 */
  maxPly: 1 | 2 | 3 | 5 | 7 | 9;
  /** 按黑棋步数分段的后续提示，最后一步可以从棋面直接推断。 */
  followUps?: readonly string[];
  /** 错着需要白棋另走一处才能反驳时，按从题面起的完整续着查找。 */
  refutations?: Readonly<Record<string, number>>;
  moves: readonly number[];
  /** 黑白交替的解法。保留每一种正确落点，白棋择有代表性的应手。 */
  variations: readonly (readonly number[])[];
}

export const puzzles: readonly Puzzle[] = [
  {
    id: "both-ends",
    title: "两岸皆通",
    level: "入门",
    goal: "win",
    maxPly: 1,
    moves: [19, 1, 20, 9, 21, 16, 22, 24],
    variations: [[18], [23]],
    hint: "沿着第四行的四枚黑棋，往两头看。",
    explanation: "四枚黑棋挨在一起，最左边和最右边都能补成五连。",
  },
  {
    id: "broken-bridge",
    title: "斜桥断处",
    level: "入门",
    goal: "win",
    maxPly: 1,
    moves: [10, 0, 15, 16, 25, 14, 30, 33, 17, 5],
    variations: [[20]],
    hint: "从左下角往右上方数，别漏了中间的空位。",
    explanation: "第 4 行第 3 列把两段斜线接了起来。右上角虽有白棋，却挡不住这五枚。",
  },
  {
    id: "guard-the-pass",
    title: "一子守关",
    level: "入门",
    goal: "defend",
    maxPly: 2,
    moves: [10, 1, 20, 7, 21, 19, 27, 25],
    variations: [[13, 14]],
    hint: "白棋有两对挨在一起，中间只差一枚。",
    explanation: "第 3 行第 2 列正好卡在两对白棋之间。占住这个缺口，白棋下一手就赢不了。",
  },
  {
    id: "false-promise",
    title: "虚实之间",
    level: "入门",
    goal: "defend",
    maxPly: 2,
    moves: [5, 0, 10, 30, 15, 31, 20, 32, 7, 33, 9, 29],
    variations: [[34, 25]],
    hint: "斜着补一枚，右上角的黑棋还能留住吗？",
    explanation: "右上角的黑棋会先消失。别急着接斜线，先下第 6 行第 5 列，封住白棋的四连。",
  },
  {
    id: "two-choices",
    title: "顾此失彼",
    level: "简单",
    goal: "win",
    maxPly: 3,
    moves: [19, 7, 20, 9, 22, 14],
    variations: [
      [21, 18, 23],
      [21, 23, 18],
    ],
    hint: "试着让白棋同时面对两个必须堵的空位。",
    explanation: "下在第 4 行第 4 列，四枚黑棋的两头都空着。白棋堵住一头，你就接另一头。",
  },
  {
    id: "borrowed-path",
    title: "借道而行",
    level: "简单",
    goal: "win",
    maxPly: 3,
    moves: [6, 15, 18, 4, 3, 24, 9, 7, 21, 20, 32, 28],
    variations: [[27, 33, 15]],
    hint: "第四列被白棋拦住了。那枚白棋还能留多久？",
    explanation: "先下第 5 行第 4 列。白棋一落子，第 3 行第 4 列就会空出来，补上去便是五连。",
  },
  {
    id: "crossroads",
    title: "攻守一着",
    level: "简单",
    goal: "win",
    maxPly: 3,
    moves: [7, 18, 13, 20, 25, 21, 10, 22],
    variations: [
      [19, 31, 1],
      [19, 1, 31],
    ],
    hint: "白棋横着差一枚，黑棋竖着也在等同一枚。",
    explanation: "第 4 行第 2 列既截住了白棋，又让黑棋竖着连成四枚。等白棋选一头，再走另一头。",
  },
  {
    id: "corner",
    title: "借角还击",
    level: "简单",
    goal: "win",
    maxPly: 3,
    moves: [2, 35, 27, 4, 7, 10, 14, 16, 21, 22, 24, 17],
    variations: [
      [28, 0, 35],
      [28, 23, 0],
      [28, 23, 35],
    ],
    hint: "先化解白棋的竖线，再看右下角的编号。",
    explanation: "第 5 行第 5 列挡住白棋，也接上了黑棋的斜线。白棋即使堵住左上角，也得让出右下角。",
  },
  {
    id: "stall",
    title: "缓兵一手",
    level: "简单",
    goal: "win",
    maxPly: 5,
    moves: [0, 4, 11, 15, 29, 30, 12, 31, 14, 33, 16, 27],
    variations: [
      [13, 32, 34, 17, 15],
      [13, 34, 32, 17, 15],
    ],
    hint: "第三行的白棋编号是 2。等它消失之前，别忘了守住底线。",
    explanation:
      "先补第 3 行第 2 列，再堵住最下面一行的白棋。等白棋让出第 3 行第 4 列，就能回头取胜。",
  },
  {
    id: "geese",
    title: "雁过留痕",
    level: "简单",
    goal: "win",
    maxPly: 5,
    moves: [5, 8, 23, 20, 0, 16, 2, 28, 14, 18, 25, 35],
    variations: [[26, 32, 8, 33, 20]],
    hint: "第三列的两枚白棋会依次消失。先看看哪一段能连成五枚。",
    explanation:
      "先占第 5 行第 3 列，接着在同一列里先补第 2 行，再补第 4 行。两处缺口刚好轮流空出来。",
  },
  {
    id: "change-course",
    title: "声东击西",
    level: "简单",
    goal: "win",
    maxPly: 5,
    moves: [6, 14, 23, 28, 30, 0, 7, 1, 21, 2, 35, 3],
    variations: [[4, 5, 14, 13, 28]],
    hint: "白棋已经四连。守住以后，从左上往右下看。",
    explanation: "先堵第 1 行第 5 列。白棋在第 3 行第 3 列和第 5 行第 5 列依次让路，黑棋跟上就赢。",
  },
  {
    id: "before-the-storm",
    title: "未雨绸缪",
    level: "简单",
    goal: "win",
    maxPly: 5,
    moves: [8, 1, 12, 3, 16, 19, 2, 20, 4, 22, 5, 10],
    variations: [[21, 11, 1, 0, 3]],
    hint: "白棋还没四连。再让它走一步，哪一行的两头都得守？",
    explanation:
      "先抢第 4 行第 4 列，不让白棋连成两头都空的四枚。再回到第一行，依次补第 2 列和第 4 列。",
  },
  ...advancedPuzzles,
];

export function puzzleGoal(puzzle: Puzzle): string {
  if (puzzle.goal === "defend") return "挡住白棋下一手";
  if (puzzle.maxPly === 1) return "黑棋一步连五";
  const steps = ["", "一", "两", "三", "四", "五"][Math.ceil(puzzle.maxPly / 2)];
  return `黑棋${steps}步内连五`;
}

function options(puzzle: Puzzle, played: readonly number[]) {
  if (played.length % 2) return [];
  return puzzle.variations.filter(
    (line) => line.length > played.length && played.every((move, i) => line[i] === move),
  );
}

export function suggestPuzzleMove(puzzle: Puzzle, played: readonly number[]): number | null {
  return options(puzzle, played)[0]?.[played.length] ?? null;
}

export function puzzleHint(puzzle: Puzzle, played: readonly number[]): string {
  if (!played.length) return puzzle.hint;
  const followUp = puzzle.followUps?.[played.length / 2 - 1];
  if (followUp) return followUp;
  const next = suggestPuzzleMove(puzzle, played);
  if (next === null) return puzzle.hint;
  const moves = [...puzzle.moves, ...played];
  const states = replay(DEFAULT_RULES, moves);
  const beforeWhite = states.at(-2)!;
  if (applyMove(beforeWhite, moves.at(-1)!).event.removed === next) {
    return "白棋刚让出一个位置。找找它先前挡住了哪条线。";
  }
  if (played.length + 1 === puzzle.maxPly) return "还差一枚。看看横、竖、斜哪个方向能接成五连。";
  return "留意白棋刚下的那枚。它下一手有机会连五吗？";
}

export interface PuzzleTurn {
  reply: number | null;
  status: "continue" | "success" | "failure";
  message: string;
}

/** played 只含题面以后的续着。页面不必搜索整棵棋树，实战与解法均按原规则落子。 */
export function playPuzzle(
  puzzle: Puzzle,
  played: readonly number[],
  move: number,
  variation = 0,
): PuzzleTurn {
  const lines = options(puzzle, played);
  if (!lines.length) throw Error("这盘挑战已经结束了，请重新试一盘。");
  const position = replay(DEFAULT_RULES, [...puzzle.moves, ...played]).at(-1)!;
  const black = applyMove(position, move);
  if (black.state.result?.kind === "win") {
    return { reply: null, status: "success", message: "黑棋连成五枚，过关了。" };
  }
  if (played.length + 1 === puzzle.maxPly) {
    return {
      reply: null,
      status: "failure",
      message: black.event.removed === null ? "这一步没能连五。" : "旧棋移走后，盘上还没有五连。",
    };
  }

  // 黑棋失误后，白棋通常能抢占要点。少数变化要另找反击，测试逐个核对。
  const choices = lines.filter((line) => line[played.length] === move);
  const replies = [...new Set(choices.map((line) => line[played.length + 1]))];
  const reply = replies.length
    ? (replies[variation % replies.length] ?? replies[0])
    : (puzzle.refutations?.[[...played, move].join("-")] ?? lines[0][played.length]);
  const white = applyMove(black.state, reply).state;
  const n = DEFAULT_RULES.boardSize;
  const point = `第 ${Math.floor(reply / n) + 1} 行第 ${(reply % n) + 1} 列`;
  if (white.result?.kind === "win") {
    return { reply, status: "failure", message: `白棋抢先在${point}连成了五枚。` };
  }
  if (!choices.length) {
    return {
      reply,
      status: "failure",
      message: `白棋抢占了${point}，剩下的步数已不能保证连五。`,
    };
  }
  if (puzzle.goal === "defend") {
    return { reply, status: "success", message: "守住了！白棋这一步没法连五。" };
  }
  return { reply, status: "continue", message: `白棋下在${point}，轮到你了。` };
}
