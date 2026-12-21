import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_RULES,
  applyMove,
  exportRecord,
  replay,
  undoTarget,
  type Player,
  type Rules,
} from "./core";
import { DEFAULT_DIFFICULTY, DIFFICULTIES } from "./ai";
import type { SearchRequest, SearchResponse } from "./workers/search";
import { readSave, writeSave, type Settings } from "./storage";
import { Board, type Burst } from "./ui/Board";
import { Examples, linkedExample } from "./ui/Examples";
import { MatchPanel } from "./ui/MatchPanel";
import { Controls, Actions } from "./ui/Controls";
import { ConfirmChange, Dialog, Guide, Records, ResultDialog, RuleForm } from "./ui/Dialogs";
import { Icon } from "./ui/shared";
import { useStoneSound } from "./ui/sound";
import { useLeague } from "./ui/useLeague";
import { usePracticeHint } from "./ui/usePracticeHint";
import { LeagueDialogs } from "./ui/LeagueDialogs";
import { Ranked } from "./ui/Ranked";
import { RANK_RULES } from "./league";

import { Home, GameTitle } from "./ui/Home";
import { Challenge } from "./ui/Challenge";
import { useProgress } from "./ui/challengeProgress";
import { puzzles } from "./puzzles";

interface Change {
  rules: Rules;
  moves: number[];
  settings?: Partial<Settings>;
  importing?: boolean;
  exampleName?: string;
}
type Modal = "guide" | "examples" | "records" | "rules" | "result" | Change | null;

export function App() {
  const league = useLeague();
  const ranked = league.game;
  const [startup] = useState(() => readSave(() => window.localStorage));
  const [example] = useState(() =>
    league.restoring ? null : linkedExample(window.location.search),
  );
  const progress = useProgress();
  const [route, setRoute] = useState(() =>
    new URLSearchParams(location.search).has("example") ? "#practice" : window.location.hash,
  );
  const puzzle = puzzles.find((p) => route === "#puzzle/" + p.id);
  const practice = route === "#practice";
  const home = !ranked && !practice && !puzzle;
  // 已有棋谱时只提示，不替用户覆盖。第一次打开例局则直接把棋摆好。
  const initialExample = !startup.saved?.record.moves.length && !startup.error ? example : null;
  const initial = initialExample?.record ?? startup.saved?.record;
  const [pendingRestore, setPendingRestore] = useState(!!startup.error);
  const [saveError, setSaveError] = useState(false);
  const [rules, setRules] = useState(initial?.rules ?? DEFAULT_RULES);
  const [moves, setMoves] = useState<number[]>(initial?.moves ?? []);
  const [settings, setSettings] = useState<Settings>(() => ({
    human: "X",
    difficulty: DEFAULT_DIFFICULTY,
    age: true,
    ...startup.saved?.settings,
    mode: initialExample ? "同机双人" : (startup.saved?.settings.mode ?? "人机"),
  }));
  const { mode, human, difficulty, age } = settings;
  const [cursor, setCursor] = useState<number | null>(null);
  const [modal, setModal] = useState<Modal>(() =>
    example && !initialExample
      ? {
          ...example.record,
          settings: { mode: "同机双人" },
          importing: true,
          exampleName: example.name,
        }
      : null,
  );

  useEffect(() => {
    if (!example) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("example");
    url.hash = "practice";
    window.history.replaceState(window.history.state, "", url);
  }, [example]);
  const [computerError, setComputerError] = useState(false);
  const [highlight, setHighlight] = useState<number | null>(null);
  const [burst, setBurst] = useState<Burst | null>(null);
  const burstId = useRef(0);
  const gameId = useRef(0),
    requestId = useRef(0);
  const { tap, enabled, supported, toggle } = useStoneSound();
  const states = useMemo(() => replay(rules, moves), [rules, moves]);
  const state = states[states.length - 1];
  const visible = cursor === null ? state : states[cursor];
  const target = undoTarget(states, mode === "人机" ? human : null);
  const computerTurn = mode === "人机" && state.turn !== human;
  const ongoing = !state.result && cursor === null;
  const thinking =
    practice &&
    !ranked &&
    !league.restoring &&
    !league.sheet &&
    ongoing &&
    computerTurn &&
    !pendingRestore &&
    !computerError &&
    !modal;
  const practiceHint = usePracticeHint(
    practice &&
      !ranked &&
      !league.restoring &&
      !league.sheet &&
      !modal &&
      ongoing &&
      mode === "人机" &&
      !computerTurn
      ? state
      : null,
  );
  const lastRemoval = cursor
    ? applyMove(states[cursor - 1], moves[cursor - 1]).event.removed
    : null;

  useEffect(() => {
    if (!burst) return;
    const timer = window.setTimeout(() => setBurst(null), 400);
    return () => window.clearTimeout(timer);
  }, [burst]);

  function navigate(hash: string, replace = false) {
    if (ranked && league.busy) return;
    gameId.current++;
    league.select(null);
    setModal(null);
    setRoute(hash);
    const url = new URL(window.location.href);
    url.hash = hash;
    if (replace) window.history.replaceState(null, "", url);
    else if (url.href !== location.href) window.history.pushState(null, "", url);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    function sync() {
      navigate(window.location.hash, true);
    }
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  });
  function selectPuzzle(id: string) {
    progress.record(id);
    navigate("#puzzle/" + id, !!puzzle);
  }
  function replace(change: Change) {
    practiceHint.reset();
    gameId.current++;
    setPendingRestore(false);
    setComputerError(false);
    setHighlight(null);
    setModal(null);
    setCursor(null);
    setBurst(null);
    setRules(change.rules);
    setMoves(change.moves);
    if (change.settings) setSettings((prev) => ({ ...prev, ...change.settings }));
  }
  function requestChange(change: Change) {
    if (moves.length && !state.result) setModal(change);
    else replace(change);
  }
  function closeModal() {
    setModal(null);
  }
  function seek(step: number | null) {
    setCursor(step);
    setHighlight(null);
    if (step) {
      const before = states[step - 1];
      const removed = applyMove(before, moves[step - 1]).event.removed;
      showRemoval(removed, before.turn);
    } else setBurst(null);
  }
  function showRemoval(cell: number | null, player: Player) {
    setBurst(cell === null ? null : { cell, player, id: ++burstId.current });
  }
  const play = useCallback(
    (cell: number) => {
      const next = applyMove(state, cell);
      setPendingRestore(false);
      setHighlight(null);
      showRemoval(next.event.removed, state.turn);
      tap?.(state.turn);
      setMoves((previous) => [...previous, cell]);
      if (next.state.result) setModal("result");
    },
    [state, tap],
  );

  useEffect(() => {
    if (!practice || ranked || pendingRestore || cursor !== null) return;
    setSaveError(
      !!writeSave(() => window.localStorage, {
        saveVersion: 1,
        record: { schemaVersion: 1, rules, moves },
        settings,
      }),
    );
  }, [rules, moves, settings, pendingRestore, cursor, practice, ranked]);

  useEffect(() => {
    if (!thinking) return;
    const g = gameId.current,
      id = ++requestId.current;
    const active = () => gameId.current === g && requestId.current === id;
    let worker: Worker;
    try {
      worker = new Worker(new URL("./workers/search.ts", import.meta.url), { type: "module" });
      worker.onmessage = (event: MessageEvent<SearchResponse>) => {
        const data = event.data;
        if (!active() || data.gameId !== g || data.requestId !== id) return;
        if (data.error || data.result?.move == null) setComputerError(true);
        else play(data.result.move);
      };
      worker.onerror = () => {
        if (active()) setComputerError(true);
      };
      const level = DIFFICULTIES[difficulty];
      worker.postMessage({
        gameId: g,
        requestId: id,
        state,
        budget:
          level.algorithm === "beginner" || level.algorithm === "easy"
            ? { ...level, seed: Math.floor(Math.random() * 2 ** 32) }
            : level,
        algorithm: level.algorithm ?? "search",
      } satisfies SearchRequest);
    } catch {
      setComputerError(true);
    }
    return () => {
      requestId.current++;
      worker?.terminate();
    };
  }, [state, thinking, difficulty, play]);

  function download() {
    const url = URL.createObjectURL(
      new Blob([ranked ? exportRecord(RANK_RULES, ranked.moves) : exportRecord(rules, moves)], {
        type: "application/json",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "寿命五子棋-棋谱.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <main className={home ? "home" : undefined}>
      <header className="masthead">
        {!home && (
          <h1>
            <button
              className="back-home"
              aria-label="返回首页"
              title="返回首页"
              disabled={!!ranked && league.busy}
              onClick={() => navigate("")}
            >
              <GameTitle />
            </button>
          </h1>
        )}
        <nav aria-label="游戏工具">
          <div className="tools">
            {supported && (
              <button
                className="sound icon-button"
                aria-label="落子音效"
                aria-pressed={enabled}
                title={enabled ? "关闭落子音效" : "开启落子音效"}
                onClick={() => void toggle()}
              >
                <Icon name={enabled ? "volume" : "muted"} />
              </button>
            )}
            {(ranked || practice) && (
              <button
                disabled={!!ranked && league.busy}
                onClick={() => (ranked ? download() : setModal("records"))}
              >
                <Icon name="record" />
                {ranked ? "导出棋谱" : "棋谱"}
              </button>
            )}
            {!home && (
              <button disabled={!!ranked && league.busy} onClick={() => navigate("")}>
                <Icon name="home" />
                首页
              </button>
            )}
            <button disabled={!!ranked && league.busy} onClick={() => setModal("guide")}>
              <Icon name="help" />
              玩法说明
            </button>
            <button disabled={!!ranked && league.busy} onClick={() => league.open("ranks")}>
              <Icon name="trophy" />
              排行榜
            </button>
          </div>
          <button
            className="account-button"
            disabled={!!ranked && league.busy}
            onClick={() => league.open("account")}
            title={league.account?.name}
          >
            <Icon name="user" />
            <span>
              {league.account?.name ??
                (league.hall?.signedIn ? "取个棋名" : home ? "登录 / 注册" : "登录")}
            </span>
          </button>
        </nav>
      </header>
      {home ? (
        <Home
          league={league}
          practice={() => {
            if (!moves.length && mode !== "人机")
              setSettings((prev) => ({ ...prev, mode: "人机" }));
            navigate("#practice");
          }}
          resume={!!moves.length && !state.result}
          challenge={() => selectPuzzle(progress.current)}
          solved={progress.solved.length}
        />
      ) : ranked ? (
        <Ranked
          practice={() => navigate("#practice")}
          key={ranked.id}
          league={league}
          game={ranked}
          age={age}
          tap={tap}
          toggleAge={() => setSettings({ ...settings, age: !age })}
        />
      ) : puzzle ? (
        <Challenge
          key={puzzle.id}
          puzzle={puzzle}
          progress={progress}
          choose={selectPuzzle}
          tap={tap}
          paused={!!league.sheet || !!modal}
          home={() => navigate("")}
        />
      ) : (
        <>
          <div className="layout practice">
            <Board
              key={rules.boardSize}
              position={visible}
              playable={ongoing && !computerTurn && !modal && !league.sheet}
              age={age}
              burst={burst}
              highlight={highlight ?? practiceHint.marked}
              play={play}
            />
            <aside className="control-panel" aria-label="对局">
              <MatchPanel
                hint={practiceHint.control}
                position={visible}
                settings={settings}
                replaying={cursor !== null}
                thinking={thinking}
                lastRemoval={lastRemoval}
                toggleAge={() => setSettings({ ...settings, age: !age })}
                highlight={setHighlight}
              />
              <section className="game-options panel">
                <Controls
                  rules={rules}
                  settings={settings}
                  selectMode={(r) => requestChange({ rules: r, moves: [] })}
                  changeOpponent={(mode) => requestChange({ rules, moves: [], settings: { mode } })}
                  changeSide={(human) => requestChange({ rules, moves: [], settings: { human } })}
                  changeDifficulty={(difficulty) => {
                    practiceHint.reset();
                    setComputerError(false);
                    setSettings({ ...settings, difficulty });
                  }}
                  custom={() => setModal("rules")}
                />
                <Actions
                  cursor={cursor}
                  total={moves.length}
                  canUndo={target !== moves.length}
                  undo={() => replace({ rules, moves: moves.slice(0, target) })}
                  ranked={
                    !moves.length && !pendingRestore
                      ? () => (league.active ? void league.resume() : league.open("ranks"))
                      : undefined
                  }
                  resume={!!league.active}
                  restart={() => requestChange({ rules, moves: [] })}
                  seek={seek}
                />
              </section>
            </aside>
          </div>
          <footer>
            {computerError && (
              <p role="alert" className="error">
                电脑没能落子。
                <button className="link-button" onClick={() => setComputerError(false)}>
                  再试一次
                </button>
              </p>
            )}
            {pendingRestore ? (
              <p role="alert" className="error">
                无法恢复上次对局。你可以直接下棋，落子后会重新存档。
              </p>
            ) : saveError ? (
              <p role="alert" className="error">
                自动存档失败。请从「棋谱」导出这盘棋，以免丢失。
              </p>
            ) : (
              <p className="save-state" role="status">
                <Icon name="saved" size={15} />
                {cursor !== null ? "回放不会改动原来的存档" : "对局已自动保存在此浏览器"}
              </p>
            )}
          </footer>
        </>
      )}
      {league.restoring && (
        <Dialog title="正在找回排位进度…" close={() => navigate("#practice")}>
          <p>想先下一盘练习？正在下的排位可以稍后从排行榜继续。</p>
          <button className="wide primary" onClick={() => navigate("#practice")}>
            暂回练习
          </button>
        </Dialog>
      )}
      <LeagueDialogs league={league} />
      {modal === "guide" && (
        <Dialog title="玩法说明" variant="guide-sheet" close={closeModal}>
          <Guide
            rules={ranked ? RANK_RULES : practice ? rules : DEFAULT_RULES}
            ranked={!!ranked}
            challenge={!!puzzle && !ranked}
          />
        </Dialog>
      )}
      {modal === "records" && (
        <Dialog title="棋谱" close={closeModal}>
          <Records
            total={moves.length}
            download={download}
            examples={() => setModal("examples")}
            load={(record, settings) => {
              const change = {
                rules: record.rules,
                moves: record.moves,
                importing: true,
                settings,
              };
              if (settings && (moves.length || pendingRestore)) setModal(change);
              else requestChange(change);
            }}
          />
        </Dialog>
      )}
      {modal === "examples" && (
        <Dialog title="试走例局" variant="examples-sheet" close={closeModal}>
          <Examples
            choose={(record) =>
              requestChange({
                rules: record.rules,
                moves: record.moves,
                settings: { mode: "同机双人" },
                importing: true,
              })
            }
          />
        </Dialog>
      )}
      {modal === "rules" && (
        <Dialog title="自定义规则" variant="rules-sheet" close={closeModal}>
          <RuleForm
            rules={rules}
            apply={(r) => requestChange({ rules: r, moves: [] })}
            close={closeModal}
          />
        </Dialog>
      )}
      {modal === "result" && (
        <ResultDialog
          state={state}
          settings={settings}
          again={() => replace({ rules, moves: [] })}
          retry={
            target < moves.length
              ? () => {
                  replace({ rules, moves: moves.slice(0, target) });
                  practiceHint.request();
                }
              : undefined
          }
          close={closeModal}
        />
      )}
      {modal && typeof modal === "object" && (
        <ConfirmChange
          importing={!!modal.importing}
          exampleName={modal.exampleName}
          total={moves.length}
          rules={modal.rules}
          close={closeModal}
          download={download}
          apply={() => replace(modal)}
        />
      )}
    </main>
  );
}
