import { useEffect, useState } from "react";
import { applyMove, DEFAULT_RULES, replay, type Player } from "../core";
import {
  puzzles,
  playPuzzle,
  suggestPuzzleMove,
  puzzleGoal,
  type Puzzle,
  type PuzzleTurn,
} from "../puzzles";
import { Board, type Burst } from "./Board";
import { Dialog } from "./Dialogs";
import { Icon, Stone } from "./shared";
import type { Progress } from "./challengeProgress";

interface Props {
  puzzle: Puzzle;
  progress: Progress;
  choose: (id: string) => void;
  tap?: (player: Player) => void;
  paused: boolean;
  home: () => void;
}

export function Challenge({ puzzle, progress, choose, tap, paused, home }: Props) {
  const index = puzzles.indexOf(puzzle);
  const [played, setPlayed] = useState<number[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [hint, setHint] = useState(0);
  const [selecting, setSelecting] = useState(false);
  const [burst, setBurst] = useState<Burst | null>(null);
  const [turn, setTurn] = useState<PuzzleTurn | null>(null);
  const state = replay(DEFAULT_RULES, [...puzzle.moves, ...played]).at(-1)!;
  const pending = turn?.reply != null;
  const won = !pending && turn?.status === "success";
  const lost = !pending && turn?.status === "failure";
  const playing = !pending && !won && !lost;
  const suggestion = playing && hint === 2 ? suggestPuzzleMove(puzzle, played) : null;
  const remaining = Math.ceil((puzzle.maxPly - played.length) / 2);
  const unplayed = puzzles.find((p) => p !== puzzle && !progress.solved.includes(p.id));
  const next = puzzles[index + 1] ?? unplayed;
  const all = progress.solved.length === puzzles.length;

  function retry() {
    setAttempt((n) => n + 1);
    setHint(0);
    setPlayed([]);
    setTurn(null);
    setBurst(null);
  }
  function place(move: number) {
    const { event } = applyMove(state, move);
    setBurst(
      event.removed === null ? null : { cell: event.removed, player: state.turn, id: state.ply },
    );
    tap?.(state.turn);
    setPlayed([...played, move]);
  }
  function finish(result: PuzzleTurn) {
    setTurn({ ...result, reply: null });
    if (result.status === "success") progress.record(next?.id ?? puzzle.id, puzzle.id);
  }
  function play(move: number) {
    if (!playing) return;
    const result = playPuzzle(puzzle, played, move, attempt);
    place(move);
    setHint(0);
    if (result.reply !== null) setTurn(result);
    else finish(result);
  }

  useEffect(() => {
    if (turn?.reply == null || selecting || paused) return;
    const reply = turn.reply;
    const timer = window.setTimeout(() => {
      place(reply);
      finish(turn);
    }, 520);
    return () => window.clearTimeout(timer);
  }, [turn, selecting, paused, tap]);
  useEffect(() => {
    if (!burst) return;
    const timer = window.setTimeout(() => setBurst(null), 390);
    return () => window.clearTimeout(timer);
  }, [burst]);

  return (
    <>
      <div className="layout challenge">
        <Board
          position={state}
          playable={playing && !selecting && !paused}
          play={play}
          ended={lost || won}
          age
          burst={burst}
          highlight={suggestion}
        />
        <aside className="challenge-panel" aria-label="残局挑战">
          <div className="problem">
            <div className="section-heading">
              <span>
                第 {index + 1} 关 · {puzzle.level}
              </span>
              <button className="link-button" onClick={() => setSelecting(true)}>
                <Icon name="board" size={17} />
                选关
              </button>
            </div>
            <h2>{puzzle.title}</h2>
            <p>
              <Stone player="X" />
              你执黑棋，{puzzleGoal(puzzle).replace("黑棋", "")}
            </p>
          </div>
          <div className="thinking-room" role="status" aria-live="polite">
            <h3 className={lost ? "missed" : ""}>
              {pending
                ? "白棋在想下一步…"
                : won
                  ? all
                    ? "十二关全部解开了"
                    : "过关了"
                  : lost
                    ? "再想一步"
                    : played.length
                      ? "还可以下 " + remaining + " 步"
                      : "轮到你了"}
            </h3>
            {!pending && (
              <p>
                {won
                  ? puzzle.explanation
                  : hint > 0
                    ? played.length
                      ? turn?.message
                      : puzzle.hint
                    : (turn?.message ??
                      (state.queues.X.length === 6
                        ? "看一看带裂纹的棋子。各方再落一枚，自己的 1 号棋就会消失。"
                        : "点空位落子。数字越小，棋子下得越早。"))}
              </p>
            )}
            {suggestion !== null && (
              <p className="suggestion">
                试试第 {Math.floor(suggestion / state.rules.boardSize) + 1} 行第{" "}
                {(suggestion % state.rules.boardSize) + 1} 列，棋盘上已标出位置。
              </p>
            )}
          </div>
          <div className="challenge-buttons">
            <button onClick={retry}>
              <Icon name="reset" size={17} />
              {lost ? "再试一次" : "重来"}
            </button>
            {won ? (
              <button className="primary" onClick={() => (next ? choose(next.id) : home())}>
                {next ? (index === puzzles.length - 1 ? "继续闯关" : "下一关") : "返回首页"}
              </button>
            ) : lost ? (
              <button
                className="primary"
                onClick={() => {
                  retry();
                  setHint(1);
                }}
              >
                带提示重试
              </button>
            ) : (
              <button
                disabled={pending}
                onClick={() => setHint(hint === 2 ? 0 : played.length ? 2 : hint + 1)}
              >
                <Icon name="bulb" size={17} />
                {hint === 2 ? "收起提示" : hint === 1 || played.length ? "标出落点" : "看提示"}
              </button>
            )}
          </div>
          <div className="chapter-progress">
            <p>
              残局挑战{" "}
              <span>
                已过 {progress.solved.length} / {puzzles.length} 关
              </span>
            </p>
            <div aria-hidden="true">
              {puzzles.map((p) => (
                <i
                  key={p.id}
                  className={
                    progress.solved.includes(p.id) ? "passed" : p === puzzle ? "present" : ""
                  }
                />
              ))}
            </div>
          </div>
        </aside>
      </div>
      <footer>
        <p className="save-state" role="status">
          <Icon name="saved" size={15} />
          {progress.saved
            ? "通关进度保存在此浏览器，不占排位次数"
            : "无法保存进度，关闭页面后会丢失"}
        </p>
      </footer>
      {selecting && (
        <Dialog title="残局选关" close={() => setSelecting(false)} variant="puzzle-picker">
          {(["入门", "进阶", "高手"] as const).map((level) => (
            <section key={level}>
              <h3>{level}</h3>
              <div>
                {puzzles.map(
                  (p, i) =>
                    p.level === level && (
                      <button
                        key={p.id}
                        aria-current={p === puzzle ? "step" : undefined}
                        onClick={() => {
                          setSelecting(false);
                          if (p !== puzzle) choose(p.id);
                        }}
                      >
                        <small>{String(i + 1).padStart(2, "0")}</small>
                        {p.title}
                        {progress.solved.includes(p.id) && (
                          <>
                            <span className="sr-only">已过关</span>
                            <Icon name="saved" size={16} />
                          </>
                        )}
                      </button>
                    ),
                )}
              </div>
            </section>
          ))}
        </Dialog>
      )}
    </>
  );
}
