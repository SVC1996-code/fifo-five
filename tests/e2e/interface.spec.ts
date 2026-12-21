import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { importRecord, replay } from "../../src/core";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const cell = (page: Page, idx: number) => page.locator(".cell").nth(idx);
test("缩放后棋子依旧是圆的，编号和裂纹不会改变落点或挤到坐标", async ({ page }) => {
  await page.goto("/#practice");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByLabel("对战方式").selectOption("同机双人");
  for (const n of [6, 9, 3]) {
    if (n === 9) {
      await button(page, "自定义规则").click();
      await page.getByLabel("棋盘边长").fill("9");
      await button(page, "按新规则开局").click();
      await button(page, "确认开局").click();
    } else if (n === 3) {
      await page.getByRole("button", { name: /迷你局/ }).click();
      await button(page, "确认开局").click();
    }
    for (const i of n === 3
      ? [0, 1, 5, 3, 7, 8]
      : [0, 1, n, 2, 2 * n + 3, n * 2 + 4, n * 2 + 2, 4, 6, n * 3, n * 4 + 4, n * 5 + 2].map(
          (p, i) => (i === 8 ? 5 : p),
        )) {
      await cell(page, i).click();
    }
    await page.mouse.move(0, 0);
    await expect(page.locator(".cell.expires")).toHaveCount(2);
    for (const [width, height] of [
      [320, 640],
      [375, 812],
      [768, 1024],
      [1024, 768],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      for (const show of [true, false]) {
        await page.getByLabel("显示编号").setChecked(show);
        const size = await page.evaluate(() => {
          const box = (selector: string) =>
            document.querySelector(selector)!.getBoundingClientRect();
          const piece = box(".cell > .stone"),
            point = box(".cell");
          return {
            overflow: document.documentElement.scrollWidth > innerWidth,
            ratio: piece.width / piece.height,
            coverage: piece.width / point.width,
            top: piece.top - box(".column-index").bottom,
            left: piece.left - box(".row-index").right,
          };
        });
        expect(size.overflow).toBe(false);
        expect(size.ratio).toBeCloseTo(1, 2);
        expect(size.coverage).toBeGreaterThan(0.6);
        expect(size.coverage).toBeLessThan(0.85);
        expect(size.left).toBeGreaterThan(0);
        expect(size.top).toBeGreaterThan(0);
      }
    }
  }
});
test("走到边缘不会跳行，玩法演示独立，取消换局后仍能回放和悔棋", async ({ page }) => {
  await page.goto("/#practice");
  await page.getByLabel("对战方式").selectOption("同机双人");
  await cell(page, 0).focus();
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowRight");
  await expect(cell(page, 5)).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowLeft");
  await expect(cell(page, 6)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(cell(page, 6)).toHaveClass(/last/);
  await button(page, "玩法说明").click();
  await expect(page.locator(".example .crack")).toHaveCount(1);
  await button(page, "试下这一手").click();
  await expect(page.getByRole("dialog")).toContainText("只剩四连");
  await button(page, "再看一次").click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".cell > .stone")).toHaveCount(1);
  await page.getByRole("button", { name: /经典局/ }).click();
  await button(page, "保留当前对局").click();
  await expect(page.locator(".summary")).toContainText("保留 6 枚");
  await button(page, "回放").click();
  await expect(button(page, "上一手")).toBeDisabled();
  await button(page, "下一手").click();
  await expect(button(page, "下一手")).toBeDisabled();
  await button(page, "返回对局").click();
  await button(page, "悔棋").click();
  await expect(page.locator(".cell > .stone")).toHaveCount(0);
});
test("直接试走例局会先确认替换，使用双人模式，可以一步悔棋", async ({ page }) => {
  await page.goto("/#practice");
  const choose = async () => {
    await button(page, "棋谱").click();
    await button(page, "试走例局").click();
    await expect(page.locator(".examples button")).toHaveCount(6);
    await page.getByRole("button", { name: /第五枚/ }).click();
  };
  await page.getByRole("button", { name: /迷你局/ }).click();
  await cell(page, 0).click();
  await expect(page.locator(".move-count")).toHaveText("第 2 手");
  await choose();
  await button(page, "保留当前对局").click();
  await expect(page.locator(".cell")).toHaveCount(9);
  await expect(page.getByLabel("对战方式")).toHaveValue("人机");
  await choose();
  await button(page, "确认导入").click();
  await expect(page.getByLabel("对战方式")).toHaveValue("同机双人");
  await expect(page.locator(".move-count")).toHaveText("第 12 手");
  await expect(cell(page, 12)).toHaveClass(/expires/);
  await cell(page, 16).click();
  await expect(page.locator(".turn h2")).toHaveText("轮到白棋");
  await expect(cell(page, 12)).toHaveAccessibleName("3行1列 空格");
  await button(page, "悔棋").click();
  await expect(cell(page, 12)).toHaveClass(/expires/);
  await expect(cell(page, 16)).toHaveAccessibleName("3行5列 空格");
});

test("从例局链接直接试棋，刷新回到实战，换题前能保留已有棋盘", async ({ page }) => {
  await page.goto("/?example=false-five");
  await expect(page.getByLabel("对战方式")).toHaveValue("同机双人");
  await expect(cell(page, 12)).toHaveClass(/expires/);
  await expect(page).not.toHaveURL(/example/);
  await cell(page, 16).click();
  await page.reload();
  await expect(page.locator(".move-count")).toHaveText("第 13 手");
  await page.goto("/?example=age-a");
  await expect(page.getByRole("dialog")).toContainText("换个顺序 · 甲");
  await button(page, "保留当前对局").click();
  await expect(page.locator(".move-count")).toHaveText("第 13 手");
  await page.goto("/?example=age-b");
  await page.getByRole("dialog").getByRole("button", { name: "试走例局" }).click();
  await expect(cell(page, 35)).toHaveClass(/expires/);
  await expect(page.locator(".move-count")).toHaveText("第 12 手");
  await page.goto("/?example=unknown");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(cell(page, 35)).toHaveClass(/expires/);
});

test("文档里的六份棋谱都能导入，每一枚棋和顺序都与棋谱一致", async ({ page }) => {
  await page.goto("/#practice");
  await page.getByLabel("对战方式").selectOption("同机双人");
  const files = [
    "false-five",
    "age-a",
    "age-b",
    "expiry-lock",
    "expiring-threat",
    "unique-defense",
  ];
  for (const [i, file] of files.entries()) {
    const path = `docs/records/${file}.json`;
    const { rules, moves } = importRecord(readFileSync(path, "utf8"));
    const final = replay(rules, moves).at(-1)!;
    await button(page, "棋谱").click();
    await page.getByLabel("选择棋谱文件").setInputFiles(path);
    if (i) await button(page, "确认导入").click();
    await expect(page.locator(".move-count")).toHaveText(`第 ${moves.length} 手`);
    for (const side of ["X", "O"] as const) {
      for (const [index, square] of final.queues[side].entries()) {
        await expect(cell(page, square).locator(`.stone-${side} small`)).toHaveText(
          String(index + 1),
        );
      }
    }
  }
});
