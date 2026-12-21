import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { log } from "node:console";
import { readFileSync, readdirSync } from "node:fs";
import process from "node:process";
import { URL } from "node:url";
import { chromium, expect } from "@playwright/test";
import { build } from "vite";
import react from "@vitejs/plugin-react";

const old = "https://svc1996-code.github.io/fifo-five/";
const game = "https://fifo-five.publicode64.chatgpt.site/";
const live = process.argv.includes("--live");
const practice = "fifo-five.autosave.v1";
const puzzles = "fifo-five.puzzles.v1";
const archive = "fifo-five.previous-game.v1";
const record = JSON.parse(readFileSync("docs/records/age-a.json", "utf8"));
const save = (...moves) =>
  JSON.stringify({
    saveVersion: 1,
    record: { ...record, moves },
    settings: { mode: "同机双人", human: "X", difficulty: "简单", age: true },
  });
const first = "both-ends",
  second = "broken-bridge";
const legacy = {
  [practice]: save(0, 1, 2),
  [puzzles]: JSON.stringify({ current: second, solved: [first] }),
  unrelated: "不得复制",
};
const latest = {
  [practice]: save(7, 8),
  [puzzles]: JSON.stringify({ current: "borrowed-path", solved: [second] }),
};
const errors = [];
const allowed = [
  "404.html",
  "cover.jpg",
  "index.html",
  "play.jpg",
  "privacy.html",
  "transfer.html",
];
const files = new Map();
if (!live) {
  assert.deepEqual(readdirSync("dist/pages").sort(), allowed);
  const client = await build({
    configFile: false,
    plugins: [react()],
    base: "/",
    define: { "import.meta.env.VITE_HOSTED": JSON.stringify("true") },
    build: { write: false, copyPublicDir: false },
    logLevel: "error",
  });
  for (const file of client.output) {
    const ext = file.fileName.split(".").pop();
    files.set(game + file.fileName, {
      body: Buffer.from(file.type === "chunk" ? file.code : file.source),
      contentType: {
        html: "text/html; charset=utf-8",
        js: "text/javascript",
        css: "text/css",
        webp: "image/webp",
        svg: "image/svg+xml",
      }[ext],
    });
  }
  files.set(game, files.get(game + "index.html"));
  for (const path of ["cover.jpg", "privacy.html", "fonts/title.ttf"])
    files.set(game + path, { path: "public/" + path });
}

// 在同一浏览器用两个真实域名模拟两处独立存档。日常检查无需外网或账号。
async function localRoute(route) {
  const url = new URL(route.request().url());
  const path = url.origin + url.pathname;
  if (path.startsWith(old)) {
    const file = path.slice(old.length) || "index.html";
    assert(allowed.includes(file), file);
    return route.fulfill({ path: "dist/pages/" + file });
  }
  if (path === game + "api/hall")
    return route.fulfill({
      json: { day: "2026-12-21", signedIn: false, account: null, leaders: [] },
    });
  if (path === "https://accounts.google.com/gsi/client") {
    return route.fulfill({ contentType: "text/javascript", body: "/* 本地测试不连接登录服务 */" });
  }
  if (files.has(path))
    return route.fulfill({
      ...files.get(path),
      headers: { "Cross-Origin-Opener-Policy": "same-origin-allow-popups" },
    });
  errors.push("意外请求 " + path);
  return route.abort();
}
const browser = await chromium.launch();
async function openBrowser(previous = {}, current = {}, width = 360) {
  const state = (url, values) => ({
    origin: new URL(url).origin,
    localStorage: Object.entries(values).map(([name, value]) => ({ name, value })),
  });
  const context = await browser.newContext({
    viewport: { width, height: width > 800 ? 840 : 780 },
    reducedMotion: "reduce",
    storageState: { cookies: [], origins: [state(old, previous), state(game, current)] },
  });
  context.setDefaultTimeout(live ? 35000 : 10000);
  if (!live) await context.route("**/*", localRoute);
  context.on("page", (p) => p.on("pageerror", (error) => errors.push(error.message)));
  context.on("response", (response) => {
    if (
      (response.url().startsWith(old) || response.url().startsWith(game)) &&
      response.status() >= 400
    )
      errors.push(
        "加载失败 " +
          response.status() +
          " " +
          new URL(response.url()).pathname.split("/").slice(0, 3).join("/"),
      );
  });
  context.on("request", (req) => {
    const url = req.url();
    if (
      url.startsWith(old) &&
      !["", ...allowed].includes(new URL(url).pathname.slice("/fifo-five/".length))
    )
      errors.push(url);
    // 线上托管平台有独立的浏览器验证请求。仍检查响应状态，游戏只允许初始化登录按钮。
    const platformCheck = live && url.startsWith(game + "cdn-cgi/challenge-platform/");
    if (
      req.method() === "POST" &&
      (url.startsWith(game) || url.startsWith(old)) &&
      !platformCheck &&
      url !== game + "api/google-options"
    )
      errors.push("意外提交 " + new URL(url).pathname);
    if (url.includes("autosave") || url.includes("solved") || url.includes("saveVersion"))
      errors.push("网址含有存档");
  });
  const page = await context.newPage();
  return {
    page,
    button: (name) => page.getByRole("button", { name, exact: true }),
    goto: (target) => page.goto(target, { waitUntil: "domcontentloaded" }),
    read: (key) => page.evaluate((k) => globalThis.localStorage.getItem(k), key),
    close: () => context.close(),
  };
}

async function fits(page) {
  assert(
    await page
      .locator("html, dialog[open]")
      .evaluateAll((els) => els.every((el) => el.scrollWidth <= el.clientWidth)),
  );
}
async function capture(page, name) {
  if (process.argv.includes("--screenshots"))
    await page.screenshot({
      path: ".release-tools/unified-" + name + ".png",
      animations: "disabled",
    });
}
async function checkLinks() {
  const { page, button, goto, close } = await openBrowser();
  await goto(old + "?next=https%3A%2F%2Fexample.invalid%2F#other");
  await expect(button("登录 / 注册")).toBeVisible({ timeout: 30000 });
  await expect(page).toHaveURL(game);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    game + "cover.jpg",
  );
  for (const image of ["cover.jpg", "play.jpg"]) {
    const cover = await page.goto(old + image);
    assert.match(cover.headers()["content-type"], /^image\/jpeg/);
    assert((await cover.body()).equals(readFileSync("public/" + image)));
  }
  await goto(old + "privacy.html");
  await expect(page).toHaveURL(game + "privacy.html");
  await expect(page.getByRole("heading", { name: "隐私说明" })).toBeVisible();
  await page.getByRole("link", { name: /返回游戏/ }).click();
  await page.getByRole("link", { name: "隐私说明" }).click();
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
  await goto(old + "#puzzle/borrowed-path");
  await expect(page.getByRole("heading", { name: "借道而行" })).toBeVisible();
  await expect(page).toHaveURL(game + "#puzzle/borrowed-path");
  await goto(old + "#practice");
  await expect(page.getByLabel("电脑难度")).toHaveValue("简单");
  await expect(page).toHaveURL(game + "#practice");
  await button("看提示").click();
  await button("标出落点").click();
  await expect(page.locator(".cell.highlight")).toHaveCount(1);
  await page.locator(".cell").nth(14).click();
  await expect(page.locator(".move-count")).toHaveText("第 2 手", { timeout: 15000 });
  await fits(page);
  for (const file of readdirSync("docs/records").filter((name) => name.endsWith(".json"))) {
    const sample = JSON.parse(readFileSync("docs/records/" + file, "utf8"));
    await goto(old + "?example=" + file.slice(0, -5));
    await page.getByRole("dialog").getByRole("button", { name: "试走例局", exact: true }).click();
    await expect(page.locator(".move-count")).toHaveText(`第 ${sample.moves.length} 手`);
    await expect(page.getByLabel("对战方式")).toHaveValue("同机双人");
  }
  for (const [sheet, title] of [
    ["rank&level=hard", "每日排位"],
    ["ranks", "今日排行榜"],
    ["account", "登录"],
  ]) {
    await goto(old + "?open=" + sheet);
    await expect(page.getByRole("dialog", { name: title })).toBeVisible({ timeout: 15000 });
    if (title === "每日排位") await expect(page.locator('input[value="困难"]')).toBeChecked();
    if (title === "登录") await expect(page.getByRole("dialog")).toContainText("Google");
    await expect(page).toHaveURL(game);
  }
  await close();
  log("首页、隐私、封面、练习、36 关选关、6 盘例局和排位入口通过。");
}

async function checkProgress(both) {
  const { page, button, goto, read, close } = await openBrowser(
    legacy,
    both ? latest : {},
    both ? 1366 : 360,
  );
  await goto(old + "#practice");
  await expect(button("带上旧进度")).toBeVisible({ timeout: 25000 });
  await expect(page).toHaveURL(game + "#practice");
  await fits(page);
  await capture(page, both ? "desktop" : "mobile");
  await button("带上旧进度").click();
  await expect(button("进入游戏")).toBeVisible({ timeout: 18000 });
  await expect(page.getByRole("dialog")).toContainText(
    both ? "合并后已解开 2 道" : "合并后已解开 1 道",
  );
  assert.equal(await read("unrelated"), null);
  await capture(page, both ? "merged" : "restored");
  await button("进入游戏").click();
  await expect(page.locator(".move-count")).toHaveText(both ? "第 2 手" : "第 3 手");
  assert.deepEqual(JSON.parse(await read(practice)).record.moves, both ? [7, 8] : [0, 1, 2]);
  if (both) {
    assert.deepEqual(JSON.parse(await read(archive)).record.moves, [0, 1, 2]);
    await button("棋谱").click();
    await button("打开旧棋局").click();
    await expect(button("先导出当前棋谱")).toBeVisible();
    await button("保留当前对局").click();
    await expect(page.locator(".move-count")).toHaveText("第 2 手");
    await button("棋谱").click();
    await button("打开旧棋局").click();
    await button("确认导入").click();
    await expect(page.locator(".move-count")).toHaveText("第 3 手");
  }
  await goto(old);
  await expect(button("残局挑战")).toContainText(both ? "已过 2 / 36 关" : "已过 1 / 36 关");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const origins = (await page.context().storageState()).origins;
  const original = origins.find((o) => o.origin === new URL(old).origin);
  assert.deepEqual(Object.fromEntries(original.localStorage.map((i) => [i.name, i.value])), legacy);
  await close();
  log(
    both
      ? "两边棋局分别保留、切换确认和过关合并通过。"
      : "旧练习续局、保留旧记录和不重复弹窗通过。",
  );
}
async function checkFileAndSkip() {
  const { page, button, goto, read, close } = await openBrowser(legacy);
  await goto(old);
  await button("先玩游戏").click();
  await goto(old);
  await expect(button("练习模式")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  assert.equal(await read(practice), null);
  await button("练习模式").click();
  await button("棋谱").click();
  await page.getByRole("link", { name: "找回旧进度" }).click();
  await expect(button("带上旧进度")).toBeVisible();
  await expect(page).toHaveURL(game + "#practice");
  await page.evaluate(() => {
    globalThis.open = () => null;
  });
  await button("带上旧进度").click();
  await expect(page.getByRole("alert")).toContainText("允许打开旧网址");
  await fits(page);
  await capture(page, "file");
  const next = page.context().waitForEvent("page");
  await page.getByRole("link", { name: "原网址保存进度文件" }).click();
  const helper = await next;
  const downloaded = helper.waitForEvent("download");
  await helper.getByRole("button", { name: "保存进度文件" }).click();
  const file = await (await downloaded).path();
  const payload = JSON.parse(readFileSync(file, "utf8"));
  assert.deepEqual(payload, {
    type: "fifo-five.transfer.v1",
    practice: legacy[practice],
    puzzles: legacy[puzzles],
  });
  await page.getByLabel("选择旧进度文件").setInputFiles(file);
  await button("进入游戏").click();
  await expect(page.locator(".move-count")).toHaveText("第 3 手");
  await button("首页").click();
  await expect(button("残局挑战")).toContainText("已过 1 / 36 关");
  assert.deepEqual(JSON.parse(await read(practice)).record.moves, [0, 1, 2]);
  await close();
  log("跳过、重新取回、拦截弹窗以及实际文件导出和导入通过。");
}
async function checkStorageDisabled() {
  const { page, button, goto, close } = await openBrowser();
  await page.addInitScript(() =>
    Object.defineProperty(globalThis, "localStorage", {
      get() {
        throw Error("禁止本地存储");
      },
    }),
  );
  await goto(old);
  await expect(button("练习模式")).toBeVisible();
  await expect(page).toHaveURL(game);
  await close();
  log("禁止保存进度时也可进入游戏。");
}
try {
  await checkLinks();
  await checkProgress(false);
  await checkProgress(true);
  await checkFileAndSkip();
  await checkStorageDisabled();
  assert.deepEqual(errors, []);
  log(live ? "线上旧书签和进度导入检查通过。" : "旧书签和进度导入检查通过。");
} finally {
  await browser.close();
}
