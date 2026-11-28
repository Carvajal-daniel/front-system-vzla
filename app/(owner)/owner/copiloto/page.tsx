import { Suspense } from "react";
import { NAV_LABELS } from "@/lib/nav-labels";
import { CopilotoClient } from "./_components/copiloto-client";

// Desativa a validação instant neste segmento cliente autenticado (evita aviso "Dropped segment")
export const instant = false;

export default function OwnerCopilotPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[calc(100dvh-9rem)] items-center justify-center text-xs text-ink-muted">
          Carregando {NAV_LABELS.assistant}…
        </div>
      }
    >
      <CopilotoClient />
    </Suspense>
  );
}
