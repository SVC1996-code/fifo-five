import { useState, type CSSProperties, type KeyboardEvent } from "react";
import type { Player, State } from "../core";
import { Stone, coord, limitOf, stoneName } from "./shared";

function Grid({ n }: { n: number }) {
  const indices = Array.from({ length: n }, (_, i) => i);
  const end = n * 100 - 50;
  const star = n >= 8 ? 2 : 1;
  const stars = n >= 5 ? [star, n - star - 1] : [];
  const points = stars.flatMap((x) => stars.map((y) => [x, y]));
  if (n % 2) points.push([Math.floor(n / 2), Math.floor(n / 2)]);
  return (
    <div className="grid-art" aria-hidden="true">
      <svg viewBox={`0 0 ${n * 100} ${n * 100}`} fill="none">
        {indices.map((i) => {
          const pos = i * 100 + 50;
          return (
            <path
              key={i}
              d={`M50 ${pos}H${end} M${pos} 50V${end}`}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
        <rect x="50" y="50" width={end - 50} height={end - 50} vectorEffect="non-scaling-stroke" />
        {points.map(([x, y]) => (
          <circle key={x * n + y} cx={x * 100 + 50} cy={y * 100 + 50} r={n * 0.007 * 100} />
        ))}
      </svg>
      {indices.map((i) => (
        <span key={i} style={{ "--axis": `${((i + 0.5) * 100) / n}%` } as CSSProperties}>
          <span className="column-index">{i + 1}</span>
          <span className="row-index">{i + 1}</span>
        </span>
      ))}
    </div>
  );
}

export interface Burst {
  cell: number;
  player: Player;
  id: number;
}
interface BoardProps {
  position: State;
  playable: boolean;
  ended?: boolean;
  age: boolean;
  burst: Burst | null;
  highlight: number | null;
  play: (cell: number) => void;
}

export function Board({ position, playable, ended, age, burst, highlight, play }: BoardProps) {
  const { rules, turn, queues, result, lastMove } = position;
  const n = rules.boardSize;
  const cap = limitOf(rules);
  const [focus, setFocus] = useState(0);
  const [preview, setPreview] = useState<number | null>(null);
  function navigate(e: KeyboardEvent<HTMLButtonElement>, cell: number) {
    const row = Math.floor(cell / n),
      col = cell % n;
    const steps: Record<string, number> = {
      ArrowRight: col === n - 1 ? 0 : 1,
      ArrowLeft: col === 0 ? 0 : -1,
      ArrowUp: row === 0 ? 0 : -n,
      ArrowDown: row === n - 1 ? 0 : n,
      Home: -col,
      End: n - 1 - col,
    };
    if (!Object.hasOwn(steps, e.key)) return;
    e.preventDefault();
    const next = cell + steps[e.key];
    (e.currentTarget.parentElement!.children[next] as HTMLButtonElement).focus();
  }

  return (
    <section className="play-panel">
      <p className="sr-only" id="keyboard">
        用方向键在棋盘上移动，按回车或空格键落子。
      </p>
      <div
        className="board"
        role="group"
        aria-label="棋盘"
        aria-describedby="keyboard"
        data-size={n}
        style={{ "--size": n } as CSSProperties}
      >
        <div className="board-frame" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <svg key={i} viewBox="0 0 32 32" fill="none" stroke="currentColor">
              <path d="M0 32V11H11V0H32M0 0h6v6H0ZM16 0v16H0M11 6h11V0M6 11v11H0" />
            </svg>
          ))}
        </div>
        <Grid n={n} />
        <div className="points" onPointerLeave={() => setPreview(null)}>
          {Array.from({ length: n * n }, (_, cell) => {
            const p = queues.X.includes(cell) ? "X" : queues.O.includes(cell) ? "O" : null;
            const index = p ? queues[p].indexOf(cell) : -1;
            const expires = !!p && !ended && !result && queues[p].length === cap && index === 0;
            const win = result?.kind === "win" && result.line.includes(cell);
            const available = playable && !p;
            const ghost =
              playable &&
              preview !== null &&
              !queues.X.includes(preview) &&
              !queues.O.includes(preview);
            const classes = [
              "cell",
              p,
              expires && "expires",
              win && "win",
              lastMove === cell && "last",
              expires && p === turn && ghost && "will-remove",
              cell === highlight && "highlight",
            ]
              .filter(Boolean)
              .join(" ");
            const label = [
              coord(cell, n),
              p ? stoneName(p) : "空格",
              expires && "本方下次落子后消失",
              p && cap && age && `编号${index + 1}`,
              lastMove === cell && "上一步",
              win && "获胜连线",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <button
                key={cell}
                className={classes}
                aria-label={label}
                tabIndex={focus === cell ? 0 : -1}
                aria-disabled={!available}
                onClick={() => {
                  if (available) {
                    setPreview(null);
                    play(cell);
                  }
                }}
                onPointerEnter={(e) => {
                  if (e.pointerType !== "touch") setPreview(available ? cell : null);
                }}
                onFocus={() => {
                  setFocus(cell);
                  setPreview(available ? cell : null);
                }}
                onBlur={() => setPreview(null)}
                onKeyDown={(e) => navigate(e, cell)}
              >
                {p && (
                  <Stone player={p} cracked={expires} number={age && cap ? index + 1 : undefined} />
                )}
                {available && preview === cell && (
                  <span className="ghost">
                    <Stone player={turn} />
                  </span>
                )}
                {burst?.cell === cell && (
                  <span
                    key={burst.id}
                    className={`shatter stone-${burst.player}`}
                    data-testid="shatter"
                    aria-hidden="true"
                  >
                    {[0, 1, 2, 3].map((i) => (
                      <span key={i} className={`shard shard-${i}`} />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
