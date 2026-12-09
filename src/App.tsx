import { useEffect } from "react"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { ConfirmHost } from "@/components/confirm"
import { useRoute, useStore } from "@/lib/model"
import { Bar } from "@/proto/Bar"
import { Gate } from "@/proto/Gate"
import { ExamView, PortalHome, PortalShell, ToolIntro } from "@/portal/Portal"
import { AdminApp } from "@/admin/Admin"
import { preloadToolData } from "@/lib/use-tool-data"
import "@/lib/seed-exams"

/** After the gate: the tools' data (B3/6 ~2.5 MB) load in the background, then their demonstration examinations are seeded. */
function Preload() { useEffect(() => { preloadToolData("pdj"); preloadToolData("b3-6") }, []); return null }

export default function App() {
  const h = useRoute(); useStore()
  const admin = h.startsWith("#/admin")
  const m = h.match(/^#\/t\/(\w+)(\/badanie)?/)
  return (
    <TooltipProvider delay={300}>
      <Gate>
        <Preload />
        <div className="flex h-dvh flex-col print:block print:h-auto">
          <Bar admin={admin} />
          {admin ? <AdminApp h={h} /> : (
            <PortalShell>{!m ? <PortalHome /> : m[2] ? <ExamView k={m[1]} /> : <ToolIntro k={m[1]} />}</PortalShell>
          )}
        </div>
      </Gate>
      <ConfirmHost />
      {/* top: never over the sticky "Dalej" bar of the portal or the builder's "Opublikuj" */}
      <Toaster position="top-center" offset={{ top: 52 }} mobileOffset={{ top: 48, left: 8, right: 8 }} richColors closeButton />
    </TooltipProvider>
  )
}
