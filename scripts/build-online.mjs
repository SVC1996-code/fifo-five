import { build } from "vite";
import react from "@vitejs/plugin-react";
import { copyFile, cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { Buffer } from "node:buffer";
import { extname } from "node:path";
import { strict as assert } from "node:assert";

// 仅在单独的网站目录构建，浏览器资源与服务一起发布。
const manifest = JSON.parse(await readFile(".openai/hosting.json", "utf8"));
assert(manifest.project_id && manifest.d1 === "DB" && !manifest.static);
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
  ".jpg": "image/jpeg",
};
const assets = {};
function embed(file, data) {
  const type = mime[extname(file)];
  assert(type, "无法识别的资源类型 " + file);
  assets["/" + file] = [type, Buffer.from(data).toString("base64")];
}
const client = await build({
  configFile: false,
  plugins: [react()],
  base: "/",
  define: {
    "import.meta.env.VITE_HOSTED": JSON.stringify("true"),
    "import.meta.env.VITE_PUBLIC_SITE": JSON.stringify(""),
  },
  build: { write: false, copyPublicDir: false },
});
for (const file of client.output)
  embed(file.fileName, file.type === "chunk" ? file.code : file.source);
for (const file of ["fonts/title.ttf", "fonts/OFL.txt", "cover.jpg", "privacy.html"])
  embed(file, await readFile("public/" + file));
assert(assets["/index.html"]);
for (const worker of ["search", "hint"])
  assert(
    Object.keys(assets).some((k) => k.includes("/" + worker + "-")),
    "缺少棋局资源 " + worker,
  );
const worker = await build({
  configFile: false,
  publicDir: false,
  ssr: { noExternal: ["jose"] },
  build: {
    ssr: "server/site.ts",
    target: "es2022",
    write: false,
    minify: true,
    rolldownOptions: { output: { format: "es", entryFileNames: "index.js" } },
  },
});
assert.equal(worker.output.length, 1);
const [entry] = worker.output;
assert.equal(entry.type, "chunk");
assert.equal(entry.imports.length, 0);
await mkdir("dist/server", { recursive: true });
await mkdir("dist/.openai", { recursive: true });
await writeFile(
  "dist/server/index.js",
  "const SITE_ASSETS=" + JSON.stringify(assets) + ";\n" + entry.code,
);
await copyFile(".openai/hosting.json", "dist/.openai/hosting.json");
await cp("drizzle", "dist/.openai/drizzle", { recursive: true });
const { default: site } = await import("../dist/server/index.js");
for (const path of ["/", ...Object.keys(assets)]) {
  const result = await site.fetch(new Request("https://game.test" + path), {});
  assert.equal(result.status, 200);
  assert((await result.arrayBuffer()).byteLength > 0);
}
