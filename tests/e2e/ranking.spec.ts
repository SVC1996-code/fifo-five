import { test, expect, type Page } from "@playwright/test";

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}
const dialog = (page: Page) => page.getByRole("dialog");
function field(page: Page, name: string) {
  return dialog(page).getByLabel(name, { exact: true });
}
const suffix = () => Math.random().toString(36).slice(2, 7);
const name = "竹音" + suffix();
const pass = "only-for-test-123";
test("两档排位不影响练习，刷新续局，跨浏览器登录共享今日成绩", async ({ page, browser }) => {
  test.setTimeout(180000);
  await page.goto("/#practice");
  await page.getByLabel("对战方式").selectOption("同机双人");
  await button(page, "2行2列 空格").click();
  const saved = () => page.evaluate(() => localStorage.getItem("fifo-five.autosave.v1"));
  const practice = await saved();
  await button(page, "排行榜").click();
  await expect(dialog(page).getByRole("radio")).toHaveCount(2);
  await expect(dialog(page).getByRole("radio", { name: /正常.*3/ })).toBeChecked();
  await dialog(page)
    .getByRole("radio", { name: /困难.*4/ })
    .check();
  await button(page, "登录参加排位").click();
  await button(page, "注册棋名").click();
  await field(page, "棋名").fill(name);
  await field(page, "密码").fill(pass);
  await field(page, "确认密码").fill("different");
  await button(page, "注册并登录").click();
  await expect(page.getByRole("alert")).toContainText("不一样");
  await field(page, "确认密码").fill(pass);
  await button(page, "注册并登录").click();
  await expect(dialog(page).getByRole("radio", { name: /困难/ })).toBeChecked();
  await button(page, "开始第 1 局").click();
  await expect(page.locator(".ranking-progress")).toContainText("困难");
  await expect(button(page, "悔棋")).toHaveCount(0);
  await expect(page.getByLabel("电脑难度")).toHaveCount(0);
  await expect(button(page, "看提示")).toHaveCount(0);
  await button(page, "3行3列 空格").click();
  await expect(page.locator(".move-count")).toHaveText("2 / 80 手", { timeout: 12000 });
  await page.reload();
  await expect(page.locator(".ranked .cell > .stone")).toHaveCount(2);
  expect(await saved()).toBe(practice);
  await button(page, "暂回练习").click();
  await expect(page.locator(".cell > .stone")).toHaveCount(1);
  await expect(page.getByText("第 1 手")).toBeVisible();
  await button(page, "排行榜").click();
  await expect(dialog(page).getByRole("radio")).toHaveCount(0);
  await button(page, "继续排位").click();
  await button(page, "认输").click();
  await button(page, "继续下棋").click();
  await expect(page.locator(".ranked .cell > .stone")).toHaveCount(2);
  await button(page, "认输").click();
  await button(page, "确认认输").click();
  await expect(dialog(page)).toContainText("本局得 0 分");
  await button(page, "查看排行榜").click();
  await expect(dialog(page).getByRole("row").filter({ hasText: name })).toContainText("0 / 0 / 1");
  await dialog(page).getByRole("radio", { name: /正常/ }).check();
  await button(page, "开始第 2 局").click();
  await expect(page.locator(".move-count")).toHaveText("1 / 80 手", { timeout: 12000 });
  await expect(page.locator(".turn")).toContainText("轮到白棋");
  await button(page, name).click();
  await button(page, "退出登录").click();
  await expect(button(page, "登录")).toBeVisible();
  expect(await saved()).toBe(practice);
  const another = await browser.newPage();
  try {
    await another.goto("/#practice");
    await button(another, "排行榜").click();
    await expect(dialog(another)).toContainText(name);
    await button(another, "登录参加排位").click();
    await field(another, "棋名").fill(name);
    await field(another, "密码").fill(pass);
    await dialog(another).getByRole("button", { name: "登录", exact: true }).click();
    await dialog(another).getByRole("button", { name: "继续排位", exact: true }).click();
    await expect(another.locator(".ranking-progress")).toContainText("正常");
    await expect(another.locator(".move-count")).toHaveText("1 / 80 手");
    await expect(another.locator(".turn")).toContainText("轮到白棋");
    await button(another, "暂回练习").click();
    await button(another, "继续排位").click();
    await expect(another.locator(".ranked .cell > .stone")).toHaveCount(1);
  } finally {
    await another.close();
  }
});

test("手机注册、修改密码、退出和今日账号记录", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto("/#practice");
  await button(page, "登录").click();
  await button(page, "注册棋名").click();
  const user = "云中落子第十二" + suffix();
  await field(page, "棋名").fill(user);
  await field(page, "密码").fill(pass);
  await field(page, "确认密码").fill(pass);
  await button(page, "注册并登录").click();
  await button(page, "修改密码").click();
  await field(page, "原密码").fill(pass);
  await field(page, "新密码").fill("changed-test-234");
  await field(page, "确认密码").fill("changed-test-234");
  await button(page, "保存新密码").click();
  await expect(dialog(page)).toContainText("密码已更新");
  await button(page, "查看排行榜").click();
  await expect(dialog(page).getByRole("radio")).toHaveCount(2);
  expect(await dialog(page).evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(button(page, user)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await button(page, "参加排位").click();
  await button(page, "开始第 1 局").click();
  await expect(page.locator(".turn")).toContainText("排位 · 正常");
  for (const width of [320, 375, 621, 640, 768, 1024]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    expect(await page.locator(".turn-line").evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(
      true,
    );
  }
});

async function register(page: Page, user: string) {
  await button(page, "登录").click();
  await button(page, "注册棋名").click();
  await field(page, "棋名").fill(user);
  await field(page, "密码").fill(pass);
  await field(page, "确认密码").fill(pass);
  await button(page, "注册并登录").click();
  await expect(dialog(page)).toContainText(user);
}

test("在另一个页面切换账号或登录过期时，不会错开一局或丢失已保存的棋盘", async ({
  page,
  context,
}) => {
  test.setTimeout(150000);
  const first = "春雨" + suffix(),
    second = "秋月" + suffix();
  await page.goto("/#practice");
  await register(page, first);
  await button(page, "查看排行榜").click();
  await expect(button(page, "开始第 1 局")).toBeEnabled();
  const other = await context.newPage();
  await other.goto("/#practice");
  await button(other, first).click();
  await button(other, "退出登录").click();
  await register(other, second);
  await other.close();
  await button(page, "开始第 1 局").click();
  await expect(dialog(page).getByRole("alert")).toContainText("登录账号已切换");
  await expect(dialog(page)).toContainText("今日已开 0 / 3 局");
  await button(page, "开始第 1 局").click();
  await expect(button(page, second)).toBeVisible();
  await expect(page.locator(".turn")).toContainText("排位");
  await context.clearCookies();
  await button(page, "3行3列 空格").click();
  await expect(dialog(page).getByRole("alert")).toContainText("请先登录");
  await button(page, "登录参加排位").click();
  await field(page, "棋名").fill(second);
  await field(page, "密码").fill(pass);
  await dialog(page).getByRole("button", { name: "登录", exact: true }).click();
  await expect(dialog(page)).toContainText("今日已开 1 / 3 局");
  await dialog(page).getByRole("button", { name: "继续排位", exact: true }).click();
  await expect(page.locator(".ranked .move-count")).toHaveText("0 / 80 手");
});

test("账号服务暂时断开时可以练习，恢复后可重新连接", async ({ page }) => {
  await page.route("**/api/hall", (route) => route.abort());
  await page.goto("/#practice");
  await button(page, "排行榜").click();
  await expect(dialog(page)).toContainText("暂时连不上排行榜");
  await page.keyboard.press("Escape");
  await page.getByLabel("对战方式").selectOption("同机双人");
  await button(page, "2行2列 空格").click();
  await expect(page.locator(".move-count")).toHaveText("第 1 手");
  await button(page, "登录").click();
  await expect(dialog(page)).toContainText("暂时连不上账号服务");
  await page.unroute("**/api/hall");
  await button(page, "重新连接").click();
  await expect(field(page, "棋名")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".move-count")).toHaveText("第 1 手");
});
