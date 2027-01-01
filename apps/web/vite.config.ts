import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type Connect, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const file = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** Uses the addresses from vercel.json on your own computer too, so all three HTML pages open the same way. */
function vercelPages(): Plugin {
  const { rewrites } = JSON.parse(readFileSync(file("./vercel.json"), "utf8")) as { rewrites: { source: string; destination: string }[] };
  const use: Connect.NextHandleFunction = (req, _res, next) => {
    const [path, query] = (req.url ?? "/").split("?");
    const hit = path.includes(".") || /^\/(@|src\/|node_modules\/)/.test(path) ? undefined : rewrites.find((r) => new RegExp(`^${r.source}$`).test(path));
    if (hit) req.url = hit.destination + (query ? `?${query}` : "");
    next();
  };
  return { name: "vercel-pages", configureServer: (s) => void s.middlewares.use(use), configurePreviewServer: (s) => void s.middlewares.use(use) };
}

export default defineConfig({
  plugins: [vercelPages(), react(), tailwindcss()],
  resolve: { alias: { "@": file("./src") } },
  build: { rollupOptions: { input: { home: file("./index.html"), start: file("./start.html"), workspace: file("./workspace.html") } } },
});
