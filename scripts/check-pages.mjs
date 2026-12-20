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
  await expect(button("如何排位")).toBeVisible();
  await expect(button("登录")).toHaveCount(0);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /\/cover\.jpg$/,
  );
  const cover = await page.request.get(base + "cover.jpg");
  assert.equal(cover.headers()["content-type"], "image/jpeg");
  assert((await cover.body()).equals(readFileSync("public/cover.jpg")));
  await button("如何排位").click();
  await expect(page.locator(".download-game")).toHaveAttribute(
    "href",
    /\/fifo-five-windows-x64\.zip$/,
  );
  await page.keyboard.press("Escape");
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
  log(`${base} 分享封面、练习、例局和下载入口均已检查。`);
} finally {
  await browser.close();
  await server?.close();
}
