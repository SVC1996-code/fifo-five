import { test, expect, type Page } from "@playwright/test";
import { puzzles } from "../../src/puzzles";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const cell = (page: Page, id: number) => page.locator(".cell").nth(id);

test("首页只选模式，进入练习默认人机，切换难度不影响排位", async ({ page }) => {
  for (const [width, height] of [
    [320, 640],
    [375, 780],
    [768, 1024],
    [1366, 768],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "寿命五子棋" })).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "选择模式" }).getByRole("button"),
    ).toHaveCount(3);
    await expect(page.getByLabel("电脑难度")).toHaveCount(0);
    await expect(page.getByText("练习难度")).toHaveCount(0);
    await expect(button(page, "残局挑战")).toBeInViewport({ ratio: 0.95 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  await button(page, "练习模式").click();
  await expect(page.getByLabel("对战方式")).toHaveValue("人机");
  await expect(page.getByLabel("电脑难度")).toHaveValue("简单");
  await expect(page.getByLabel("电脑难度").locator("option")).toHaveText([
    "入门",
    "简单",
    "正常",
    "困难",
    "极难",
  ]);
  await page.getByLabel("电脑难度").selectOption("入门");
  await cell(page, 14).click();
  await expect(page.locator(".move-count")).toHaveText("第 2 手");
  await button(page, "首页").click();
  await button(page, "排位模式").click();
  await expect(page.getByRole("dialog")).toContainText("每日排位");
  await expect(page.getByRole("radio")).toHaveCount(2);
  await expect(page.getByRole("radio", { name: /正常/ })).toBeChecked();
  await page.keyboard.press("Escape");
  await button(page, "练习模式").click();
  await expect(page.getByLabel("电脑难度")).toHaveValue("入门");
  await expect(page.locator(".move-count")).toHaveText("第 2 手");
});

test("残局能提示、失败重来、选关、刷新续关，原练习棋盘保持原样", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/");
  await button(page, "练习模式").click();
  await page.getByLabel("对战方式").selectOption("同机双人");
  await cell(page, 12).click();
  const save = () => page.evaluate(() => localStorage.getItem("fifo-five.autosave.v1"));
  const original = await save();
  await button(page, "首页").click();
  await button(page, "残局挑战").click();
  await expect(page.getByText("两岸皆通")).toBeVisible();
  await cell(page, 0).click();
  await expect(page.getByText("再想一步")).toBeVisible();
  await button(page, "带提示重试").click();
  await expect(page.getByText(puzzles[0].hint)).toBeVisible();
  await button(page, "标出落点").click();
  await expect(cell(page, 18)).toHaveClass(/highlight/);
  await cell(page, 23).click();
  await expect(page.getByText("过关了")).toBeVisible();
  await button(page, "下一关").click();
  await expect(page.getByText("斜桥断处")).toBeVisible();
  await page.reload();
  await expect(page.getByText("已过 1 / 36 关")).toBeVisible();
  await button(page, "选关").click();
  await button(page, "简单").click();
  await page.getByRole("button", { name: /顾此失彼/ }).click();
  await cell(page, 21).click();
  await button(page, "重来").click();
  await page.waitForTimeout(630);
  await expect(page.locator(".cell > .stone")).toHaveCount(6);
  await button(page, "首页").click();
  await page.reload();
  await expect(button(page, "残局挑战")).toContainText("已过 1 / 36 关");
  await button(page, "残局挑战").click();
  await expect(page.getByText("顾此失彼")).toBeVisible();
  expect(await save()).toBe(original);
  await page.goBack();
  await button(page, "练习模式").click();
  await expect(page.getByLabel("对战方式")).toHaveValue("同机双人");
  await expect(cell(page, 12)).toHaveClass(/\bX\b/);
  expect(await save()).toBe(original);
});

test("从入门到极难三十六关可逐一通过，每一步都有对应落点，残局不写入排位", async ({ page }) => {
  test.setTimeout(210000);
  const submissions: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/") && r.method() === "POST") submissions.push(r.url());
  });
  await page.goto("/");
  await button(page, "残局挑战").click();
  for (const [i, puzzle] of puzzles.entries()) {
    await expect(page.getByRole("heading", { name: puzzle.title })).toBeVisible();
    await expect(page.locator(".cell > .stone")).toHaveCount(puzzle.moves.length);
    for (const [ply, move] of puzzle.variations[0].entries()) {
      if (ply % 2) {
        await expect(cell(page, move)).toHaveClass(/\bO\b/);
        continue;
      }
      await cell(page, move).click();
      await expect(cell(page, move)).toHaveClass(/\bX\b/);
    }
    await expect(page.getByText(puzzle.explanation)).toBeVisible();
    await expect(page.getByText("已过 " + (i + 1) + " / 36 关")).toBeVisible();
    if (i !== puzzles.length - 1) await button(page, "下一关").click();
  }
  await expect(page.getByText("36 关全部解开了")).toBeVisible();
  await button(page, "首页").click();
  await page.reload();
  await expect(button(page, "残局挑战")).toContainText("全部通关");
  expect(submissions).toHaveLength(0);
});

test("直达旧版残局时，即便浏览器不允许存档也能正常挑战", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw Error("禁用存储");
      },
    }),
  );
  await page.goto("/#puzzle/before-the-storm");
  await expect(page.getByText("未雨绸缪")).toBeVisible();
  for (const move of [21, 1, 3]) {
    await expect(cell(page, move)).toHaveAttribute("aria-disabled", "false");
    await cell(page, move).click();
  }
  await expect(page.getByText("过关了")).toBeVisible();
  await expect(page.getByText(/无法保存进度/)).toBeVisible();
});

test("旧版通关接到第 13 关，选难度、退回错着和分段提示都能用", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 780 });
  await page.addInitScript(
    (ids) => {
      if (!localStorage.getItem("fifo-five.puzzles.v1"))
        localStorage.setItem(
          "fifo-five.puzzles.v1",
          JSON.stringify({ solved: ids, current: ids.at(-1) }),
        );
    },
    puzzles.slice(0, 12).map((p) => p.id),
  );
  await page.goto("/");
  await expect(button(page, "残局挑战")).toContainText("已过 12 / 36 关");
  await button(page, "残局挑战").click();
  await expect(page.getByText("第 13 关 · 正常")).toBeVisible();
  await button(page, "选关").click();
  await button(page, "简单").click();
  await page.getByRole("button", { name: /未雨绸缪/ }).click();
  await button(page, "首页").click();
  await page.reload();
  await button(page, "残局挑战").click();
  await expect(page.getByText("第 12 关 · 简单")).toBeVisible();
  await button(page, "选关").click();
  const dialog = page.getByRole("dialog");
  await expect(button(page, "简单")).toHaveAttribute("aria-pressed", "true");
  await expect(dialog).toContainText("已过 8 / 8");
  await expect(dialog.getByRole("button", { name: /已过关/ })).toHaveCount(8);
  await button(page, "极难").click();
  await dialog.getByRole("button", { name: /双斜决胜/ }).click();
  await expect(page.getByText("第 36 关 · 极难")).toBeVisible();
  await expect(page.getByText("你执黑棋，五步内连五")).toBeVisible();
  const last = puzzles.at(-1)!;
  const [black, white, next] = last.variations[0];
  await cell(page, black).click();
  await expect(page.getByText("还可以下 4 步")).toBeVisible();
  await expect(cell(page, white)).toHaveClass(/\bO\b/);
  await cell(page, 0).click();
  await button(page, "退回上一步").click();
  await expect(page.getByText("还可以下 4 步")).toBeVisible();
  await expect(cell(page, black)).toHaveClass(/\bX\b/);
  await button(page, "看提示").click();
  await expect(page.getByText(last.followUps![0])).toBeVisible();
  await expect(page.locator(".cell.highlight")).toHaveCount(0);
  await button(page, "标出落点").click();
  await expect(cell(page, next)).toHaveClass(/highlight/);
  await button(page, "重来").click();
  await expect(page.locator(".cell.highlight")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("已过 12 / 36 关")).toBeVisible();
  await expect(page.getByText("第 36 关 · 极难")).toBeVisible();
});

test("同一道题重来时，白棋换一头封，提示也会跟着换", async ({ page }) => {
  const puzzle = puzzles[13];
  await page.goto("/#puzzle/" + puzzle.id);
  for (const [index, line] of puzzle.variations.entries()) {
    if (index) await button(page, "重来").click();
    await cell(page, line[0]).click();
    await expect(page.getByText("还可以下 2 步")).toBeVisible();
    await expect(cell(page, line[1])).toHaveClass(/\bO\b/);
    await button(page, "看提示").click();
    await button(page, "标出落点").click();
    await expect(cell(page, line[2])).toHaveClass(/highlight/);
  }
});

test("玩法说明在电脑并排、手机单栏，都能在图上落子，选关和榜单不横向溢出", async ({ page }) => {
  test.setTimeout(60000);
  await page.goto("/");
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [850, 780],
    [768, 1024],
    [390, 844],
    [320, 640],
  ]) {
    await page.setViewportSize({ width, height });
    await button(page, "玩法说明").click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const layout = await dialog.evaluate((d) => {
      const a = d.querySelector(".basics")!.getBoundingClientRect();
      const b = d.querySelector(".example")!.getBoundingClientRect();
      return {
        w: d.clientWidth,
        x: d.scrollWidth > d.clientWidth,
        y: d.scrollHeight > d.clientHeight,
        along: b.left > a.right,
        below: b.top >= a.bottom,
      };
    });
    expect(layout.x).toBe(false);
    if (width >= 840) {
      expect(layout.w).toBeGreaterThan(740);
      expect(layout.along).toBe(true);
      expect(layout.y).toBe(false);
    } else expect(layout.below).toBe(true);
    await button(page, "在右边落一枚黑棋").click();
    await expect(dialog).toContainText("只剩四连");
    await page.keyboard.press("Escape");
    await button(page, "残局挑战").click();
    await button(page, "选关").click();
    await button(page, "极难").click();
    await expect(dialog.getByRole("button", { name: /双斜决胜/ })).toBeInViewport();
    await expect(dialog.getByRole("region", { name: "极难残局" }).getByRole("button")).toHaveCount(
      8,
    );
    const picker = await dialog.evaluate((d) => {
      const [first, second, third] = d.querySelectorAll("section button");
      const levels = d.querySelector(".puzzle-levels")!.getBoundingClientRect();
      return {
        width: d.scrollWidth <= d.clientWidth,
        above: levels.bottom <= first.getBoundingClientRect().top,
        columns:
          first.getBoundingClientRect().top === second.getBoundingClientRect().top &&
          third.getBoundingClientRect().top > first.getBoundingClientRect().top,
      };
    });
    expect(picker).toEqual({ width: true, above: true, columns: true });
    await page.keyboard.press("Escape");
    await button(page, "首页").click();
    await button(page, "排行榜").click();
    await expect(dialog.getByRole("table")).toBeVisible();
    expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
    await page.keyboard.press("Escape");
  }
});
