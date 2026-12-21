import type { Player, State } from "../core";
import type { Settings } from "../storage";
import { coord, Icon, limitOf, reasons, RulesSummary, Stone, stoneName } from "./shared";

interface Props {
  position: State;
  settings: Settings;
  replaying: boolean;
  thinking: boolean;
  resigned?: boolean;
  ranked?: boolean;
  hint?: { message: string | null; label: string; click: () => void };
  lastRemoval: number | null;
  toggleAge: () => void;
  highlight: (cell: number | null) => void;
}

const introductions: Record<string, string> = {
  入门: "电脑偶尔会漏防，试着把棋连起来。",
  简单: "电脑会挡，试试让它两头都得守。",
  正常: "最多看两手，算到你下一步怎么接。",
  困难: "最多看三手，小心它边守边攻。",
  极难: "最多看八手，留心后面会消失的棋。",
};

function tip(position: State, replaying: boolean, lastRemoval: number | null) {
  const { result, turn, queues, rules, lastMove } = position;
  const cap = limitOf(rules);
  const at = (cell: number) => coord(cell, rules.boardSize);
  if (replaying) {
    if (lastMove === null) return "这是开局。拖动进度条，或按右箭头看下一手。";
    if (lastRemoval !== null) return `先落在 ${at(lastMove)}，再移除 ${at(lastRemoval)} 的棋。`;
    return `这一手落在 ${at(lastMove)}，没有棋子消失。`;
  }
  if (result)
    return result.kind === "win"
      ? `${stoneName(result.winner)}连成了 ${rules.winLength} 子。点「回放」看看这盘棋。`
      : reasons[result.reason] + "。";
  if (cap === null) return "这一局棋子不会消失，双方轮流在空位落子。";
  if (queues[turn].length === cap)
    return `${stoneName(turn)}落子后，${at(queues[turn][0])} 的棋就会消失。`;
  if (cap * 2 > rules.boardSize ** 2) return "棋盘先下满，棋子不会消失。";
  return `下第 ${cap + 1} 枚时，自己的第 1 枚会消失。`;
}

export function MatchPanel({
  position,
  settings,
  replaying,
  thinking,
  ranked,
  hint,
  resigned,
  lastRemoval,
  toggleAge,
  highlight,
}: Props) {
  const { rules, turn, ply, result, queues } = position;
  const { mode, human, age } = settings;
  const cap = limitOf(rules);
  const shortLimit = rules.matchPlyLimit !== null && String(rules.matchPlyLimit).length <= 4;
  const active = !resigned && !replaying && !result && queues[turn].length === cap;
  const notice = resigned
    ? "这局已经结束，认输记负。"
    : (hint?.message ??
      (hint && !ply ? introductions[settings.difficulty] : tip(position, replaying, lastRemoval)));
  const player = result?.kind === "win" ? result.winner : turn;
  const title = resigned
    ? "已认输"
    : result
      ? result.kind === "win"
        ? `${stoneName(player)}获胜`
        : "和棋"
      : thinking
        ? "电脑思考中…"
        : `轮到${stoneName(turn)}`;
  const who = (p: Player) =>
    mode === "人机" ? (p === human ? "你" : "电脑") : p === "X" ? "先手" : "后手";

  return (
    <section className="match-panel panel" aria-label="当前对局">
      <div className="turn" aria-live="polite" aria-atomic="true">
        <div className="turn-line">
          {result?.kind === "draw" ? <Icon name="board" size={32} /> : <Stone player={player} />}
          <h2>{title}</h2>
          {replaying ? (
            <span className="identity">回放中</span>
          ) : (
            !resigned &&
            !result &&
            !thinking &&
            mode === "人机" && (
              <span className="identity">
                {ranked ? `排位 · ${settings.difficulty}` : who(turn)}
              </span>
            )
          )}
          <span className="move-count">
            {resigned
              ? `共 ${ply} 手`
              : shortLimit
                ? `${ply} / ${rules.matchPlyLimit} 手`
                : ply === 0
                  ? replaying
                    ? "开局"
                    : thinking
                      ? "黑棋先手"
                      : "点空位开局"
                  : `第 ${ply} 手`}
          </span>
        </div>
        <RulesSummary rules={rules} compact={shortLimit} />
      </div>
      <div className="life">
        <div className="section-heading">
          <h2>
            <Icon name={cap ? "hourglass" : "board"} />
            {cap ? "棋子寿命" : "双方棋子"}
          </h2>
          {cap && (
            <label className="switch">
              显示编号
              <input type="checkbox" checked={age} onChange={toggleAge} />
              <span aria-hidden="true" />
            </label>
          )}
        </div>
        <div className="queues">
          {(["X", "O"] as const).map((p) => {
            const q = queues[p],
              full = cap === q.length && !result && !resigned;
            return (
              <div className="queue-row" key={p} aria-label={`${stoneName(p)}落子顺序`}>
                <span className="player">
                  <Stone player={p} />
                  {stoneName(p)}
                  <span>{who(p)}</span>
                </span>
                {cap && (
                  <div className="queue-stones" onPointerLeave={() => highlight(null)}>
                    {Array.from({ length: Math.max(q.length, Math.min(cap, 7)) }, (_, i) => {
                      const cell = q[i],
                        cracked = full && i === 0;
                      if (cell === undefined)
                        return <span key={`empty${i}`} className="queue-slot" aria-hidden="true" />;
                      const label = `${stoneName(p)}第 ${i + 1} 枚，${coord(cell, rules.boardSize)}${cracked ? "，下次落子后消失" : ""}`;
                      return (
                        <span
                          key={cell}
                          role="img"
                          title={label}
                          aria-label={label}
                          className={`queue-item${cracked ? " next-out" : ""}`}
                          onPointerEnter={() => highlight(cell)}
                          onPointerLeave={() => highlight(null)}
                        >
                          <Stone player={p} cracked={cracked} number={age ? i + 1 : undefined} />
                        </span>
                      );
                    })}
                  </div>
                )}
                <span className="total">
                  {q.length}
                  {cap ? (
                    <>
                      <span> / </span>
                      {cap}
                    </>
                  ) : (
                    " 枚"
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <div className={`expiry-notice${active && !hint?.message ? " active" : ""}`}>
        <Icon
          name={active && !hint?.message ? "hourglass" : replaying ? "replay" : "bulb"}
          size={18}
        />
        <span role="status">{notice}</span>
        {hint && (
          <button className="link-button practice-hint" onClick={hint.click}>
            {hint.label}
          </button>
        )}
      </div>
    </section>
  );
}
