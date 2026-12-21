import { decodeSave, SAVE_KEY, type StoragePort, type SaveFile } from "../storage";
import { decodeProgress, encodeProgress, PROGRESS_KEY } from "./challengeProgress";

const ARCHIVE = "fifo-five.previous-game.v1";
const OFFERED = "fifo-five.previous-site.v1";

export function importRequested() {
  const url = new URL(location.href);
  const manual = url.searchParams.get("restore") === "legacy";
  if (!manual && url.searchParams.get("from") !== "legacy") return false;
  url.searchParams.delete("from");
  url.searchParams.delete("restore");
  history.replaceState(history.state, "", url);
  try {
    return manual || !localStorage.getItem(OFFERED);
  } catch {
    return manual;
  }
}

export function dismissImport() {
  try {
    localStorage.setItem(OFFERED, "done");
  } catch {
    /* 禁用存储时不影响游戏。 */
  }
}

export function previousGame(): SaveFile | null {
  try {
    const saved = localStorage.getItem(ARCHIVE);
    return saved ? decodeSave(saved) : null;
  } catch {
    return null;
  }
}

function restorePractice(text: string, storage: StoragePort): string {
  const old = decodeSave(text);
  const current = storage.getItem(SAVE_KEY);
  const encoded = JSON.stringify(old);
  if (current === null) {
    storage.setItem(SAVE_KEY, encoded);
    return old.record.moves.length ? "旧棋局已放回练习模式。" : "已带上练习设置。";
  }
  if (!old.record.moves.length) return "保留了这里的练习设置。";
  let existing: SaveFile | null = null;
  try {
    existing = decodeSave(current);
  } catch {
    /* 无法判断原存档时也不覆盖。 */
  }
  if (existing) {
    if (JSON.stringify(existing.record) === JSON.stringify(old.record))
      return "这盘练习棋已经在这里了。";
    if (!existing.record.moves.length) {
      storage.setItem(SAVE_KEY, encoded);
      return "旧棋局已放回练习模式。";
    }
  }
  const backup = storage.getItem(ARCHIVE);
  if (backup && backup !== encoded) throw Error("已有另一份旧棋局。");
  if (!backup) storage.setItem(ARCHIVE, encoded);
  return "这里的棋局还在。到练习模式的「棋谱」里，点「打开旧棋局」就能找到另一盘。";
}

function restorePuzzles(text: string, storage: StoragePort): string {
  const old = decodeProgress(text);
  const existing = storage.getItem(PROGRESS_KEY);
  const current = existing === null ? old : decodeProgress(existing);
  const solved = [...new Set([...current.solved, ...old.solved])];
  storage.setItem(PROGRESS_KEY, encodeProgress({ solved, current: current.current }));
  return `合并后已解开 ${solved.length} 道残局。`;
}

// 只接受两项已知数据，按游戏原有规则重新校验。某一项损坏时，另一项仍可恢复。
export function restorePrevious(data: unknown, storage: StoragePort) {
  if (
    !data ||
    typeof data !== "object" ||
    !("type" in data) ||
    data.type !== "fifo-five.transfer.v1"
  )
    throw Error("请选择从旧网址保存的进度文件。");
  const messages: string[] = [];
  if ("practice" in data && typeof data.practice === "string") {
    try {
      messages.push(restorePractice(data.practice, storage));
    } catch {
      messages.push("练习棋局没能带过来，原存档未改动。");
    }
  }
  if ("puzzles" in data && typeof data.puzzles === "string") {
    try {
      messages.push(restorePuzzles(data.puzzles, storage));
    } catch {
      messages.push("残局进度没能合并，原进度未改动。");
    }
  }
  if (!messages.length) throw Error("没有找到旧进度。请用之前下棋的浏览器再试。");
  return messages;
}
