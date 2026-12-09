// Prototype only: a handle for the browser's dev tools, to try what the admin guards against, e.g.
//   SWD.draft("b36").tables.norm.T1.rows[0].values.sten = 9   (a spoiled norm in the draft version)
// then "Przypadki testowe → Uruchom wszystkie" shows the difference and publishing is blocked.
import { TOOLS, bump, draftVersion } from "@/lib/model"

declare global { interface Window { SWD?: unknown } }

window.SWD = { TOOLS, draft: (key: string) => (TOOLS[key] ? draftVersion(TOOLS[key])?.data ?? null : null), bump }
