import { useState } from "react";
import {
  DAILY_SIDES,
  RANK_RULES,
  points,
  WIN_POINTS,
  DRAW_POINTS,
  LEVELS,
  type RankGame,
} from "../league";
import { GoogleLogin } from "./GoogleLogin";
import { Dialog } from "./Dialogs";
import { Icon, stoneName } from "./shared";
import { hosted, type LeagueUI } from "./useLeague";

export const verdict = { win: "胜", draw: "和", loss: "负", resigned: "认输" };
function Message({ league }: { league: LeagueUI }) {
  return (
    <>
      {league.error && (
        <p className="error" role="alert">
          {league.error}
        </p>
      )}
      {!league.error && league.notice && (
        <p role="status" className="notice">
          {league.notice}
        </p>
      )}
    </>
  );
}

function SiteLogin({ league }: { league: LeagueUI }) {
  const continuing = league.destination !== "account";
  if (!league.hall?.signedIn)
    return (
      <>
        <p>
          {continuing
            ? "用 Google 账号登录参加排位，换台设备也能接着下。"
            : "用 Google 账号登录，第一次来取个棋名就好。"}
        </p>
        <p className="login-privacy">排行榜只显示棋名和战绩。</p>
        <Message league={league} />
        <GoogleLogin signIn={league.signInWithGoogle} busy={league.busy} />
        <details className="login-info">
          <summary>登录后会保存什么？</summary>
          <p>
            游戏用 Google
            提供的账号编号认出你，保存对应的棋名和排位棋局。你的姓名、邮箱和头像不会存进游戏。
          </p>
          <p>
            这台设备会记住你 7 天。在公用电脑上下完棋，记得点右上角的棋名，选择「退出登录」。
            <a href="./privacy.html" rel="noreferrer" target="_blank">
              查看隐私说明
            </a>
          </p>
        </details>
      </>
    );
  return (
    <form
      className="login-form"
      onSubmit={(event) => {
        event.preventDefault();
        const name = String(new FormData(event.currentTarget).get("name") ?? "");
        void league.authenticate("register", name, "", "");
      }}
    >
      <label>
        棋名
        <input required name="name" autoComplete="nickname" placeholder="2 到 12 个字" />
      </label>
      <p className="form-note">可以用汉字、字母、数字和下划线。棋名会公开显示，取好后不能修改。</p>
      <Message league={league} />
      <button type="submit" disabled={league.busy} className="primary">
        {league.busy ? "正在注册…" : "注册棋名"}
      </button>
      <button
        type="button"
        className="link-button"
        disabled={league.busy}
        onClick={() => void league.logout()}
      >
        换个 Google 账号
      </button>
    </form>
  );
}

function Login({
  league,
  action,
}: {
  league: LeagueUI;
  action: "login" | "register" | "password";
}) {
  const [warning, setWarning] = useState("");
  const register = action === "register",
    change = action === "password";
  return (
    <form
      noValidate
      className="login-form"
      onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const name = String(fields.get("name") ?? ""),
          password = String(fields.get("password") ?? ""),
          next = String(fields.get("next") ?? "");
        if ((register || change) && fields.get("repeat") !== (register ? password : next)) {
          setWarning("两次输入的密码不一样，请再确认一下。");
          return;
        }
        setWarning("");
        void league.authenticate(action, name, password, next);
      }}
      onInput={() => setWarning("")}
    >
      {!change && (
        <label>
          棋名
          <input
            name="name"
            autoComplete="username"
            required
            placeholder={register ? "2 到 12 个字" : "请输入棋名"}
          />
        </label>
      )}
      {register && (
        <p className="form-note">棋名会显示在排行榜上。可以用汉字、字母、数字和下划线。</p>
      )}
      <label>
        {change ? "原密码" : "密码"}
        <input
          type="password"
          name="password"
          required
          autoComplete={register ? "new-password" : "current-password"}
          placeholder={register ? "8 到 64 个字符" : "请输入密码"}
        />
      </label>
      {change && (
        <label>
          新密码
          <input
            type="password"
            name="next"
            required
            autoComplete="new-password"
            placeholder="8 到 64 个字符"
          />
        </label>
      )}
      {(register || change) && (
        <label>
          确认密码
          <input
            type="password"
            name="repeat"
            autoComplete="new-password"
            required
            placeholder={change ? "再输入一次新密码" : "再输入一次密码"}
          />
        </label>
      )}
      {warning ? (
        <p role="alert" className="error">
          {warning}
        </p>
      ) : (
        <Message league={league} />
      )}
      <button type="submit" className="primary" disabled={league.busy}>
        {league.busy ? "请稍候…" : register ? "注册并登录" : change ? "保存新密码" : "登录"}
      </button>
      {change ? (
        <button type="button" className="link-button" onClick={() => league.open("account")}>
          返回账号
        </button>
      ) : (
        <p className="signup-link">
          {register ? "已经有账号？" : "还没有账号？"}
          <button
            type="button"
            className="link-button"
            onClick={() => league.open(register ? "login" : "register")}
            disabled={league.busy}
          >
            {register ? "去登录" : "注册棋名"}
          </button>
        </p>
      )}
      {register && (
        <p className="form-note">请记好密码。这里不收集手机号或邮箱，忘记后无法找回。</p>
      )}
    </form>
  );
}

function GameHistory({ league }: { league: LeagueUI }) {
  return (
    <div className="history">
      {league.account?.games.map((item) => (
        <button key={item.id} onClick={() => league.select(item.id)} disabled={league.busy}>
          <span>第 {item.number} 局</span>
          <span>{stoneName(item.human)}</span>
          <span>{item.difficulty}</span>
          <strong>
            {item.outcome ? `${verdict[item.outcome]} · ${points(item)} 分` : "继续这盘棋"}
          </strong>
          <Icon name="chevron" size={15} />
        </button>
      ))}
    </div>
  );
}

export function matchLine(item: RankGame) {
  return `第 ${item.number} 局，你执${stoneName(item.human)}${item.human === "X" ? "先下" : "后下"}`;
}

function Ranking({ league }: { league: LeagueUI }) {
  const { hall, account, active, busy } = league;
  const { level, setLevel } = league;
  if (!hall)
    return (
      <div className="unavailable">
        {busy ? (
          <p>正在查看今日排名…</p>
        ) : (
          <>
            <p>暂时连不上排行榜。练习和本地棋谱仍然可用。</p>
            <button onClick={() => void league.refresh()}>重新连接</button>
          </>
        )}
      </div>
    );
  const entry = league.sheet === "rank";
  const mine = account?.standing;
  const next = (account?.games.length ?? 0) + 1;
  const full = !active && next > DAILY_SIDES.length;
  return (
    <>
      <div className="rank-date">
        <span>{hall.day.replaceAll("-", ".")} · 北京时间零点换榜</span>
        <button className="link-button" disabled={busy} onClick={() => void league.refresh()}>
          <Icon name="reset" size={15} />
          刷新
        </button>
      </div>
      {entry ? (
        <p className="rank-intro">
          和电脑下三局，看看今天能排第几。开局就用掉一次机会，中途离开，当天还能接着下。
        </p>
      ) : (
        <div className="rank-list">
          <table>
            <thead>
              <tr>
                <th>排名</th>
                <th>棋名</th>
                <th>胜 / 和 / 负</th>
                <th>积分</th>
              </tr>
            </thead>
            <tbody>
              {hall.leaders.map((row) => (
                <tr key={row.name} className={account?.name === row.name ? "mine" : ""}>
                  <td>
                    <span className={row.place <= 3 ? `top place-${row.place}` : ""}>
                      {row.place}
                    </span>
                  </td>
                  <td>{row.name}</td>
                  <td>
                    {row.wins} / {row.draws} / {row.losses}
                  </td>
                  <td>{row.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!hall.leaders.length && (
            <div className="empty-ranks">
              <Icon name="trophy" size={34} />
              <p>今天还没人上榜，下一局试试？</p>
            </div>
          )}
        </div>
      )}
      {account && (
        <p className="my-ranking">
          <span>{mine ? `第 ${mine.place} 名 · ${mine.points} 分` : "完成一局就能上榜"}</span>
          <span>
            今日已开 {account.games.length} / {DAILY_SIDES.length} 局
          </span>
        </p>
      )}
      <details className="rank-rules">
        <summary>
          每天 {DAILY_SIDES.length} 局，和棋 {DRAW_POINTS} 分，输了不扣分
        </summary>
        <p>
          正常难度赢一局得 {WIN_POINTS.正常} 分，困难得 {WIN_POINTS.困难}{" "}
          分。两档共用每天的次数，开局后不能换难度。入门、简单和极难只供练习。
        </p>
        <p>
          排位用标准局。第 1、3 局你先下，第 2 局电脑先下。双方合计 {RANK_RULES.matchPlyLimit}{" "}
          手还没分出胜负就算和棋。
        </p>
        <p>
          开局就用掉一次机会。可以暂离，当天登录同一账号就能继续。认输算输，零点还没下完的对局不加分。排位中不能悔棋或导入棋谱。
        </p>
        <p>
          先比积分，再比胜局数。都相同就看谁赢棋用的总手数更少，仍相同并列。榜上显示前 20 位棋手。
        </p>
      </details>
      <Message league={league} />
      {!active && !full && (
        <fieldset className="rank-levels" disabled={busy}>
          <legend>
            {account ? `下一局你执${stoneName(DAILY_SIDES[next - 1])}，想挑战哪一档？` : "挑战电脑"}
          </legend>
          {LEVELS.map((d) => (
            <label key={d}>
              <input
                type="radio"
                name="rank-level"
                value={d}
                checked={level === d}
                onChange={() => setLevel(d)}
              />
              <strong>{d}</strong>
              <span>赢 {WIN_POINTS[d]} 分</span>
            </label>
          ))}
        </fieldset>
      )}
      {active && (
        <p className="next-side">
          第 {active.number} 局挑战{active.difficulty}难度，已下 {active.moves.length} 手。
        </p>
      )}
      <button
        disabled={busy}
        className="primary wide"
        onClick={() => (full ? league.open("account") : void league.enter(level))}
      >
        {!account
          ? hall.signedIn
            ? "取个棋名参加排位"
            : "登录参加排位"
          : active
            ? "继续排位"
            : full
              ? "查看今天的对局"
              : `开始第 ${next} 局`}
      </button>
      {entry && (
        <button className="wide link-button" onClick={() => league.open("ranks")}>
          查看今日排行榜
        </button>
      )}
    </>
  );
}

export function LeagueDialogs({ league }: { league: LeagueUI }) {
  const { sheet, game, account, open, busy } = league;
  if (!sheet) return null;
  const close = () => {
    if (!busy || league.loading) open(null);
  };
  if (
    (sheet === "ranks" || sheet === "rank") &&
    !(hosted && league.hall?.signedIn && !account && sheet === "rank")
  )
    return (
      <Dialog
        title={sheet === "rank" ? "每日排位" : "今日排行榜"}
        close={close}
        variant="ranks-sheet"
      >
        <Ranking league={league} />
      </Dialog>
    );
  if (sheet === "account" && league.loading && !league.hall)
    return (
      <Dialog title="登录" close={close}>
        <p>正在确认登录状态…</p>
      </Dialog>
    );
  if (sheet === "account" && account)
    return (
      <Dialog title="我的账号" close={close} variant="account-sheet">
        <h3 className="profile-name">
          <Icon name="user" />
          {account.name}
        </h3>
        <Message league={league} />
        <h3>今日排位</h3>
        {account.games.length ? (
          <GameHistory league={league} />
        ) : (
          <p>今天还没参加排位。练习局不计分。</p>
        )}
        <button className="wide primary" disabled={busy} onClick={() => open("ranks")}>
          查看排行榜
        </button>
        <div className="dialog-actions">
          {!hosted && (
            <button className="link-button" disabled={busy} onClick={() => open("password")}>
              修改密码
            </button>
          )}
          <button className="link-button" disabled={busy} onClick={() => void league.logout()}>
            退出登录
          </button>
        </div>
      </Dialog>
    );
  if (sheet === "resign" && game)
    return (
      <Dialog title="确定认输？" close={close}>
        <p>这局会记为负，得 0 分。如果只是想歇一会儿，可以暂回练习，今天内再继续。</p>
        <Message league={league} />
        <div className="dialog-actions">
          <button disabled={busy} onClick={close}>
            继续下棋
          </button>
          <button className="primary" disabled={busy} onClick={() => void league.play()}>
            确认认输
          </button>
        </div>
      </Dialog>
    );
  if (sheet === "score" && game?.outcome)
    return (
      <Dialog title="本局成绩" close={close} variant="result-card">
        <div className="emblem">
          <Icon name={game.outcome === "win" ? "trophy" : "board"} size={36} />
        </div>
        <h3>
          {game.outcome === "win" ? "你赢了！" : game.outcome === "draw" ? "和棋" : "这局电脑赢了"}
        </h3>
        <p>{matchLine(game)}。</p>
        <p>
          {game.difficulty}难度，共下了 {game.moves.length} 手。
          {game.outcome === "resigned" && "认输记负，不扣分。"}
        </p>
        <p>
          本局得 {points(game)} 分，今天共 {account?.standing?.points ?? 0} 分。
        </p>
        <div className="dialog-actions">
          <button onClick={close}>查看棋盘</button>
          <button className="primary" onClick={() => open("ranks")}>
            查看排行榜
          </button>
        </div>
      </Dialog>
    );
  const action = sheet === "register" || sheet === "password" ? sheet : "login";
  return (
    <Dialog
      title={
        action === "register" || (hosted && league.hall?.signedIn)
          ? "注册棋名"
          : action === "password"
            ? "修改密码"
            : "登录"
      }
      close={close}
    >
      {!league.hall && !busy ? (
        <div className="unavailable">
          <p>暂时连不上账号服务。你可以先练习，或重新连接。</p>
          <button onClick={() => void league.refresh()}>重新连接</button>
        </div>
      ) : hosted ? (
        <SiteLogin league={league} />
      ) : (
        <Login league={league} action={action} key={action} />
      )}
    </Dialog>
  );
}
