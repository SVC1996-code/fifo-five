import { base64url, createRemoteJWKSet, errors, jwtVerify } from "jose";
import { RequestError } from "./match.ts";
import type { Database } from "./online.ts";

const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const LOGIN_SECONDS = 10 * 60;
const SESSION_SECONDS = 7 * 24 * 60 * 60;
const COOKIE = "__Host-fifo-five";
const retry = () => new RequestError("这次登录已失效，请重新选择 Google 账号。", 401);

function randomToken() {
  return base64url.encode(crypto.getRandomValues(new Uint8Array(32)));
}

async function digest(value: string) {
  return base64url.encode(
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))),
  );
}

function cookie(token: string, age: number) {
  return `${COOKIE}=${token}; Path=/; Max-Age=${age}; Secure; HttpOnly; SameSite=Strict`;
}

export async function readSession(request: Request, db: Database, time: number) {
  const token = request.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)__Host-fifo-five=([\w-]{43})(?:;|$)/)?.[1];
  if (!token) return { key: null, id: null };
  const key = await digest(token);
  const row = await db
    .prepare("SELECT player FROM google_sessions WHERE digest=? AND expires>?")
    .bind(key, time)
    .first<{ player: string | null }>();
  return { key, id: row?.player ?? null };
}

export function configuredClient(value?: string) {
  if (!value || !/^\d+-[\w-]+\.apps\.googleusercontent\.com$/.test(value))
    throw new RequestError("Google 登录暂时不可用，稍后再试吧。", 503);
  return value;
}

// 只有这台浏览器保留原始随机数。Google 在登录结果里签回它的摘要。
export async function prepareGoogle(clientId: string) {
  const token = randomToken();
  return {
    clientId,
    nonce: await digest(token),
    cookie: cookie(token, LOGIN_SECONDS),
  };
}

async function googlePlayer(
  credential: unknown,
  clientId: string,
  nonce: string | null,
  time: number,
) {
  if (!nonce || typeof credential !== "string" || !credential) throw retry();
  try {
    const { payload } = await jwtVerify(credential, googleKeys, {
      algorithms: ["RS256"],
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: clientId,
      requiredClaims: ["iat", "exp", "sub", "nonce"],
      maxTokenAge: LOGIN_SECONDS,
      currentDate: new Date(time),
      clockTolerance: 10,
    });
    if (
      payload.nonce !== nonce ||
      typeof payload.sub !== "string" ||
      !payload.sub.trim() ||
      payload.sub.length > 255 ||
      payload.aud !== clientId ||
      (payload.azp !== undefined && payload.azp !== clientId)
    )
      throw retry();
    // 姓名、头像、邮箱和原始凭据都不写入游戏记录。
    return "google:" + (await digest(payload.sub));
  } catch (error) {
    if (
      error instanceof errors.JWKSTimeout ||
      error instanceof TypeError ||
      (error instanceof errors.JOSEError && error.code === "ERR_JOSE_GENERIC")
    )
      throw new RequestError("暂时连不上 Google，请稍后再试。", 503);
    if (error instanceof errors.JOSEError) throw retry();
    throw error;
  }
}

export async function signIn(
  db: Database,
  clientId: string,
  key: string | null,
  credential: unknown,
  time: number,
) {
  const id = await googlePlayer(credential, clientId, key, time);
  const token = randomToken();
  await db.prepare("DELETE FROM google_sessions WHERE expires<=?").bind(time).run();
  const result = await db
    .prepare(
      "INSERT INTO google_sessions(digest,challenge,player,expires) VALUES(?,?,?,?) ON CONFLICT(challenge) DO NOTHING",
    )
    .bind(await digest(token), key, id, time + SESSION_SECONDS * 1000)
    .run();
  if (!result.meta.changes) throw retry();
  return { id, cookie: cookie(token, SESSION_SECONDS) };
}

export async function signOut(db: Database, key: string | null, time: number) {
  // 退出立即解除身份。短暂保留已用过的登录挑战，避免旧的登录结果再次生效。
  if (key)
    await db
      .prepare("UPDATE google_sessions SET player=NULL, expires=min(expires, ?) WHERE digest=?")
      .bind(time + (LOGIN_SECONDS + 20) * 1000, key)
      .run();
  return cookie("", 0);
}
