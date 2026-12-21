import {
  applyMove,
  DEFAULT_RULES,
  legalMoves,
  lines,
  other,
  type Player,
  type State,
} from "../../src/core";

const rows = lines(DEFAULT_RULES);
const size = DEFAULT_RULES.boardSize ** 2;
const length = DEFAULT_RULES.winLength;
const cap = 6;

// 只检查标准棋盘上刚下满十二枚后的短残局。九手内双方都来不及
// 换完一轮六枚棋，期间新下的棋不会消失，完整局面也不可能重复。
// 正式落子仍走游戏规则，剪枝只排除不可能在限步内连五的路线。
export function canFinishPuzzle(s: State, left: number): boolean {
  if (s.result) return s.result.kind === "win" && s.result.winner === "X";
  if (
    JSON.stringify(s.rules) !== JSON.stringify(DEFAULT_RULES) ||
    s.queues.X.length !== cap ||
    s.queues.O.length !== cap ||
    s.ply < 12 ||
    s.ply + left > 21 ||
    left < 1 ||
    (left % 2 === 1) !== (s.turn === "X")
  )
    throw Error("只支持从标准满盘题面起、以黑棋结束的九手内验证");
  return search(s, left);
}

// 正数是黑棋的编号，负数是白棋的编号。落下的同时己方 1 号消失，
// 又不能在原格续命。检查对手的下一手时，还要考虑我方即将让出的点。
function finishes(age: Int8Array, who: Player, afterRelease: boolean) {
  const sign = who === "X" ? 1 : -1;
  const gaps = new Set<number>();
  outer: for (const row of rows) {
    let gap = -1;
    for (const cell of row) {
      const value = age[cell] * sign;
      if (value > 1) continue;
      if (gap !== -1 || (value !== 0 && !(afterRelease && value === -1))) continue outer;
      gap = cell;
    }
    if (gap !== -1) gaps.add(gap);
  }
  return gaps;
}

function search(s: State, left: number): boolean {
  if (s.result) return s.result.kind === "win" && s.result.winner === "X";
  const black = s.turn === "X";
  const age = new Int8Array(size);
  s.queues.X.forEach((m, i) => (age[m] = i + 1));
  s.queues.O.forEach((m, i) => (age[m] = -i - 1));
  if (finishes(age, s.turn, false).size) return black;
  if (left === 1) return false;
  const threats = [...finishes(age, other(s.turn), true)];
  if (threats.length > 1 || (threats.length && age[threats[0]])) return !black;
  if (left === 2) return false;
  const tryMove = (cell: number) => search(applyMove(s, cell).state, left - 1);
  if (threats.length) return tryMove(threats[0]);

  // 逐个检查黑棋可能取胜的时刻。在黑棋第 t 步时，原有的黑 1..t 已离开，
  // 白棋已下 t-1 步（白先走时为 t 步）。若五格中仍有白棋，或剩下的
  // 老黑棋再加 t 颗新棋也凑不齐五枚，就排除这条线。
  const weight = new Int32Array(size);
  let shared: number[] | undefined;
  let spare = false;
  for (const row of rows) {
    for (let t = black ? 2 : 1; t <= Math.ceil(left / 2); t++) {
      const whiteSteps = black ? t - 1 : t;
      if (row.some((m) => age[m] < -whiteSteps)) continue;
      const survivors = row.filter((m) => age[m] > t).length;
      if (survivors + t < length) continue;
      if (survivors + t > length) spare = true;
      shared =
        shared === undefined
          ? row.filter((m) => !age[m] || (black && age[m] === 1))
          : shared.filter((m) => row.includes(m));
      for (const m of row) weight[m] += 2 ** (length - t);
    }
  }
  if (!shared) return false;
  // 所有可赢路线若都要经过某个空位，白棋一占就能破局。黑先走时
  // 只能先抢这个点，也不能留下第二个共用空位（包括黑 1 号的原位）。
  if (shared.length) {
    return black && shared.length === 1 && !age[shared[0]] && tryMove(shared[0]);
  }
  // 没有多余步数时，黑棋每一步都必须在某条可行线上。白棋的
  // 合法防守全部保留，权重只改变验证顺序，不会截断搜索。
  const moves = legalMoves(s)
    .filter((m) => !black || spare || weight[m])
    .sort((a, b) => weight[b] - weight[a]);
  return black ? moves.some(tryMove) : moves.every(tryMove);
}
