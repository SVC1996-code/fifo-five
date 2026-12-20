import { importRecord, type RecordFile } from "../core";
import falseFive from "../../docs/records/false-five.json?raw";
import expiringThreat from "../../docs/records/expiring-threat.json?raw";
import expiryLock from "../../docs/records/expiry-lock.json?raw";
import defense from "../../docs/records/unique-defense.json?raw";
import ageA from "../../docs/records/age-a.json?raw";
import ageB from "../../docs/records/age-b.json?raw";
import { Icon } from "./shared";

const examples = [
  ["false-five", "第五枚", "在第三行补上黑棋，能赢吗？", falseFive],
  ["expiring-threat", "两头空", "第六列往上接，还是往下接？", expiringThreat],
  ["expiry-lock", "守不住的缺口", "第四列已经堵住了，还能守多久？", expiryLock],
  ["unique-defense", "唯一的防守", "白棋快连成斜线了，黑棋该堵哪里？", defense],
  ["age-a", "换个顺序 · 甲", "黑棋能在接下来的三手里赢吗？", ageA],
  ["age-b", "换个顺序 · 乙", "位置相同，白棋换了顺序，结果呢？", ageB],
];

export function linkedExample(search: string) {
  const id = new URLSearchParams(search).get("example");
  const found = examples.find(([key]) => key === id);
  return found ? { name: found[1], record: importRecord(found[3]) } : null;
}

export function Examples({ choose }: { choose: (record: RecordFile) => void }) {
  return (
    <div className="examples">
      <p>选一盘，从黑棋走起。两边的棋都由你下，想换个走法就点「悔棋」。</p>
      {examples.map(([id, name, hint, text]) => (
        <button key={id} onClick={() => choose(importRecord(text))}>
          <span>
            <strong>{name}</strong>
            {hint}
          </span>
          <Icon name="chevron" size={18} />
        </button>
      ))}
    </div>
  );
}
