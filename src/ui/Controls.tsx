import type { Player, Rules } from "../core";
import { DIFFICULTIES } from "../ai";
import type { Settings } from "../storage";
import { Icon, limitOf, modes, sameRules } from "./shared";

interface Props {
  rules: Rules;
  settings: Settings;
  selectMode: (rules: Rules) => void;
  changeOpponent: (mode: Settings["mode"]) => void;
  changeSide: (human: Player) => void;
  changeDifficulty: (difficulty: string) => void;
  custom: () => void;
}

export function Controls({
  rules,
  settings,
  selectMode,
  changeOpponent,
  changeSide,
  changeDifficulty,
  custom,
}: Props) {
  const selected = modes.find((m) => sameRules(m.rules, rules));
  const { mode, human, difficulty } = settings;
  return (
    <div className="settings">
      <div className="section-heading">
        <h2>
          <Icon name="tune" />
          对局设置
        </h2>
        <button className="link-button" onClick={custom}>
          {selected ? "自定义规则" : "修改自定义规则"}
          <Icon name="chevron" size={15} />
        </button>
      </div>
      <nav className="modes" aria-label="选择玩法">
        {modes.map((m) => (
          <button
            key={m.name}
            aria-pressed={m === selected}
            onClick={() => {
              if (m !== selected) selectMode(m.rules);
            }}
          >
            <strong>{m.name}</strong>
            <small>
              连 {m.rules.winLength} 子 · 留 {limitOf(m.rules)} 枚
            </small>
          </button>
        ))}
      </nav>
      <div className={`opponent ${mode === "同机双人" ? "local" : ""}`}>
        <label>
          对战方式
          <span className="select">
            <select
              value={mode}
              onChange={(e) => changeOpponent(e.target.value as Settings["mode"])}
            >
              <option value="人机">人机对战</option>
              <option>同机双人</option>
            </select>
            <Icon name="down" size={15} />
          </span>
        </label>
        {mode === "人机" ? (
          <>
            <label>
              玩家执子
              <span className="select">
                <select value={human} onChange={(e) => changeSide(e.target.value as Player)}>
                  <option value="X">黑棋先手</option>
                  <option value="O">白棋后手</option>
                </select>
                <Icon name="down" size={15} />
              </span>
            </label>
            <label>
              电脑难度
              <span className="select">
                <select value={difficulty} onChange={(e) => changeDifficulty(e.target.value)}>
                  {Object.keys(DIFFICULTIES).map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
                <Icon name="down" size={15} />
              </span>
            </label>
          </>
        ) : (
          <p>
            两个人共用这个棋盘。
            <br />
            黑棋先下，白棋后下。
          </p>
        )}
      </div>
    </div>
  );
}

interface ActionProps {
  cursor: number | null;
  total: number;
  canUndo: boolean;
  undo: () => void;
  restart: () => void;
  examples?: () => void;
  ranked?: () => void;
  resume?: boolean;
  seek: (step: number | null) => void;
}
export function ReplayActions({
  cursor,
  total,
  seek,
}: {
  cursor: number;
  total: number;
  seek: ActionProps["seek"];
}) {
  return (
    <div className="replay actions">
      <button aria-label="上一手" disabled={cursor === 0} onClick={() => seek(cursor - 1)}>
        <Icon name="prev" />
      </button>
      <label>
        <span>
          {cursor} / {total} 手
        </span>
        <input
          type="range"
          aria-label="回放手数"
          min="0"
          max={total}
          value={cursor}
          onChange={(e) => seek(+e.target.value)}
        />
      </label>
      <button aria-label="下一手" disabled={cursor === total} onClick={() => seek(cursor + 1)}>
        <Icon name="chevron" />
      </button>
      <button className="primary" onClick={() => seek(null)}>
        返回对局
      </button>
    </div>
  );
}

export function Actions({
  cursor,
  total,
  canUndo,
  undo,
  restart,
  seek,
  examples,
  ranked,
  resume,
}: ActionProps) {
  if (cursor !== null) return <ReplayActions cursor={cursor} total={total} seek={seek} />;
  return (
    <div className="actions">
      <button disabled={!canUndo} onClick={undo}>
        <Icon name="undo" />
        悔棋
      </button>
      <button disabled={!total} onClick={() => seek(0)}>
        <Icon name="replay" />
        回放
      </button>
      {examples ? (
        <button className="primary" onClick={examples}>
          <Icon name="bulb" />
          试走例局
        </button>
      ) : ranked ? (
        <button className="primary" onClick={ranked}>
          <Icon name="trophy" />
          {resume ? "继续排位" : "参加排位"}
        </button>
      ) : (
        <button className="primary" onClick={restart}>
          <Icon name="reset" />
          {total ? "重新开局" : "新游戏"}
        </button>
      )}
    </div>
  );
}
