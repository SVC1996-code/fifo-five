import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { log } from "node:console";
import { createHash } from "node:crypto";
import { appendFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import process from "node:process";
import { unzipSync, zipSync } from "fflate";
import { buildBundle } from "./bundle.mjs";
import { checkPackage } from "./check-package.mjs";
import { version } from "./release.mjs";

// 固定官方 Windows x64 版本和完整压缩包的 SHA-256，更新时一起核对。
const runtimeVersion = "v24.24.0";
const node = `node-${runtimeVersion}-win-x64`;
const checksum = "97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc";
async function runtime() {
  const cache = `.cache/${node}.zip`;
  let downloaded = false;
  let data;
  try {
    data = await readFile(cache);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    const response = await fetch(`https://nodejs.org/dist/${runtimeVersion}/${node}.zip`, {
      signal: AbortSignal.timeout(120000),
    });
    if (!response.ok) throw Error(`下载运行环境失败（${response.status}）`, { cause: error });
    data = Buffer.from(await response.arrayBuffer());
    downloaded = true;
  }
  if (createHash("sha256").update(data).digest("hex") !== checksum) {
    throw Error(`运行环境校验失败，已停止打包。请核对 ${cache} 和 Node.js 官方校验值。`);
  }
  if (downloaded) {
    await mkdir(".cache", { recursive: true });
    await writeFile(cache, data);
  }
  const files = unzipSync(data, {
    filter: ({ name }) => [node + "/node.exe", node + "/LICENSE"].includes(name),
  });
  return {
    "runtime/node.exe": files[node + "/node.exe"],
    "licenses/node.txt": files[node + "/LICENSE"],
    "启动游戏.cmd": await readFile("scripts/start-windows.cmd"),
  };
}

const root = await buildBundle();
const output = join(root, "downloads");
await mkdir(output);
const common = {};
for (const dir of ["dist", "server", "licenses"]) {
  for (const file of await readdir(join(root, dir), { recursive: true, withFileTypes: true })) {
    if (file.isDirectory()) continue;
    const path = join(file.parentPath, file.name);
    const name = relative(root, path).split(sep).join("/");
    assert(file.isFile() && !/(^|\/)\.|sqlite|存档|node_modules/i.test(name), name);
    common[name] = await readFile(path);
  }
}
const guide = await readFile("scripts/guide.txt", "utf8");
for (const kind of ["portable", "windows-x64"]) {
  const windows = kind === "windows-x64";
  const intro = windows
    ? "解压整个压缩包，双击「启动游戏」。玩的时候留着启动窗口，下完关掉就行。\n如果浏览器没有自动打开，请打开下面的网址。\nhttp://127.0.0.1:5173/\n\n更新前先关掉游戏，留好文件夹里的「存档」。"
    : "先安装 Node.js 24，在解压后的「寿命五子棋」文件夹里打开终端，运行以下命令。\n\nnode server/start.mjs\n\n在浏览器里打开下面的网址。\nhttp://127.0.0.1:5173/\n结束时按 Ctrl+C。\n换电脑前先关闭游戏，记得带上隐藏的 .game-data 文件夹。";
  const text = `\uFEFF寿命五子棋  ·  ${version}\n\n${intro}\n\n${guide}`.replace(/\r?\n/g, "\r\n");
  const files = { ...common, ...(windows ? await runtime() : {}), "先读我.txt": Buffer.from(text) };
  const archive = join(output, `fifo-five-${kind}.zip`);
  await writeFile(archive, zipSync({ 寿命五子棋: files }, { level: 6 }));
  await checkPackage(archive, files, windows);
  log(`已验证 ${archive}`);
}
if (process.env.GITHUB_OUTPUT) {
  await appendFile(
    process.env.GITHUB_OUTPUT,
    `dir=${relative(process.cwd(), output).split(sep).join("/")}\n`,
  );
}
