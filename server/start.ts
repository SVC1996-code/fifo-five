import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { extname, relative, resolve, sep } from "node:path";
import { createApi } from "./api.ts";

const root = resolve("dist");
if (!existsSync(resolve(root, "index.html"))) {
  console.error("还没有打包网页。请先运行 npm run build，再运行 npm start。");
  process.exit(1);
}
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
};
const assets = new Map<string, { data: Buffer; type: string }>();
for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const file = resolve(entry.parentPath, entry.name);
  const name = relative(root, file).split(sep).join("/");
  const type = types[extname(name)];
  if (type) assets.set("/" + name, { data: readFileSync(file), type });
}
const api = createApi();
const server = createServer((req, res) => {
  if (req.url?.startsWith("/api/")) {
    void api.handle(req, res);
    return;
  }
  const path = req.url?.split("?")[0];
  const asset = assets.get(path === "/" ? "/index.html" : (path ?? ""));
  if (!asset || (req.method !== "GET" && req.method !== "HEAD")) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("找不到这个页面。");
    return;
  }
  res.writeHead(200, {
    "Content-Type": asset.type,
    "Content-Length": asset.data.length,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
    "Content-Security-Policy":
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'self'",
  });
  res.end(asset.data);
});
server.on("close", api.close);
const port = Number(process.env.PORT ?? 5173);
const host = process.env.HOST ?? "127.0.0.1";
server.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code === "EADDRINUSE") {
    console.error("这个地址已经有人在用了。请看看是不是已经开过游戏，或关掉旧窗口再试。");
  } else {
    console.error("游戏没有启动成功。请检查当前文件夹能否保存文件，再试一次。");
  }
  process.exitCode = 1;
});
server.listen(port, host, () => {
  const bound = server.address();
  const address = `http://${host}:${bound && typeof bound === "object" ? bound.port : port}/`;
  console.log(`寿命五子棋已启动，请打开 ${address}`);
  if (process.platform === "win32" && host === "127.0.0.1" && process.argv.includes("--open")) {
    execFile("explorer.exe", [address], () => {
      /* 也可以手动打开上方地址。 */
    });
  }
});
