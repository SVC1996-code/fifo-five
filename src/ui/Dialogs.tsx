import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  importRecord,
  MAX_RECORD_BYTES,
  PRESETS,
  validateRules,
  type RecordFile,
  type Rules,
  type State,
} from "../core";
import { DAILY_SIDES, WIN_POINTS, DRAW_POINTS } from "../league";
import type { Settings } from "../storage";
import { Icon, limitOf, modes, reasons, RulesSummary, sameRules, Stone, stoneName } from "./shared";

export function Dialog({
  title,
  children,
  close,
  variant = "",
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  variant?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      aria-modal="true"
      className={variant}
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="sheet">
        <div className="dialog-title">
          <h2>{title}</h2>
          <button className="icon-button" aria-label="关闭" onClick={close}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function PracticeInfo() {
  return (
    <div className="practice-info">
      <p>
        这里是练习棋盘，想下多少盘都行。要比成绩，下载完整版，和朋友在同一台电脑上轮流登录，各自挑战电脑。
      </p>
      <h3>每天 {DAILY_SIDES.length} 局，输了不扣分</h3>
      <p>
        赢正常难度得 {WIN_POINTS.正常} 分，赢困难得 {WIN_POINTS.困难} 分，和棋得 {DRAW_POINTS}{" "}
        分。两档共用次数，简单难度留给热身。
      </p>
      <p>解压后双击「启动游戏」，在棋盘右上角注册棋名，再点「排行榜」就能开局。</p>
      <a
        className="download-game"
        href="https://github.com/SVC1996-code/fifo-five/releases/latest/download/fifo-five-windows-x64.zip"
      >
        <Icon name="save" size={17} />
        下载 Windows 64 位完整版
      </a>
      <a
        className="more-info"
        href="https://github.com/SVC1996-code/fifo-five/blob/main/docs/RUNNING.md"
        target="_blank"
        rel="noopener noreferrer"
      >
        其他电脑怎么玩？
      </a>
    </div>
  );
}

export function Guide({ rules, ranked }: { rules: Rules; ranked: boolean }) {
  const [after, setAfter] = useState(false);
  const cap = limitOf(rules);
  return (
    <div className="guide">
      <h3>怎么赢？</h3>
      <p>
        黑棋先下，白棋接着下。点空的交叉点落子，横着、竖着、斜着都算。谁先连成 {rules.winLength}{" "}
        枚或更多同色棋子，谁就赢。
      </p>
      {cap && cap * 2 > rules.boardSize ** 2 ? (
        <p>这盘棋还没轮到旧棋消失，棋盘就会下满。红点标出刚下的棋。</p>
      ) : cap ? (
        <>
          <h3>哪一枚会消失？</h3>
          <p>
            你可以慢慢想，棋子不会因为等得久就消失。每人最多留 {cap} 枚。下第 {cap + 1}{" "}
            枚时，自己最早下的那枚会消失。
          </p>
          <p>
            编号越小，下得越早。红点是刚下的棋，裂纹提醒你哪一枚快要消失了。它还在的时候，不能直接下回它占着的位置。
          </p>
        </>
      ) : (
        <p>这一局用的是永久棋，落下的棋会一直留在原位。红点标出刚下的棋。</p>
      )}
      <div className="example">
        <h3>标准局里，补上第五枚就赢了吗？</h3>
        <p>黑棋已经下满 6 枚，其中 4 枚排在这一行。</p>
        <div className="demo-row" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className={i === 4 && !after ? "demo-target" : ""}>
              {i === 4 && !after ? (
                "+"
              ) : i === 0 && after ? null : (
                <Stone player="X" cracked={i === 0} />
              )}
            </span>
          ))}
        </div>
        <p aria-live="polite">
          {after
            ? "最左边那枚消失了，只剩四连。等旧棋离开后，再数连成了几枚。"
            : "看好最左边那枚带裂纹的棋。现在往右边补一枚。"}
        </p>
        <button onClick={() => setAfter(!after)}>
          <Icon name={after ? "undo" : "replay"} size={17} />
          {after ? "再看一次" : "试下这一手"}
        </button>
      </div>
      <h3>什么时候和棋？</h3>
      <p>
        棋盘下满，或同一局面第三次出现，就算和棋。除了棋子的位置，轮到谁、双方棋子从早到晚的顺序也都要相同。
      </p>
      <p>如果约好了总手数，到最后一手还没人赢，也算和棋。每落一枚算一手。</p>
      <h3>怎么操作？</h3>
      <p>
        点空位就能下。用鼠标指向空位可以预览，也可以按制表键选中棋盘，再用方向键移动，按回车或空格键落子。
      </p>
      {ranked ? (
        <p>排位局不能悔棋。想休息时可以点「暂回练习」，今天内再从排行榜继续。</p>
      ) : (
        <p>和电脑下时，悔棋会退回到你上次落子前。两个人下时，一次只退一手。</p>
      )}
    </div>
  );
}

const presets = [...PRESETS.map((p) => p.rules), modes[0].rules];
function presetName(r: Rules) {
  const cap = limitOf(r);
  return `${r.boardSize}×${r.boardSize} · 连 ${r.winLength} 子 · ${cap ? `每人留 ${cap} 枚` : "棋子不消失"}`;
}

export function RuleForm({
  rules,
  apply,
  close,
}: {
  rules: Rules;
  apply: (r: Rules) => void;
  close: () => void;
}) {
  const [draft, setDraft] = useState(rules);
  const [error, setError] = useState("");
  function edit(changes: Partial<Rules>) {
    setError("");
    setDraft({ ...draft, ...changes });
  }
  function confirm() {
    const { boardSize: n, winLength: w, matchPlyLimit: max } = draft,
      cap = limitOf(draft);
    if (!Number.isInteger(n) || n < 3 || n > 9)
      return setError("棋盘边长必须是 3 到 9 之间的整数。");
    if (!Number.isInteger(w) || w < 3 || w > n)
      return setError(`连成几子才能赢？请填 3 到 ${n} 之间的整数。`);
    if (cap !== null && (!Number.isInteger(cap) || cap < w || cap > n * n))
      return setError(`每人至少要能留 ${w} 枚才能连成一线，最多能留 ${n * n} 枚。请填整数。`);
    if (max !== null && (!Number.isSafeInteger(max) || max < 1))
      return setError("总手数请填正整数，不想限制就留空。");
    apply(validateRules(draft));
  }
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        confirm();
      }}
    >
      <label>
        常用规则
        <span className="select">
          <select
            aria-label="规则预设"
            value={presets.findIndex((r) => sameRules(r, draft))}
            onChange={(e) => {
              if (+e.target.value >= 0) edit(presets[+e.target.value]);
            }}
          >
            <option value="-1" disabled>
              自己搭配
            </option>
            {presets.map((r, i) => (
              <option key={i} value={i}>
                {presetName(r)}
              </option>
            ))}
          </select>
          <Icon name="down" size={16} />
        </span>
      </label>
      <div className="fields">
        <label>
          棋盘边长
          <input
            type="number"
            inputMode="numeric"
            min="3"
            max="9"
            value={draft.boardSize || ""}
            onChange={(e) => edit({ boardSize: +e.target.value })}
          />
        </label>
        <label>
          连几子获胜
          <input
            type="number"
            inputMode="numeric"
            min="3"
            max={draft.boardSize}
            value={draft.winLength || ""}
            onChange={(e) => edit({ winLength: +e.target.value })}
          />
        </label>
      </div>
      <label>
        棋子寿命
        <span className="select">
          <select
            value={draft.retention.kind}
            onChange={(e) =>
              edit({
                retention:
                  e.target.value === "fifo"
                    ? { kind: "fifo", maxStones: Math.max(draft.winLength, limitOf(rules) ?? 0) }
                    : { kind: "permanent" },
              })
            }
          >
            <option value="fifo">下满后，最早的棋子会消失</option>
            <option value="permanent">永久棋，棋子不会消失</option>
          </select>
          <Icon name="down" size={16} />
        </span>
      </label>
      <div className="fields">
        {draft.retention.kind === "fifo" && (
          <label>
            每人最多留几枚
            <input
              type="number"
              inputMode="numeric"
              min={draft.winLength}
              max={draft.boardSize ** 2}
              value={draft.retention.maxStones || ""}
              onChange={(e) => edit({ retention: { kind: "fifo", maxStones: +e.target.value } })}
            />
          </label>
        )}
        <label>
          双方总手数上限
          <input
            type="number"
            inputMode="numeric"
            placeholder="留空就不限"
            min="1"
            value={draft.matchPlyLimit ?? ""}
            onChange={(e) =>
              edit({ matchPlyLimit: e.target.value === "" ? null : +e.target.value })
            }
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button type="button" onClick={close}>
          取消
        </button>
        <button type="submit" className="primary">
          按新规则开局
        </button>
      </div>
    </form>
  );
}

export function Records({
  download,
  load,
  total,
  examples,
}: {
  examples: () => void;
  download: () => void;
  load: (file: RecordFile) => void;
  total: number;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function read(file?: File) {
    if (!file) return;
    if (file.size > MAX_RECORD_BYTES) return setError("棋谱太大了，请选择不超过 1 兆字节的文件。");
    setBusy(true);
    setError("");
    try {
      const record = importRecord(await file.text());
      if (mounted.current) load(record);
    } catch {
      if (mounted.current) {
        setError("读不懂这份棋谱。请选择从本游戏导出的完整棋谱文件。");
        setBusy(false);
      }
    }
  }
  return (
    <div className="records">
      <p>当前对局共 {total} 手。导出会保存整盘棋和规则，换一台设备也能接着下。</p>
      <button className="primary" onClick={download}>
        <Icon name="save" />
        导出棋谱
      </button>
      <hr />
      <p>想打开之前的棋局？选择保存过的棋谱。导入后沿用现在的对战方式和执子颜色。</p>
      <input
        type="file"
        hidden
        ref={picker}
        aria-label="选择棋谱文件"
        accept=".json,application/json"
        onChange={(e) => {
          void read(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <button disabled={busy} onClick={() => picker.current?.click()}>
        <Icon name="load" />
        {busy ? "正在读取…" : "导入棋谱"}
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button disabled={busy} className="link-button" onClick={examples}>
        <Icon name="bulb" size={17} />
        试走例局
        <Icon name="chevron" size={15} />
      </button>
    </div>
  );
}

export function ResultDialog({
  state,
  settings,
  again,
  close,
}: {
  state: State;
  settings: Settings;
  again: () => void;
  close: () => void;
}) {
  const { result, ply } = state;
  if (!result) return null;
  const draw = result.kind === "draw";
  const defeat = !draw && settings.mode === "人机" && result.winner !== settings.human;
  const message = draw
    ? "握手言和"
    : defeat
      ? "这次惜败"
      : settings.mode === "人机"
        ? "漂亮，你赢了！"
        : `${stoneName(result.winner)}赢了！`;
  return (
    <Dialog
      title="对局结束"
      close={close}
      variant={`result-card ${draw ? "draw" : defeat ? "defeat" : "victory"}`}
    >
      {!draw && !defeat && (
        <div className="fireworks" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span className={`firework firework-${i}`} key={i}>
              {Array.from({ length: 12 }, (_, j) => (
                <i key={j} style={{ transform: `rotate(${j * 30}deg)` }}>
                  <b />
                </i>
              ))}
            </span>
          ))}
        </div>
      )}
      <div className="emblem">
        <Icon name={draw ? "board" : defeat ? "hourglass" : "trophy"} size={36} />
      </div>
      <h3>{message}</h3>
      <p>
        {draw
          ? reasons[result.reason]
          : `${stoneName(result.winner)}连成了 ${state.rules.winLength} 子`}
      </p>
      <p className="result-steps">
        共走了 <strong>{ply}</strong> 步
      </p>
      <div className="dialog-actions">
        <button onClick={close}>查看棋盘</button>
        <button className="primary" onClick={again}>
          再来一局
        </button>
      </div>
    </Dialog>
  );
}

export function ConfirmChange({
  rules,
  importing,
  exampleName,
  total,
  download,
  apply,
  close,
}: {
  rules: Rules;
  importing: boolean;
  exampleName?: string;
  total: number;
  download: () => void;
  apply: () => void;
  close: () => void;
}) {
  return (
    <Dialog
      title={exampleName ? `试走「${exampleName}」？` : importing ? "换成这份棋谱？" : "重新开局？"}
      close={close}
    >
      <p>
        这盘棋已经下了 {total} 手。{exampleName ? "试走例局" : importing ? "导入棋谱" : "开始新局"}
        会替换现在的存档。
      </p>
      <RulesSummary rules={rules} />
      <button className="link-button" onClick={download}>
        <Icon name="save" size={17} />
        先导出当前棋谱
      </button>
      <div className="dialog-actions">
        <button onClick={close}>保留当前对局</button>
        <button className="primary" onClick={apply}>
          {exampleName ? "试走例局" : importing ? "确认导入" : "确认开局"}
        </button>
      </div>
    </Dialog>
  );
}
