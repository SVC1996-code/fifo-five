import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, it } from "vitest";
import { puzzles } from "../src/puzzles";

const read = (path: string) => readFileSync(path, "utf8");

it("玩家指南里的本地链接和图片都能找到", () => {
  const files = ["README.md", "experiments/README.md", ".github/release.md"];
  for (const file of readdirSync("docs", { recursive: true, encoding: "utf8" })) {
    if (file.endsWith(".md")) files.push(join("docs", file));
  }
  for (const file of files) {
    expect(read(file), file).not.toContain("svc1996-code.github.io/fifo-five");
    for (const [, id] of read(file).matchAll(/#puzzle\/([\w-]+)/g)) {
      expect(
        puzzles.some((p) => p.id === id),
        file + " → " + id,
      ).toBe(true);
    }
    for (const match of read(file).matchAll(/\]\(([^)]+)\)|(?:href|src)="([^"]+)"/g)) {
      const target = (match[1] ?? match[2]).split("#")[0];
      if (!target || /^https?:\/\//.test(target)) continue;
      expect(existsSync(join(dirname(file), decodeURI(target))), file + " → " + target).toBe(true);
    }
  }
});

it("试走链接覆盖全部例局，点击后有对应的棋谱", () => {
  const links = [...read("docs/RESEARCH.md").matchAll(/\?example=([\w-]+)/g)];
  const linked = new Set(links.map((match) => match[1] + ".json"));
  const records = readdirSync("docs/records").filter((name) => name.endsWith(".json"));
  expect(linked).toEqual(new Set(records));
});

it("分享封面和旧书签都指向同一个网站", () => {
  const site = "https://fifo-five.publicode64.chatgpt.site/";
  for (const file of ["index.html", "pages/index.html"]) {
    expect(read(file)).toContain('rel="canonical" href="' + site + '"');
    expect(read(file)).toContain('property="og:image" content="' + site + 'cover.jpg"');
  }
  expect(read("pages/transfer.html")).toContain(site + "?restore=legacy");
  expect(read("public/privacy.html")).toContain("./?restore=legacy");
});

it("实验汇总中的棋局和规则样例都指向原始文件", () => {
  const { libraries } = JSON.parse(read("experiments/results/p3/analysis.json"));
  for (const library of Object.values(libraries) as { file: string; saved: number }[]) {
    expect(JSON.parse(read(library.file)).entries).toHaveLength(library.saved);
  }
  const { sourceFiles } = JSON.parse(read("experiments/results/p3/mate-corpus.json"));
  for (const path of sourceFiles) expect(existsSync(path), path).toBe(true);
});
