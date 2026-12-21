import { DEFAULT_RULES, type Player, type Rules } from "../core";

export const modes = [
  {
    name: "迷你局",
    rules: {
      ...DEFAULT_RULES,
      boardSize: 3,
      winLength: 3,
      retention: { kind: "fifo", maxStones: 3 },
    },
  },
  { name: "标准局", rules: DEFAULT_RULES },
  { name: "经典局", rules: { ...DEFAULT_RULES, retention: { kind: "fifo", maxStones: 7 } } },
] satisfies { name: string; rules: Rules }[];

export const reasons = {
  repetition: "同一局面已经出现了三次",
  "no-moves": "棋盘上没有空位了",
  "ply-limit": "双方已经下完约定的手数",
};

export const stoneName = (p: Player) => (p === "X" ? "黑棋" : "白棋");
export const coord = (cell: number, n: number) =>
  `${Math.floor(cell / n) + 1}行${(cell % n) + 1}列`;
export const limitOf = (r: Rules) => (r.retention.kind === "fifo" ? r.retention.maxStones : null);
export function sameRules(a: Rules, b: Rules) {
  return (
    a.boardSize === b.boardSize &&
    a.winLength === b.winLength &&
    limitOf(a) === limitOf(b) &&
    a.matchPlyLimit === b.matchPlyLimit
  );
}

export function RulesSummary({ rules, compact = false }: { rules: Rules; compact?: boolean }) {
  const limit = limitOf(rules);
  return (
    <p className="summary">
      <span>
        {rules.boardSize}×{rules.boardSize} 棋盘
      </span>
      <span>连 {rules.winLength} 子获胜</span>
      <span>{limit ? `每人保留 ${limit} 枚` : "棋子不消失"}</span>
      {!compact && rules.matchPlyLimit !== null && <span>最多 {rules.matchPlyLimit} 手</span>}
    </p>
  );
}

export function Stone({
  player,
  cracked = false,
  number,
}: {
  player: Player;
  cracked?: boolean;
  number?: number;
}) {
  return (
    <span aria-hidden="true" className={`stone stone-${player}`}>
      {cracked && (
        <svg className="crack" viewBox="0 0 100 100">
          <path d="M30 3 38 21 23 35 31 53 18 67 24 86 M23 35 1 43 M31 53 14 51 2 58 M38 21 60 29 69 19" />
        </svg>
      )}
      {number !== undefined && <small>{number}</small>}
    </span>
  );
}

const paths = {
  home: "M3 10 12 3l9 7v11h-6v-7H9v7H3Z",
  user: "M16 7.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-1.5C4 16 7.6 14 12 14s8 2 8 5.5V21",
  help: "M12 6C9 3.5 5.5 3.5 2 4.5v15C5.5 18.5 9 18.5 12 21c3-2.5 6.5-2.5 10-1.5v-15C18.5 3.5 15 3.5 12 6Zm0 0v15M5.5 9c1.1-.2 2.1-.1 3 .3M15.5 9.3c.9-.4 1.9-.5 3-.3",
  record:
    "M6 3h13a2 2 0 0 1 2 2v3h-4M8 17V5a2 2 0 1 0-4 0v3h4m9 10V5a2 2 0 0 1 2-2M5 21h10a2 2 0 0 0 2-2v-2H3v2a2 2 0 0 0 2 2ZM11 8h3m-3 4h3",
  hourglass:
    "M5 3h14M5 21h14M7 3v3c0 3 2.5 4.7 5 6-2.5 1.3-5 3-5 6v3m10 0v-3c0-3-2.5-4.7-5-6 2.5-1.3 5-3 5-6V3M10 18l2-1.5 2 1.5Z",
  tune: "M3 6h4m4 0h10M3 12h10m4 0h4M3 18h5m4 0h9M11 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm6 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm-5 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z",
  bulb: "M9 17v-1.3C9 13.8 5.5 13 5.5 8.5a6.5 6.5 0 0 1 13 0C18.5 13 15 13.8 15 15.7V17Zm1 4h4m-2-4v-5l-2-2m2 2 2-2",
  chevron: "m9 6 6 6-6 6",
  down: "m6 9 6 6 6-6",
  prev: "m15 6-6 6 6 6",
  close: "M6 6l12 12M6 18 18 6",
  reset: "M4 10a8.5 8.5 0 1 1 1.5 7.1M4 4v6h6",
  undo: "m8 5-5 5 5 5M3 10h11a6 6 0 0 1 6 6v3",
  replay: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM10 8l6 4-6 4Z",
  saved: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM7.5 12l3 3 6-6",
  load: "M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4M7 8l5-5 5 5m-5-5v12",
  save: "M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4M7 10l5 5 5-5m-5 5V3",
  volume: "M3 9v6h4l5 4V5L7 9Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14",
  muted: "M3 9v6h4l5 4V5L7 9Zm13 1 5 5m-5 0 5-5",
  board: "M4 4h16v16H4ZM4 12h16M12 4v16",
  trophy: "M7 3h10v6a5 5 0 0 1-10 0V3ZM7 5H3v2a5 5 0 0 0 5 5m9-7h4v2a5 5 0 0 1-5 5m-4 2v6m-5 1h10",
};
export function Icon({ name, size = 20 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
