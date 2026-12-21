import { log } from "node:console";
import { copyFile, mkdir, mkdtemp } from "node:fs/promises";
import { join, resolve } from "node:path";
import { build } from "vite";

// 每次都新建目录，避免带入旧存档。只复制游戏需要的公开文件。
export async function buildBundle() {
  await mkdir(".release-tools", { recursive: true });
  const root = await mkdtemp(resolve(".release-tools", "bundle-"));
  await build({
    define: {
      "import.meta.env.VITE_PUBLIC_SITE": JSON.stringify(""),
      "import.meta.env.VITE_HOSTED": JSON.stringify("false"),
    },
    build: { outDir: join(root, "dist"), copyPublicDir: false },
  });
  await mkdir(join(root, "dist/fonts"), { recursive: true });
  for (const name of ["fonts/title.ttf", "fonts/OFL.txt", "play.jpg"]) {
    await copyFile(join("public", name), join(root, "dist", name));
  }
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
  return root;
}

if (import.meta.main) log(await buildBundle());
