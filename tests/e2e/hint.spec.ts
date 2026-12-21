import { expect, test, type Page } from "@playwright/test";
import { DEFAULT_RULES } from "../../src/core";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const cell = (page: Page, id: number) => page.locator(".cell").nth(id);

test("练习提示先给思路再圈位置，换难度、回放、换模式和回首页都不留圈", async ({ page }) => {
  await page.goto("/#practice");
  await button(page, "看提示").click();
  await expect(page.getByText(/先往中间靠/)).toBeVisible();
  await expect(page.locator(".cell.highlight")).toHaveCount(0);
  await button(page, "标出落点").click();
  await expect(page.locator(".cell.highlight")).toHaveCount(1);
  await page.getByLabel("电脑难度").selectOption("入门");
  await expect(page.locator(".cell.highlight")).toHaveCount(0);
  await expect(button(page, "看提示")).toBeVisible();
  await cell(page, 14).click();
  await expect(page.locator(".move-count")).toHaveText("第 2 手");
  await button(page, "看提示").click();
  await button(page, "标出落点").click();
  await button(page, "回放").click();
  await expect(page.locator(".cell.highlight")).toHaveCount(0);
  await expect(button(page, "看提示")).toHaveCount(0);
  await button(page, "返回对局").click();
  await button(page, "看提示").click();
  await button(page, "首页").click();
  await button(page, "练习模式").click();
  await expect(button(page, "看提示")).toBeVisible();
  await page.getByLabel("对战方式").selectOption("同机双人");
  await button(page, "确认开局").click();
  await expect(button(page, "看提示")).toHaveCount(0);
  await expect(page.locator(".cell.highlight")).toHaveCount(0);
});

test("输了能回到失误前，跟着提示守住电脑的四连", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.addInitScript((rules) => {
    localStorage.setItem(
      "fifo-five.autosave.v1",
      JSON.stringify({
        saveVersion: 1,
        record: { schemaVersion: 1, rules, moves: [0, 12, 1, 13, 7, 14, 9, 15] },
        settings: { mode: "人机", human: "X", difficulty: "简单", age: true },
      }),
    );
  }, DEFAULT_RULES);
  await page.goto("/#practice");
  await expect(page.locator(".move-count")).toHaveText("第 8 手");
  await cell(page, 35).click();
  await expect(page.getByRole("dialog")).toContainText("这次惜败");
  await button(page, "悔一步，看看提示").click();
  await expect(page.locator(".move-count")).toHaveText("第 8 手");
  await expect(page.getByText(/先堵住那个缺口/)).toBeVisible();
  await button(page, "标出落点").click();
  await expect(cell(page, 16)).toHaveClass(/highlight/);
  await cell(page, 16).click();
  await expect(page.locator(".move-count")).toHaveText("第 10 手");
  await expect(button(page, "看提示")).toBeVisible();
  await expect(page.locator(".cell.highlight")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
