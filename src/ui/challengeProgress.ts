import { useState } from "react";
import { puzzles } from "../puzzles";

const KEY = "fifo-five.puzzles.v1";
const valid = (id: unknown): id is string => puzzles.some((p) => p.id === id);
function readProgress() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || "{}");
    const solved: string[] = Array.isArray(data.solved) ? data.solved.filter(valid) : [];
    const passed = new Set(solved);
    let current = valid(data.current) ? data.current : puzzles[0].id;
    // 旧版全通后停在第 12 关。首次打开新版时接上第一道新题。
    const original = puzzles.slice(0, 12);
    if (
      data.catalogSize == null &&
      current === original.at(-1)?.id &&
      passed.size === original.length &&
      original.every((p) => passed.has(p.id))
    )
      current = puzzles[original.length]?.id ?? current;
    return { solved: [...passed], current };
  } catch {
    return { solved: [], current: puzzles[0].id };
  }
}
export function useProgress() {
  const [progress, setProgress] = useState(readProgress);
  const [saved, setSaved] = useState(true);
  function record(current: string, passed?: string) {
    const solved = new Set([...progress.solved, ...readProgress().solved]);
    if (passed) solved.add(passed);
    const next = { current, solved: [...solved] };
    setProgress(next);
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...next, catalogSize: puzzles.length }));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }
  return { ...progress, saved, record };
}
export type Progress = ReturnType<typeof useProgress>;
