import { useEffect, useMemo, useRef, useState } from "react";
import { applyMove, replay, type Player } from "../core";
import { DAILY_SIDES, RANK_RULES, points, WIN_POINTS, type RankGame } from "../league";
import { Board, type Burst } from "./Board";
import { ReplayActions } from "./Controls";
import { MatchPanel } from "./MatchPanel";
import { Icon, stoneName } from "./shared";
import { verdict } from "./LeagueDialogs";
import type { LeagueUI } from "./useLeague";

export function Ranked({
  practice,
  league,
  game,
  age,
  toggleAge,
  tap,
}: {
  practice: () => void;
  league: LeagueUI;
  game: RankGame;
  age: boolean;
  toggleAge: () => void;
  tap?: (p: Player) => void;
}) {
  const [cursor, setCursor] = useState<number | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const [highlight, setHighlight] = useState<number | null>(null);
  const [burst, setBurst] = useState<Burst | null>(null);
  const pendingPly = useRef(0);
  const states = useMemo(() => replay(RANK_RULES, game.moves), [game.moves]);
  const last = states.at(-1)!;
  const preview =
    pending !== null &&
    !last.result &&
    last.turn === game.human &&
    game.moves.length === pendingPly.current
      ? applyMove(last, pending).state
      : last;
  const visible = cursor === null ? preview : states[cursor];
  const inProgress = !game.outcome;
  const myTurn = inProgress && !league.busy && !league.sheet && pending === null && cursor === null;
  const lastRemoval = cursor
    ? applyMove(states[cursor - 1], game.moves[cursor - 1]).event.removed
    : null;

  useEffect(() => {
    if (!burst) return;
    const timer = window.setTimeout(() => setBurst(null), 400);
    return () => window.clearTimeout(timer);
  }, [burst]);

  async function play(cell: number) {
    if (!myTurn) return;
    pendingPly.current = game.moves.length;
    setPending(cell);
    const next = applyMove(last, cell);
    if (next.event.removed !== null)
      setBurst({ cell: next.event.removed, player: last.turn, id: next.state.ply });
    tap?.(last.turn);
    const updated = await league.play(cell);
    setPending(null);
    if (updated && updated.moves.length > next.state.ply) {
      const response = applyMove(next.state, updated.moves.at(-1)!);
      if (response.event.removed !== null)
        setBurst({ cell: response.event.removed, player: next.state.turn, id: response.state.ply });
      tap?.(next.state.turn);
    } else if (!updated) setBurst(null);
  }

  return (
    <>
      <div className="layout ranked">
        <Board
          ended={game.outcome === "resigned" && cursor === null}
          position={visible}
          playable={myTurn}
          age={age}
          play={(cell) => void play(cell)}
          burst={burst}
          highlight={highlight}
        />
        <aside className="control-panel" aria-label="排位对局">
          <MatchPanel
            ranked
            position={visible}
            settings={{ mode: "人机", human: game.human, difficulty: game.difficulty, age }}
            toggleAge={toggleAge}
            highlight={setHighlight}
            lastRemoval={lastRemoval}
            replaying={cursor !== null}
            resigned={cursor === null && game.outcome === "resigned"}
            thinking={pending !== null && !preview.result}
          />
          <section className="game-options">
            <div className="settings ranking-progress">
              <div className="section-heading">
                <h2>
                  <Icon name="trophy" />
                  今日排位
                </h2>
                <span>
                  第 {game.number} / {DAILY_SIDES.length} 局
                </span>
              </div>
              <div className="rank-tally">
                {DAILY_SIDES.map((player, i) => {
                  const item = league.account?.games[i];
                  return (
                    <div key={i} className={i === game.number - 1 ? "current" : ""}>
                      <span>第 {i + 1} 局</span>
                      <strong>
                        {item?.outcome
                          ? `${verdict[item.outcome]} · ${points(item)} 分`
                          : item
                            ? "进行中"
                            : "待开局"}
                      </strong>
                      <small>执{stoneName(player)}</small>
                    </div>
                  );
                })}
              </div>
              {league.error && !league.sheet ? (
                <p role="alert" className="error">
                  {league.error}
                  <button
                    className="link-button"
                    disabled={league.busy}
                    onClick={() => void league.refresh()}
                  >
                    刷新进度
                  </button>
                </p>
              ) : (
                <p>
                  这局选了「{game.difficulty}」，赢了得 {WIN_POINTS[game.difficulty]} 分。
                  {inProgress
                    ? "排位不能悔棋。暂时离开，今天还能接着下。"
                    : `今天共得 ${league.account?.standing?.points ?? 0} 分。`}
                </p>
              )}
            </div>
            {cursor !== null ? (
              <ReplayActions cursor={cursor} total={game.moves.length} seek={setCursor} />
            ) : (
              <div className="actions ranked-actions">
                <button disabled={league.busy} onClick={practice}>
                  {inProgress ? "暂回练习" : "返回练习"}
                </button>
                {inProgress ? (
                  <button disabled={league.busy} onClick={() => league.open("resign")}>
                    认输
                  </button>
                ) : (
                  <button disabled={!game.moves.length} onClick={() => setCursor(0)}>
                    回放
                  </button>
                )}
                <button
                  className="primary"
                  disabled={league.busy}
                  onClick={() => league.open("ranks")}
                >
                  查看排名
                </button>
              </div>
            )}
          </section>
        </aside>
      </div>
      <footer>
        <p className="save-state" role="status">
          <Icon name="saved" size={15} />
          {pending !== null ? "正在确认这一步…" : "排位进度保存在你的账号里"}
        </p>
      </footer>
    </>
  );
}
