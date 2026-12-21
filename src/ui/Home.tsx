import { puzzles } from "../puzzles";
import type { LeagueUI } from "./useLeague";
import { DAILY_SIDES } from "../league";

interface Props {
  league: LeagueUI;
  practice: () => void;
  challenge: () => void;
  resume: boolean;
  solved: number;
}

export function GameTitle() {
  return (
    <>
      寿命五子棋
      <span className="seal" aria-hidden="true">
        弈
      </span>
    </>
  );
}

export function Home({ league, practice, resume, challenge, solved }: Props) {
  const games = league.account?.games;
  const entries = [
    {
      title: "练习模式",
      detail: resume ? "接着上次的棋局" : "和电脑练一盘",
      play: practice,
    },
    {
      title: "排位模式",
      detail: league.active
        ? "继续今天的第 " + league.active.number + " 局"
        : games?.length === DAILY_SIDES.length
          ? "今天已下完，查看战绩"
          : games?.length
            ? "今天还能下 " + (DAILY_SIDES.length - games.length) + " 局"
            : "每天三局，挑战今日榜",
      play: () => league.open("rank"),
    },
    {
      title: "残局挑战",
      detail:
        solved === puzzles.length
          ? "全部通关，再试一遍"
          : solved
            ? "已过 " + solved + " / " + puzzles.length + " 关"
            : `${puzzles.length} 道棋题，由浅入深`,
      play: challenge,
    },
  ];
  return (
    <section className="cover" aria-label="游戏首页">
      <div className="cover-title">
        <h1>
          <GameTitle />
        </h1>
        <p>下第七枚，第一枚就会消失</p>
      </div>
      <nav aria-label="选择模式" className="doors">
        {entries.map(({ title, detail, play }) => (
          <button className="door" key={title} onClick={play} aria-label={title}>
            <span className="door-art" aria-hidden="true" />
            <span className="door-copy">
              <strong>{title}</strong>
              <span>{detail}</span>
            </span>
          </button>
        ))}
      </nav>
      {(import.meta.env.VITE_HOSTED === "true" || import.meta.env.VITE_PUBLIC_SITE) && (
        <a className="privacy-link" href="./privacy.html">
          隐私说明
        </a>
      )}
    </section>
  );
}
