import { online, type Database } from "./online.ts";

declare const SITE_ASSETS: Record<string, [type: string, data: string]>;

export default {
  async fetch(request: Request, env: { DB: Database; GOOGLE_CLIENT_ID?: string }) {
    const path = new URL(request.url).pathname;
    if (path.startsWith("/api/"))
      return online(request, env.DB, { googleClientId: env.GOOGLE_CLIENT_ID });
    if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405 });
    const key = path === "/" ? "/index.html" : path;
    if (!Object.hasOwn(SITE_ASSETS, key)) return new Response("这里没有棋局。", { status: 404 });
    const [type, content] = SITE_ASSETS[key];
    const headers = {
      "Content-Type": type,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
      "Cache-Control": key.startsWith("/assets/")
        ? "public, max-age=31536000, immutable"
        : "no-cache",
    };
    if (request.method === "HEAD") return new Response(null, { headers });
    const str = atob(content);
    const data = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) data[i] = str.charCodeAt(i);
    return new Response(data, { headers });
  },
};
