import { useCallback, useEffect, useRef, useState } from "react";
import type { Player } from "../core";

// A short wooden tap, created only after the user turns on sound.
export function useStoneSound() {
  const context = useRef<AudioContext | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [supported, setSupported] = useState(() => typeof AudioContext !== "undefined");
  useEffect(
    () => () => {
      void context.current?.close();
    },
    [],
  );

  const tap = useCallback((player: Player) => {
    const audio = context.current;
    if (!audio || audio.state !== "running") return;
    const t = audio.currentTime,
      pitch = player === "X" ? 540 : 685;
    for (const [multiple, level, seconds] of [
      [1, 0.1, 0.09],
      [2.36, 0.035, 0.04],
      [4.2, 0.022, 0.018],
    ]) {
      const osc = audio.createOscillator(),
        gain = audio.createGain();
      osc.frequency.setValueAtTime(pitch * multiple, t);
      osc.frequency.exponentialRampToValueAtTime(pitch * multiple * 0.81, t + seconds);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(level, t + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + seconds);
    }
  }, []);

  async function toggle() {
    if (enabled) {
      setEnabled(false);
      return;
    }
    try {
      context.current ??= new AudioContext();
      await context.current.resume();
      setEnabled(true);
      tap("X");
    } catch {
      setSupported(false);
    }
  }
  return { enabled, supported, toggle, tap: enabled ? tap : undefined };
}
