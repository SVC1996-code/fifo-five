import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtempDisposable, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { unzipSync } from "fflate";

async function withServer(cwd, windows, run) {
  const executable =
    windows && process.platform === "win32" ? join(cwd, "runtime/node.exe") : process.execPath;
  const env = { ...process.env, HOST: "127.0.0.1", PORT: "0" };
  delete env.NODE_PATH;
  delete env.FIVE_DB;
  if (windows) env.FIVE_DB = "存档/five.sqlite";
  const child = spawn(executable, ["server/start.mjs"], {
    cwd,
    env,
    windowsHide: true,
    stdio: ["ignore", "pipe", "inherit"],
  });
  const closed = once(child, "close");
  try {
    const [message] = await Promise.race([
      once(child.stdout, "data", { signal: AbortSignal.timeout(20000) }),
      closed.then(() => {
        throw Error("游戏未能启动");
      }),
    ]);
    const base = message.toString().match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
    assert(base, "没有收到本机棋盘地址");
    const home = await fetch(base, { signal: AbortSignal.timeout(10000) });
    assert.equal(home.status, 200);
    assert.match(await home.text(), /寿命五子棋/);
    await run(base);
  } finally {
    child.kill();
    await closed;
  }
}

// 在项目外解压并启动，避免借用开发目录的依赖或读写玩家的存档。
export async function checkPackage(archive, files, windows) {
  const temp = await mkdtempDisposable(join(tmpdir(), "fifo-five-"));
  try {
    const cwd = join(temp.path, "寿命五子棋");
    const entries = unzipSync(await readFile(archive));
    const expected = Object.keys(files).map((path) => "寿命五子棋/" + path);
    assert.deepEqual(
      Object.keys(entries)
        .filter((f) => !f.endsWith("/"))
        .sort(),
      expected.sort(),
    );
    for (const [path, data] of Object.entries(files)) {
      const content = entries["寿命五子棋/" + path];
      assert.equal(Buffer.compare(data, content), 0, path);
      const target = join(cwd, path);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, content);
    }
    if (windows) {
      assert.match(
        files["启动游戏.cmd"].toString(),
        /"runtime\\node\.exe" "server\\start\.mjs" --open/,
      );
      assert(files["licenses/node.txt"].length);
    }
    const name = "试棋小舟";
    let cookie = "";
    let game;
    async function request(base, action, data) {
      const res = await fetch(base + "api/" + action, {
        method: data ? "POST" : "GET",
        headers: { "content-type": "application/json", "x-five": "1", cookie },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(30000),
      });
      assert.equal(res.status, 200, action);
      cookie = res.headers.get("set-cookie")?.split(";")[0] ?? cookie;
      return res.json();
    }
    await withServer(cwd, windows, async (base) => {
      const { day } = await request(base, "register", { name, password: randomUUID() });
      const hall = await request(base, "start", {
        player: name,
        day,
        number: 1,
        difficulty: windows ? "困难" : "正常",
      });
      const { id } = hall.account.games[0];
      const moved = await request(base, "move", { id, ply: 0, cell: 14 });
      game = moved.account.games[0];
      assert.equal(game.moves.length, 2);
    });
    await withServer(cwd, windows, async (base) => {
      const { account } = await request(base, "hall");
      assert.equal(account.name, name);
      assert.deepEqual(account.games, [game]);
      const after = await request(base, "resign", { id: game.id, ply: 2 });
      assert.equal(after.leaders[0].name, name);
      assert.equal(after.leaders[0].points, 0);
      assert.equal(after.leaders[0].losses, 1);
    });
  } finally {
    await temp.remove();
  }
}
