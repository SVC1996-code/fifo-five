import { useState } from "react";
import { puzzles } from "../puzzles";

export const PROGRESS_KEY = "fifo-five.puzzles.v1";
const valid = (id: unknown): id is string => puzzles.some((p) => p.id === id);
export function decodeProgress(text: string) {
  const data = JSON.parse(text);
  if (!Array.isArray(data?.solved)) throw Error("读不出残局进度。");
  const solved: string[] = data.solved.filter(valid);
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
}

export function encodeProgress(data: ReturnType<typeof decodeProgress>) {
  return JSON.stringify({ ...data, catalogSize: puzzles.length });
}

function readProgress() {
  try {
    const text = localStorage.getItem(PROGRESS_KEY);
    if (text) return decodeProgress(text);
  } catch {
    /* 存储不可读时仍能解题。 */
  }
  return { solved: [] as string[], current: puzzles[0].id };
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
      localStorage.setItem(PROGRESS_KEY, encodeProgress(next));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }
  return { ...progress, saved, record };
}
export type Progress = ReturnType<typeof useProgress>;
