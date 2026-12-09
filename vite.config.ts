import { execSync } from "node:child_process"
import path from "node:path"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite"

/** Build stamp shown in the prototype bar: the day this version was pushed (CI build time, Warsaw time)
 *  and its commit. */
function buildStamp() {
  const git = (c: string) => { try { return execSync(`git ${c}`, { encoding: "utf8" }).trim() } catch { return "" } }
  const ci = !!process.env.GITHUB_ACTIONS
  const sha = (process.env.GITHUB_SHA || git("rev-parse HEAD")).slice(0, 7)
  const at = ci ? new Date() : new Date(git("log -1 --format=%cI") || Date.now())
  const date = new Intl.DateTimeFormat("pl-PL", { timeZone: "Europe/Warsaw", day: "2-digit", month: "2-digit", year: "numeric" }).format(at)
  return { date, sha }
}

// base "./" so the build works from any GitHub Pages sub-path
export default defineConfig({
  base: "./",
  define: { __BUILD__: JSON.stringify(buildStamp()) },
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  build: { outDir: "dist", assetsDir: "assets", chunkSizeWarningLimit: 2000 },
})
