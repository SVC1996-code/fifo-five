import { useEffect, useRef, useState, type ReactNode } from "react";
import { MAX_RECORD_BYTES } from "../core";
import { Dialog } from "./Dialogs";
import { dismissImport, restorePrevious } from "./previousGame";

const source = new URL("https://svc1996-code.github.io/fifo-five/transfer.html");

export function PreviousProgress({ children }: { children: ReactNode }) {
  const [finished, setFinished] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<string[]>([]);
  const popup = useRef<Window | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const closed = useRef(false);
  const [reading, setReading] = useState(false);

  function stopWaiting() {
    popup.current?.close();
    popup.current = null;
    setWaiting(false);
  }
  function finish() {
    closed.current = true;
    stopWaiting();
    dismissImport();
    setFinished(true);
  }
  function restore(data: unknown) {
    try {
      setReport(restorePrevious(data, window.localStorage));
      setError("");
    } catch (e) {
      setError(e instanceof DOMException ? "请允许浏览器保存进度后再试。" : (e as Error).message);
    }
  }
  useEffect(() => {
    if (finished) return;
    closed.current = false;
    function receive(event: MessageEvent) {
      if (!popup.current || event.source !== popup.current || event.origin !== source.origin)
        return;
      if (event.data?.type !== "fifo-five.transfer.v1") return;
      stopWaiting();
      restore(event.data);
    }
    window.addEventListener("message", receive);
    return () => {
      closed.current = true;
      window.removeEventListener("message", receive);
      popup.current?.close();
    };
  }, [finished]);
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(() => {
      stopWaiting();
      setError("暂时没有读到进度。可以重试，或从文件导入。");
    }, 15000);
    return () => window.clearTimeout(timer);
  }, [waiting]);
  function readOldProgress() {
    setError("");
    popup.current = window.open(source.href, "_blank", "popup,width=460,height=370");
    if (popup.current) setWaiting(true);
    else setError("请允许打开旧网址后重试，或从文件导入。");
  }
  async function loadFile(file?: File) {
    if (!file) return;
    if (file.size > MAX_RECORD_BYTES * 2) return setError("请选择从旧网址保存的进度文件。");
    setReading(true);
    try {
      const data: unknown = JSON.parse(await file.text());
      if (!closed.current) restore(data);
    } catch {
      if (!closed.current) setError("请选择从旧网址保存的进度文件。");
    } finally {
      if (!closed.current) setReading(false);
    }
  }

  // 在选择结束后再启动游戏，避免空白练习自动存档抢先写入。
  if (finished) return children;
  return (
    <Dialog
      title={report.length ? "进度确认" : "带上以前的进度吗？"}
      variant="previous-progress"
      close={finish}
    >
      {report.length ? (
        <>
          {report.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <div className="dialog-actions">
            <button className="primary" onClick={finish}>
              进入游戏
            </button>
          </div>
        </>
      ) : (
        <>
          <p>现在只用一个网址就能玩。把以前的练习棋局和残局进度带过来，下次就能接着玩。</p>
          <p>过关记录会合在一起。两边都有练习棋局的话，两盘都会保留。进度只存在当前浏览器里。</p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="dialog-actions">
            <button onClick={finish}>先玩游戏</button>
            <button className="primary" onClick={readOldProgress} disabled={waiting || reading}>
              {waiting ? "正在读取…" : "带上旧进度"}
            </button>
          </div>
          <details open={!!error}>
            <summary>从文件导入</summary>
            <p>
              先去
              <a href={source.href} target="_blank" rel="noreferrer">
                原网址保存进度文件
              </a>
              ，再回来选择刚保存的文件。
            </p>
            <input
              type="file"
              hidden
              ref={input}
              accept=".json,application/json"
              aria-label="选择旧进度文件"
              onChange={(e) => {
                void loadFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button
              className="link-button"
              disabled={waiting || reading}
              onClick={() => input.current?.click()}
            >
              选择进度文件
            </button>
          </details>
        </>
      )}
    </Dialog>
  );
}
