import assert from "node:assert/strict";
import { log } from "node:console";
import { readFileSync, writeFileSync } from "node:fs";
import process from "node:process";
import pkg from "../package.json" with { type: "json" };

export const version = pkg.version;
const tag = "v" + version;

export function releaseNotes(ref, text) {
  assert(/^v\d+\.\d+\.\d+$/.test(ref) && ref === tag, "版本标签与 package.json 不一致");
  const [heading, ...lines] = text.trim().split(/\r?\n/);
  const prefix = `# 寿命五子棋 ${tag} · `;
  assert(
    heading.startsWith(prefix) && /\p{Script=Han}/u.test(heading.slice(prefix.length)),
    "请先更新中文发布标题和版本号",
  );
  const body = lines.join("\n").trim();
  assert(/\p{Script=Han}/u.test(body), "请用中文写下本次改动");
  const url = `https://github.com/SVC1996-code/fifo-five/releases/download/${tag}`;
  const links = [
    "[在线练习](https://svc1996-code.github.io/fifo-five/)",
    `[Windows 完整版，解压即玩](${url}/fifo-five-windows-x64.zip)`,
    `[通用版，需 Node.js 24](${url}/fifo-five-portable.zip)`,
  ];
  return { title: heading.slice(2), notes: body + "\n\n" + links.join("　·　") + "\n" };
}

if (import.meta.main) {
  const { title, notes } = releaseNotes(
    process.argv[2] || tag,
    readFileSync(".github/release.md", "utf8"),
  );
  if (process.argv[3]) writeFileSync(process.argv[3], notes);
  else log(notes);
  log(title);
}
