import assert from "node:assert/strict";
import { log } from "node:console";
import { readFileSync, readdirSync } from "node:fs";
import process from "node:process";
import { chromium, expect } from "@playwright/test";
import { preview } from "vite";

// 在和线上相同的子目录里检查静态版，不启动账号服务。
const remote = process.argv[2];
const server = remote
  ? null
  : await preview({
      configFile: false,
      base: "/fifo-five/",
      preview: { host: "127.0.0.1", port: 0 },
    });
const base = remote ?? server.resolvedUrls.local[0];
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 780 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (request.url().includes("/api/")) errors.push(request.url());
  });
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(response.url());
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.goto(base);
  await expect(button("登录 / 注册")).toBeVisible();
  const online = "https://fifo-five.publicode64.chatgpt.site";
  for (const [name, sheet] of [
    ["排位模式", "rank"],
    ["排行榜", "ranks"],
    ["登录 / 注册", "account"],
  ]) {
    const dest = online + "/?open=" + sheet;
    await page.route(dest, (route) =>
      route.fulfill({ contentType: "text/html", body: "<p>已进入在线版</p>" }),
    );
    await button(name).click();
    await expect(page).toHaveURL(dest);
    await page.goto(base);
  }
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /\/cover\.jpg$/,
  );
  const cover = await page.request.get(base + "cover.jpg");
  assert.equal(cover.headers()["content-type"], "image/jpeg");
  assert((await cover.body()).equals(readFileSync("public/cover.jpg")));
  await page.getByRole("link", { name: "隐私说明" }).click();
  await expect(page.getByRole("heading", { name: "隐私说明" })).toBeVisible();
  await page.getByRole("link", { name: /返回游戏/ }).click();
  await button("残局挑战").click();
  await page.locator(".cell").nth(18).click();
  await expect(button("下一关")).toBeVisible();
  await button("首页").click();
  await expect(button("残局挑战")).toContainText("已过 1 / 36 关");
  await button("残局挑战").click();
  await button("选关").click();
  await button("极难").click();
  await page.getByRole("button", { name: /双斜决胜/ }).click();
  await expect(page.getByText("第 36 关 · 极难")).toBeVisible();
  await button("首页").click();
  await button("练习模式").click();
  await expect(page.getByLabel("电脑难度")).toHaveValue("简单");
  await button("看提示").click();
  await button("标出落点").click();
  await expect(page.locator(".cell.highlight")).toHaveCount(1);
  await page.locator(".cell").nth(14).click();
  await expect(page.locator(".move-count")).toHaveText("第 2 手", { timeout: 15000 });
  assert(
    await page.locator("html").evaluate((element) => element.scrollWidth <= element.clientWidth),
  );
  for (const file of readdirSync("docs/records").filter((name) => name.endsWith(".json"))) {
    const record = JSON.parse(readFileSync("docs/records/" + file, "utf8"));
    await page.goto(base + "?example=" + file.slice(0, -5));
    await page.getByRole("dialog").getByRole("button", { name: "试走例局", exact: true }).click();
    await expect(page.locator(".move-count")).toHaveText(`第 ${record.moves.length} 手`);
    await expect(page.getByLabel("对战方式")).toHaveValue("同机双人");
  }
  assert.deepEqual(errors, []);
  log(`${base} 分享封面、练习、例局、残局和在线排位入口均已检查。`);
} finally {
  await browser.close();
  await server?.close();
}
