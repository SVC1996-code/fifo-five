import { Worker } from "node:worker_threads";
import { resolve } from "node:path";
import type { RankLevel } from "../src/league.ts";
import type { State } from "../src/core/index.ts";
import { RequestError } from "./store.ts";

export type Opponent = (state: State, difficulty: RankLevel) => Promise<number>;
const unavailable = () => new RequestError("电脑暂时没能落子，你可以稍后重试。", 503);

// Run the same opponent outside the HTTP thread. Only the server supplies the position.
export class Engine {
  private worker?: Worker;
  private current = 0;
  private pending = new Map<number, { done: (cell: number) => void; fail: () => void }>();
  private start() {
    const worker = new Worker(resolve("server/opponent.mjs"), { execArgv: [] });
    worker.on("message", ({ id, move }: { id: number; move: number | null }) => {
      const task = this.pending.get(id);
      if (!task || this.worker !== worker) return;
      this.pending.delete(id);
      if (move === null) task.fail();
      else task.done(move);
    });
    worker.on("error", () => {
      if (this.worker === worker) this.close();
    });
    worker.on("exit", () => {
      if (this.worker === worker) this.close();
    });
    worker.unref();
    return worker;
  }
  choose: Opponent = async (state, difficulty) => {
    if (this.pending.size >= 6) throw new RequestError("对局有点多，请稍后再落这一步。", 503);
    const worker = (this.worker ??= this.start());
    const id = ++this.current;
    return new Promise<number>((resolve, reject) => {
      const timer = setTimeout(() => this.close(), 15000);
      this.pending.set(id, {
        done: (cell) => {
          clearTimeout(timer);
          resolve(cell);
        },
        fail: () => {
          clearTimeout(timer);
          reject(unavailable());
        },
      });
      worker.postMessage({ state, id, difficulty });
    });
  };
  close() {
    const worker = this.worker;
    this.worker = undefined;
    void worker?.terminate();
    for (const job of this.pending.values()) job.fail();
    this.pending.clear();
  }
}
