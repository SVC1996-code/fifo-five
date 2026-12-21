import { useEffect, useRef, useState } from "react";
import type { Hall, Requests, RankLevel } from "../league";

const publicSite = import.meta.env.VITE_PUBLIC_SITE;
export const hosted = import.meta.env.VITE_HOSTED === "true";
const CURRENT_KEY = "fifo-five.current-ranking";
type Sheet = "rank" | "ranks" | "account" | "login" | "register" | "password" | "resign" | "score";
const offline = "暂时连不上账号服务。你可以先练习，稍后再试。";

function linkedSheet(): Sheet | null {
  if (publicSite) return null;
  const query = new URLSearchParams(location.search);
  if (query.has("example")) return null;
  const page = query.get("open");
  return page === "rank" || page === "ranks" || page === "account" ? page : null;
}
function selectedGame() {
  try {
    return publicSite || linkedSheet() || location.search.includes("example=")
      ? null
      : sessionStorage.getItem(CURRENT_KEY);
  } catch {
    return null;
  }
}
async function request<K extends keyof Requests>(action: K, data: Requests[K]) {
  const res = await fetch(new URL(`./api/${action}`, document.baseURI), {
    method: action === "hall" ? "GET" : "POST",
    headers: data ? { "Content-Type": "application/json", "X-Five": "1" } : {},
    credentials: "same-origin",
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  if (!res.headers.get("Content-Type")?.includes("application/json")) throw new Error(offline);
  if (!res.ok)
    return {
      status: res.status,
      error: String((await res.json()).error || offline),
    };
  const hall: Hall = await res.json();
  if (!Array.isArray(hall.leaders) || !hall.day) throw new Error(offline);
  return { status: res.status, hall };
}

export function useLeague() {
  const [hall, setHall] = useState<Hall | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(linkedSheet);
  const [gameId, setGameId] = useState(selectedGame);
  const [error, setError] = useState("");
  const [actionInFlight, setActionInFlight] = useState<keyof Requests | null>(null);
  const [destination, setDestination] = useState<"rank" | "ranks" | "account">(() =>
    sheet === "ranks" || sheet === "rank" ? sheet : "account",
  );
  const [level, setLevel] = useState<RankLevel>(() =>
    new URLSearchParams(location.search).get("level") === "hard" ? "困难" : "正常",
  );
  const [notice, setNotice] = useState("");
  const pending = useRef(false);
  const account = hall?.account;
  const game = account?.games.find((item) => item.id === gameId);
  const active = account?.games.find((item) => !item.outcome);
  const restoring = Boolean(gameId && !hall);

  function remember(id: string | null) {
    setGameId(id);
    try {
      if (id) sessionStorage.setItem(CURRENT_KEY, id);
      else sessionStorage.removeItem(CURRENT_KEY);
    } catch {
      /* 登录后仍可从排行榜继续。 */
    }
  }
  function select(id: string | null) {
    remember(id);
    setSheet(null);
    setError("");
  }

  async function run<K extends keyof Requests>(action: K, data: Requests[K]) {
    if (pending.current) return null;
    pending.current = true;
    setActionInFlight(action);
    setError("");
    try {
      const response = await request(action, data);
      if (response.hall) {
        const next = response.hall;
        setHall(next);
        if (action === "hall" && gameId && !next.account?.games.some((g) => g.id === gameId)) {
          remember(null);
          setNotice(!next.account ? "登录后可以继续今天的排位。" : "今天的对局已更新。");
        }
        return next;
      }
      // 换账号、跨日或其他页面已经落子时，先取回最新的棋盘，不能重复提交。
      if (
        (response.status === 409 || response.status === 401) &&
        !["hall", "login", "google"].includes(action) &&
        (action !== "register" || (hosted && response.status === 401))
      ) {
        const updated = await request("hall", undefined);
        if (updated.hall) {
          const next = updated.hall;
          setHall(next);
          if (
            !next.account ||
            next.account.name !== account?.name ||
            !next.account.games.some((g) => g.id === gameId)
          ) {
            remember(null);
            setSheet(
              action === "password" || action === "logout" || action === "register"
                ? "account"
                : "ranks",
            );
          }
          if (hall && hall.day !== next.day) {
            setError("已到新的一天，昨天的排位已结束。");
            return null;
          }
        }
      }
      setError(response.error || offline);
    } catch {
      setError(offline);
    } finally {
      pending.current = false;
      setActionInFlight(null);
    }
    return null;
  }
  useEffect(() => {
    if (publicSite) return;
    const url = new URL(window.location.href);
    if (url.searchParams.has("open")) {
      url.searchParams.delete("open");
      url.searchParams.delete("level");
      window.history.replaceState(null, "", url);
    }
    // 在确认排位进度前暂停本地电脑，避免刷新时替练习局多下一手。
    if (pending.current) return;
    void run("hall", undefined).then((data) => {
      if (!data && gameId) remember(null);
    });
  }, []);

  function open(page: Sheet | null) {
    if (publicSite && page) {
      location.assign(new URL("/?open=" + page, publicSite).href);
      return;
    }
    setError("");
    setNotice("");
    setSheet(page);
    if (page === "ranks" || page === "account" || page === "rank") {
      setDestination(page);
      void run("hall", undefined);
    }
  }

  async function signInWithGoogle(credential: string) {
    const data = await run("google", { credential });
    if (!data?.signedIn) return false;
    select(null);
    setNotice("");
    setSheet(data.account ? destination : "register");
    return true;
  }

  async function authenticate(
    action: "login" | "register" | "password",
    name: string,
    password: string,
    next: string,
  ) {
    const data =
      action === "password"
        ? account && (await run("password", { player: account.name, password, next }))
        : hosted && action === "register"
          ? await run("register", { name })
          : await run(action, { name, password });
    if (data) {
      if (action !== "password") select(null);
      setSheet(action === "password" ? "account" : destination);
      setNotice(
        action === "password"
          ? "密码已更新，其他设备已退出。"
          : action === "login"
            ? "登录成功。"
            : hosted
              ? "棋名已取好，可以开始排位了。"
              : "注册成功，已经登录。",
      );
    }
  }

  async function logout() {
    if (!account && !hall?.signedIn) return;
    if (await run("logout", { player: account?.name ?? "" })) {
      if (hosted) window.google?.accounts?.id?.disableAutoSelect();
      select(null);
      setNotice("");
      if (!account) setSheet("login");
    }
  }

  async function resume() {
    if (pending.current) return;
    const data = await run("hall", undefined);
    const unfinished = data?.account?.games.find((item) => !item.outcome);
    if (unfinished) select(unfinished.id);
    else setSheet("ranks");
  }

  async function enter(difficulty: RankLevel) {
    if (!hall) return;
    if (!account) {
      setDestination(sheet === "rank" ? "rank" : "ranks");
      open("login");
      return;
    }
    if (active) {
      select(active.id);
      return;
    }
    const data = await run("start", {
      player: account.name,
      day: hall.day,
      number: account.games.length + 1,
      difficulty,
    });
    const created = data?.account?.games.at(-1);
    if (created) select(created.id);
  }

  async function play(cell?: number) {
    if (!game || game.outcome) return;
    const at = { id: game.id, ply: game.moves.length };
    const data = cell === undefined ? await run("resign", at) : await run("move", { ...at, cell });
    const changed = data?.account?.games.find((item) => item.id === game.id);
    if (changed?.outcome) setSheet("score");
    return changed;
  }

  return {
    hall,
    destination,
    account,
    game,
    active,
    sheet,
    error,
    restoring,
    busy: actionInFlight !== null,
    loading: actionInFlight === "hall",
    notice,
    level,
    setLevel,
    open,
    select,
    authenticate,
    signInWithGoogle,
    logout,
    enter,
    play,
    resume,
    refresh: () => run("hall", undefined),
  };
}
export type LeagueUI = ReturnType<typeof useLeague>;
