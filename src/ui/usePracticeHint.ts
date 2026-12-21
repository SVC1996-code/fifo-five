import { useEffect, useState } from "react";
import type { PracticeHint } from "../ai/coach";
import type { State } from "../core";

export function usePracticeHint(position: State | null) {
  const [phase, setPhase] = useState<"off" | "idea" | "point">("off");
  const [answer, setAnswer] = useState<{ position: State; hint: PracticeHint | null } | null>(null);
  const active = phase !== "off";
  const hint = answer?.position === position ? answer.hint : undefined;
  const pending = active && hint === undefined;
  const marked = phase === "point" ? (hint?.move ?? null) : null;

  useEffect(() => {
    if (!position || !active) {
      setAnswer(null);
      if (!position) setPhase("off");
      return;
    }
    let worker: Worker | undefined;
    let cancelled = false;
    const finish = (next: PracticeHint | null) => {
      if (!cancelled) setAnswer({ position, hint: next });
      worker?.terminate();
    };
    try {
      worker = new Worker(new URL("../workers/hint.ts", import.meta.url), { type: "module" });
      worker.onmessage = (event: MessageEvent<PracticeHint | null>) => finish(event.data);
      worker.onerror = () => finish(null);
      worker.postMessage(position);
    } catch {
      finish(null);
    }
    return () => {
      cancelled = true;
      worker?.terminate();
    };
  }, [position, active]);

  const message =
    !active || !position
      ? null
      : pending
        ? "正在看这盘棋…"
        : !hint
          ? "暂时没想好，收起后可以再试一次。"
          : marked !== null
            ? `试试第 ${Math.floor(marked / position.rules.boardSize) + 1} 行第 ${(marked % position.rules.boardSize) + 1} 列，棋盘上已圈出。`
            : hint.idea;
  const canMark = phase === "idea" && hint?.move != null;
  return {
    marked,
    request: () => setPhase("idea"),
    reset: () => setPhase("off"),
    control: position
      ? {
          message,
          label: !active ? "看提示" : canMark ? "标出落点" : "收起提示",
          click: () => setPhase(!active ? "idea" : canMark ? "point" : "off"),
        }
      : undefined,
  };
}
