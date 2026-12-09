import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { ConfirmHost } from "@/components/confirm"
import { useRoute, useStore } from "@/lib/model"
import { Bar } from "@/proto/Bar"
import { Gate } from "@/proto/Gate"
import { ExamView, PortalHome, PortalShell, ToolIntro } from "@/portal/Portal"
import { AdminApp } from "@/admin/Admin"

export default function App() {
  const h = useRoute(); useStore()
  const admin = h.startsWith("#/admin")
  const m = h.match(/^#\/t\/(\w+)(\/badanie)?/)
  return (
    <TooltipProvider delay={300}>
      <Gate>
        <div className="flex h-dvh flex-col">
          <Bar admin={admin} />
          {admin ? <AdminApp h={h} /> : (
            <PortalShell>{!m ? <PortalHome /> : m[2] ? <ExamView k={m[1]} /> : <ToolIntro k={m[1]} />}</PortalShell>
          )}
        </div>
      </Gate>
      <ConfirmHost />
      <Toaster position="bottom-center" richColors closeButton />
    </TooltipProvider>
  )
}
