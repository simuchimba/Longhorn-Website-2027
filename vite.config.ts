// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Vite only exposes VITE_* variables, and those reach the browser. The OpenAI and dashboard
// settings are secret, so pass them to local server code through process.env instead. Hosted builds read them
// from the host's own secrets.
for (const file of [".env", ".env.local"]) {
  if (!existsSync(file)) continue;
  for (const [name, value] of Object.entries(parseEnv(readFileSync(file, "utf8")))) {
    if (/^(OPENAI|CMS)_/.test(name) && value) process.env[name] = value;
  }
}

export default defineConfig({
  // The dashboard's live preview expects the website here (FRONTEND_URL in backend/.env).
  vite: { server: { port: 5173 } },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
