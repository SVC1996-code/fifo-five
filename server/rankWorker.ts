import { parentPort } from "node:worker_threads";
import { chooseMove, DIFFICULTIES } from "../src/ai/index.ts";
import type { State } from "../src/core/index.ts";
import type { RankLevel } from "../src/league.ts";

interface Turn {
  id: number;
  state: State;
  difficulty: RankLevel;
}

const port = parentPort;
if (!port) throw new Error("请从棋盘开始对局。");
port.on("message", ({ id, state, difficulty }: Turn) => {
  try {
    const { move } = chooseMove(state, DIFFICULTIES[difficulty], "search");
    port.postMessage({ id, move });
  } catch {
    port.postMessage({ id, move: null });
  }
});
