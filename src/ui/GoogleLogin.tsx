import { useEffect, useRef, useState } from "react";

interface GoogleIdentity {
  initialize(settings: {
    client_id: string;
    nonce: string;
    callback: (result: { credential?: string }) => void;
    auto_select: false;
    ux_mode: "popup";
  }): void;
  renderButton(
    container: HTMLElement,
    settings: {
      type: "standard";
      theme: "outline";
      shape: "rectangular";
      text: "signin_with";
      size: "large";
      locale: "zh_CN";
      width: number;
    },
  ): void;
  disableAutoSelect(): void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleIdentity } };
  }
}

let loading: Promise<GoogleIdentity> | undefined;

interface LoginPrompt {
  expires: number;
  receive?: (credential?: string) => void;
}

// 关闭再打开登录框时复用同一次请求，登录结果只交给当前可见的窗口。
let prompt: LoginPrompt | undefined;

function loadGoogle() {
  const existing = window.google?.accounts?.id;
  if (existing) return Promise.resolve(existing);
  if (loading) return loading;
  loading = new Promise<GoogleIdentity>((resolve, reject) => {
    const tag = document.createElement("script");
    const timeout = window.setTimeout(failed, 12000);
    function failed() {
      clearTimeout(timeout);
      tag.remove();
      loading = undefined;
      reject(new Error("Google 登录暂时没能加载，请检查网络后重试。"));
    }
    tag.src = "https://accounts.google.com/gsi/client?hl=zh_CN";
    tag.async = true;
    tag.referrerPolicy = "strict-origin-when-cross-origin";
    tag.onerror = failed;
    tag.onload = () => {
      clearTimeout(timeout);
      const api = window.google?.accounts?.id;
      if (api) resolve(api);
      else failed();
    };
    document.head.appendChild(tag);
  });
  return loading;
}

async function prepare(signal: AbortSignal) {
  const response = await fetch("./api/google-options", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Five": "1" },
    body: "{}",
    credentials: "same-origin",
    cache: "no-store",
    signal,
  });
  const data = await response.json();
  if (!response.ok || !data.clientId || !data.nonce)
    throw new Error(data.error || "暂时连不上登录服务，稍后再试吧。");
  return data as { clientId: string; nonce: string };
}

export function GoogleLogin({
  signIn,
  busy,
}: {
  signIn: (credential: string) => Promise<boolean>;
  busy: boolean;
}) {
  const button = useRef<HTMLDivElement>(null);
  const submit = useRef(signIn);
  submit.current = signIn;
  const [attempt, setAttempt] = useState(0);
  const [waiting, setWaiting] = useState(true);
  const [warning, setWarning] = useState("");

  useEffect(() => {
    const container = button.current!;
    const abort = new AbortController();
    let disposed = false;
    let submitting = false;
    let active: LoginPrompt | undefined;
    async function show() {
      const google = await loadGoogle();
      if (disposed) return;
      if (!prompt || Date.now() >= prompt.expires) {
        const { clientId, nonce } = await prepare(
          AbortSignal.any([abort.signal, AbortSignal.timeout(12000)]),
        );
        if (disposed) return;
        const fresh: LoginPrompt = { expires: Date.now() + 9 * 60 * 1000 };
        google.initialize({
          client_id: clientId,
          nonce,
          auto_select: false,
          ux_mode: "popup",
          callback: ({ credential }) => fresh.receive?.(credential),
        });
        prompt = fresh;
      }
      active = prompt;
      active.receive = async (credential) => {
        if (disposed || submitting || active !== prompt) return;
        if (!credential) {
          setWarning("没有收到登录结果，请再试一次。");
          return;
        }
        submitting = true;
        prompt = undefined;
        const ok = await submit.current(credential);
        if (!ok && !disposed) {
          setWaiting(true);
          setAttempt((n) => n + 1);
        }
      };
      google.renderButton(container, {
        type: "standard",
        theme: "outline",
        size: "large",
        shape: "rectangular",
        text: "signin_with",
        locale: "zh_CN",
        width: Math.min(340, container.clientWidth),
      });
      setWaiting(false);
    }
    show().catch((error) => {
      if (disposed) return;
      setWaiting(false);
      setWarning(
        error instanceof Error && /[\u4e00-\u9fff]/.test(error.message)
          ? error.message
          : "暂时连不上 Google，稍后再试吧。",
      );
    });
    return () => {
      disposed = true;
      if (active) active.receive = undefined;
      abort.abort();
      container.replaceChildren();
    };
  }, [attempt]);

  return (
    <div className="google-login">
      <div className="google-button" ref={button} aria-hidden={busy} inert={busy} />
      {(waiting || busy) && <p role="status">{busy ? "正在登录…" : "正在连接 Google…"}</p>}
      {warning && (
        <>
          <p role="alert" className="error">
            {warning}
          </p>
          <button
            className="link-button"
            onClick={() => {
              setWarning("");
              setWaiting(true);
              setAttempt((n) => n + 1);
            }}
          >
            重新加载
          </button>
        </>
      )}
    </div>
  );
}
