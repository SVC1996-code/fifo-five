import type { Budget } from "../src/ai";

// P2 和 P3 使用当时的预算和严格战术基线，不随玩家练习档位的调整而变化。
export const HISTORICAL_LEVELS: Record<string, Budget> = {
  简单: { maxNodes: 0, timeMs: null, seed: 1, maxDepth: 0 },
  正常: { maxNodes: 8000, timeMs: 500, seed: 1, maxDepth: 5 },
  困难: { maxNodes: 60000, timeMs: 1800, seed: 1, maxDepth: 8 },
};
