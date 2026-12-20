import { log } from "node:console";
import { build } from "vite";
import { copyFile, mkdir, mkdtemp } from "node:fs/promises";
import { join, resolve } from "node:path";

// 每次只在新目录中打包，防止带上之前保存的账号或排位。
await mkdir(".release-tools", { recursive: true });
const root = await mkdtemp(resolve(".release-tools", "bundle-"));
await build({
  define: { "import.meta.env.VITE_PRACTICE_ONLY": JSON.stringify("false") },
  build: { outDir: join(root, "dist") },
});
await build({
  configFile: false,
  publicDir: false,
  build: {
    ssr: true,
    target: "node24",
    outDir: join(root, "server"),
    rolldownOptions: {
      input: { start: "server/start.ts", opponent: "server/rankWorker.ts" },
      output: {
        format: "esm",
        entryFileNames: "[name].mjs",
        chunkFileNames: "assets/[name]-[hash].mjs",
      },
    },
  },
});
await mkdir(join(root, "licenses"));
for (const name of ["react", "react-dom", "scheduler"]) {
  await copyFile(join("node_modules", name, "LICENSE"), join(root, "licenses", name + ".txt"));
}
log(root);
