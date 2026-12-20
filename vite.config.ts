import { defineConfig, type PreviewServer, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import { createApi } from "./server/api.ts";

function attach(server: ViteDevServer | PreviewServer) {
  const api = createApi();
  server.httpServer?.once("close", api.close);
  server.middlewares.use((req, res, next) => {
    if (req.url?.startsWith("/api/")) void api.handle(req, res);
    else next();
  });
}

export default defineConfig({
  plugins: [
    react(),
    { name: "five-server", configureServer: attach, configurePreviewServer: attach },
  ],
  base: "./",
  server: {
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/.game-data/**",
        "**/*.sqlite*",
        "**/.release-tools/**",
      ],
    },
    watch: { ignored: ["**/.game-data/**", "**/.release-tools/**"] },
  },
});
