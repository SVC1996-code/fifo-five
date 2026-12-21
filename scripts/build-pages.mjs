import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";

// GitHub Pages 只发布旧链接所需的入口和存档交接页，不再发布第二份游戏。
const out = "dist/pages";
await mkdir(out, { recursive: true });
const page = await readFile("pages/index.html", "utf8");
await writeFile(out + "/index.html", page);
await writeFile(out + "/404.html", page);
const home = "https://fifo-five.publicode64.chatgpt.site/";
const privacy = page
  .replaceAll(home + '"', home + 'privacy.html"')
  .replace("打开游戏", "查看隐私说明");
await writeFile(out + "/privacy.html", privacy);
await copyFile("pages/transfer.html", out + "/transfer.html");
// 早期分享卡片用的是 play.jpg。保留两个图片地址，旧消息里的预览也能打开。
for (const image of ["cover.jpg", "play.jpg"]) await copyFile("public/" + image, out + "/" + image);
