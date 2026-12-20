import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { RequestError } from "./store.ts";

export interface PlayerAccount {
  id: number;
  name: string;
}
interface Credentials extends PlayerAccount {
  password_hash: string;
}
export const SESSION_SECONDS = 7 * 24 * 60 * 60;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const random = () => randomBytes(32).toString("hex");

function validPassword(raw: unknown): string {
  if (
    typeof raw !== "string" ||
    raw.trim().length === 0 ||
    [...raw].length < 8 ||
    [...raw].length > 64
  )
    throw new RequestError("密码要有 8 到 64 个字符，不能全是空格。");
  return raw;
}
function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}
async function hash(password: string) {
  const salt = random();
  return `s1:${salt}:${(await derive(password, salt)).toString("hex")}`;
}
async function valid(password: string, encoded?: string) {
  const [, salt, expected] = encoded?.split(":") ?? [];
  const candidate = await derive(password, salt ?? random());
  return !!expected && timingSafeEqual(candidate, Buffer.from(expected, "hex"));
}

export class Accounts {
  constructor(
    private db: DatabaseSync,
    private now: () => number,
  ) {}
  get(token: string): PlayerAccount | null {
    if (!token) return null;
    return (
      (this.db
        .prepare(
          `SELECT p.id,p.name FROM players p JOIN sessions s ON p.id=s.player
      WHERE s.digest=? AND s.expires>?`,
        )
        .get(digest(token), this.now()) as unknown as PlayerAccount) ?? null
    );
  }
  require(token: string) {
    const player = this.get(token);
    if (!player) throw new RequestError("请先登录，再继续。", 401);
    return player;
  }
  confirm(token: string, expectedName: unknown) {
    const player = this.require(token);
    if (player.name !== expectedName)
      throw new RequestError("登录账号已切换，请确认棋名后再试。", 409);
    return player;
  }
  revoke(token: string) {
    if (token) this.db.prepare("DELETE FROM sessions WHERE digest=?").run(digest(token));
  }
  private issue(player: number, oldToken: string) {
    const token = random();
    this.revoke(oldToken);
    this.db.prepare("DELETE FROM sessions WHERE expires<=?").run(this.now());
    this.db
      .prepare("INSERT INTO sessions (digest,player,expires) VALUES (?,?,?)")
      .run(digest(token), player, this.now() + SESSION_SECONDS * 1000);
    return token;
  }
  async enter(register: boolean, nameInput: unknown, pass: unknown, oldToken: string) {
    const name = typeof nameInput === "string" ? nameInput.trim().normalize("NFKC") : "";
    if (!/^[\p{Script=Han}a-zA-Z0-9_]{2,12}$/u.test(name))
      throw new RequestError("棋名用 2 到 12 个字，可以有汉字、字母、数字或下划线。");
    const password = validPassword(pass);
    if (register) {
      const key = await hash(password);
      const result = this.db
        .prepare(
          "INSERT INTO players (name,password_hash) VALUES (?,?) ON CONFLICT(name) DO NOTHING",
        )
        .run(name, key);
      if (result.changes === 0) throw new RequestError("这个棋名已有人使用，换一个试试。", 409);
      return this.issue(Number(result.lastInsertRowid), oldToken);
    }
    const player = this.db.prepare("SELECT * FROM players WHERE name=?").get(name) as unknown as
      Credentials | undefined;
    const matches = await valid(password, player?.password_hash);
    if (
      !matches ||
      !player ||
      !this.db
        .prepare("SELECT 1 FROM players WHERE id=? AND password_hash=?")
        .get(player.id, player.password_hash)
    )
      throw new RequestError("棋名或密码有误，请检查后再试。", 401);
    return this.issue(player.id, oldToken);
  }
  async change(token: string, current: unknown, next: unknown) {
    const { id } = this.require(token);
    const oldPass = validPassword(current),
      newPass = validPassword(next);
    const oldHash = this.db.prepare("SELECT password_hash FROM players WHERE id=?").get(id)!
      .password_hash as string;
    if (!(await valid(oldPass, oldHash))) throw new RequestError("原密码不对，请再试一次。");
    if (oldPass === newPass) throw new RequestError("新密码要和原密码不同。");
    const newHash = await hash(newPass);
    if (this.require(token).id !== id) throw new RequestError("请重新登录。", 401);
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = this.db
        .prepare("UPDATE players SET password_hash=? WHERE id=? AND password_hash=?")
        .run(newHash, id, oldHash);
      if (!result.changes) throw new RequestError("密码已变更，请重新登录。", 401);
      this.db.prepare("DELETE FROM sessions WHERE player=?").run(id);
      const newToken = this.issue(id, token);
      this.db.exec("COMMIT");
      return newToken;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
}
