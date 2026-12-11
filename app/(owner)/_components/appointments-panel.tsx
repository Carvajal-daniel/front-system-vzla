"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useSession } from "@/components/ui/auth-guard";
import { AgendaWorkspace } from "@/components/ui/agenda-workspace";
import { parseAgendaDate } from "@/lib/agenda";

// Carrega o diálogo pesado de comanda/recibo sob demanda (apenas ao clicar), preservando suas animações.
const ReceiptDialog = dynamic(
  () => import("./receipt-dialog").then((mod) => mod.ReceiptDialog),
  { ssr: false },
);

export function AppointmentsPanel() {
  const { session } = useSession();
  const initialDate = parseAgendaDate(useSearchParams().get("date"));
  return (
    <div className="h-full min-h-0 min-w-0">
      <AgendaWorkspace
        key={initialDate}
        session={session}
        initialDate={initialDate}
        renderReceipt={(props) => <ReceiptDialog {...props} allowOnlinePix />}
      />
    </div>
  );
}
