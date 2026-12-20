import { DatabaseSync } from "node:sqlite";
import { dirname, resolve } from "node:path";
import { mkdirSync, chmodSync } from "node:fs";

export class RequestError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

export function openStore(filename = process.env.FIVE_DB || resolve(".game-data", "five.sqlite")) {
  if (filename !== ":memory:") mkdirSync(dirname(filename), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(filename);
  if (filename !== ":memory:" && process.platform !== "win32") chmodSync(filename, 0o600);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 3000;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY,
      name TEXT UNIQUE NOT NULL COLLATE NOCASE,
      password_hash TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS sessions (
      digest TEXT PRIMARY KEY,
      player INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
      expires INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS sessions_by_player ON sessions(player);
    CREATE INDEX IF NOT EXISTS sessions_by_time ON sessions(expires);
    CREATE TABLE IF NOT EXISTS games (
      id TEXT PRIMARY KEY,
      player INTEGER NOT NULL REFERENCES players(id),
      day TEXT NOT NULL,
      attempt INTEGER NOT NULL,
      difficulty TEXT NOT NULL CHECK (difficulty IN ('正常','困难')),
      moves TEXT NOT NULL,
      outcome TEXT CHECK (outcome IN ('win','draw','loss','resigned')),
      UNIQUE(player,day,attempt)
    ) STRICT;
    CREATE UNIQUE INDEX IF NOT EXISTS one_active ON games(player,day) WHERE outcome IS NULL;
    CREATE INDEX IF NOT EXISTS games_by_day ON games(day,player);
  `);
  if (
    !db
      .prepare("PRAGMA table_info(games)")
      .all()
      .some((c) => c.name === "difficulty")
  ) {
    db.exec(
      "ALTER TABLE games ADD COLUMN difficulty TEXT NOT NULL DEFAULT '正常' CHECK (difficulty IN ('正常','困难'))",
    );
  }
  return db;
}
