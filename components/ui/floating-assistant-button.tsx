"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles } from "lucide-react";

/**
 * Atalho flutuante leve para o Copiloto IA (/owner/copiloto).
 * Posição fixa responsiva sem persistência em armazenamento do navegador:
 * ancorado no canto inferior direito por breakpoint, acima da bottom-nav no mobile e abaixo de modais (z-30).
 * Oculto automaticamente em /owner/copiloto.
 */
export function FloatingAssistantButton() {
  const pathname = usePathname();

  if (pathname === "/owner/copiloto" || pathname.startsWith("/owner/copiloto/")) {
    return null;
  }

  return (
    <Link
      href="/owner/copiloto"
      aria-label="Abrir Copiloto IA"
      title="Copiloto IA"
      className="fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 grid size-12 cursor-pointer select-none place-items-center rounded-full bg-accent text-accent-ink shadow-lg transition-[transform,opacity] duration-150 hover:opacity-95 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:right-6 lg:bottom-6"
    >
      <Sparkles className="size-5" strokeWidth={1.75} aria-hidden="true" />
    </Link>
  );
}
