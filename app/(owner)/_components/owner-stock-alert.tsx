"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { useSession } from "@/components/ui/auth-guard";
import { Button } from "@/components/ui/button";
import { apiRequest, INVENTORY_CHANGED_EVENT } from "@/lib/api-client";
import { useLocale } from "@/lib/i18n/locale-context";
import type { InventoryItem, InventoryList } from "@/lib/types/inventory";

export function OwnerStockAlert() {
  const { session } = useSession();
  return <StockAlert key={`${session.companyId}:${session.id}`} />;
}

function StockAlert() {
  const { locale, t } = useLocale();
  const [items, setItems] = useState<InventoryItem[]>([]);
  // Dispensa o card inteiro em memória na sessão atual (retorna após F5 se ainda houver alerta).
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let controller: AbortController | undefined;

    async function refresh() {
      if (document.visibilityState === "hidden") return;
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      try {
        const nextItems: InventoryItem[] = [];
        let page = 1;
        let hasMore: boolean;
        do {
          const result: InventoryList<InventoryItem> = await apiRequest("/inventory/items", {
            query: { lowStock: true, page },
            signal,
          });
          nextItems.push(...result.items);
          hasMore = result.hasMore;
          page += 1;
        } while (hasMore && !signal.aborted);

        if (!signal.aborted) {
          setItems(nextItems);
        }
      } catch {
        // Mantém o último estoque disponível até a próxima consulta.
      }
    }

    void refresh();
    const interval = window.setInterval(refresh, 45_000);
    window.addEventListener(INVENTORY_CHANGED_EVENT, refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller?.abort();
      window.clearInterval(interval);
      window.removeEventListener(INVENTORY_CHANGED_EVENT, refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  // Prioriza itens zerados (vermelho) antes dos críticos (laranja), preservando a ordem relativa.
  const visible = items
    .filter((product) => product.currentStock <= product.minStock)
    .sort((a, b) => Number(a.currentStock > 0) - Number(b.currentStock > 0));
  if (dismissed || visible.length === 0) return null;

  const hasEmpty = visible.some((product) => product.currentStock === 0);
  const single = visible.length === 1 ? visible[0] : null;
  // Base 100% opaca (bg-card) com camada interna colorida para evitar vazamento visual da Agenda.
  const cardBorder = hasEmpty ? "border-destructive" : "border-amber-500";
  const innerSurface = hasEmpty ? "bg-destructive/20" : "bg-amber-500/20";
  const heading = hasEmpty
    ? "text-red-700 dark:text-red-400"
    : "text-amber-700 dark:text-amber-400";
  const dismiss = () => setDismissed(true);
  const number = new Intl.NumberFormat(locale);
  const severity = single
    ? hasEmpty
      ? locale === "es" ? "Sin existencias" : "Estoque zerado"
      : locale === "es" ? "Existencias críticas" : "Estoque crítico"
    : hasEmpty
      ? locale === "es"
        ? `Stock en alerta (${visible.length})`
        : `Estoque em alerta (${visible.length})`
      : locale === "es"
        ? `Existencias críticas (${visible.length})`
        : `Estoque crítico (${visible.length})`;
  const title = `${hasEmpty ? "🚨" : "⚠️"} ${severity}`;
  const singleDescription = single?.description?.trim();

  return (
    <aside
      aria-label={severity}
      aria-live="polite"
      className={`fixed bottom-20 right-4 z-50 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border-2 border-l-4 bg-card shadow-lg backdrop-blur-none max-lg:bottom-[calc(8.75rem+env(safe-area-inset-bottom))] ${cardBorder}`}
    >
      <div className={`p-4 ${innerSurface}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className={`text-sm font-semibold ${heading}`}>{title}</p>
            {single ? (
              <div className="space-y-1">
                <p className="break-words text-sm font-semibold text-ink">{single.name}</p>
                {singleDescription && (
                  <p className="line-clamp-2 break-words text-xs text-ink-secondary">
                    {singleDescription}
                  </p>
                )}
                <p className="text-xs tabular-nums text-ink-secondary">
                  {number.format(single.currentStock)} {single.unit} · mínimo{" "}
                  {number.format(single.minStock)}
                </p>
              </div>
            ) : (
              <ul className="max-h-48 space-y-2 overflow-y-auto pr-1">
                {visible.map((product) => {
                  const isZero = product.currentStock === 0;
                  const desc = product.description?.trim();
                  return (
                    <li
                      key={product.id}
                      className="space-y-0.5 border-b border-border-subtle/60 pb-1.5 last:border-b-0 last:pb-0"
                    >
                      <p className="break-words text-xs font-semibold text-ink">
                        <span aria-hidden="true" className="mr-1">
                          {isZero ? "🚨" : "⚠️"}
                        </span>
                        {product.name}
                      </p>
                      {desc && (
                        <p className="line-clamp-1 break-words text-[11px] text-ink-secondary">
                          {desc}
                        </p>
                      )}
                      <p className="text-[11px] tabular-nums text-ink-secondary">
                        {number.format(product.currentStock)} {product.unit} · mín.{" "}
                        {number.format(product.minStock)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="pt-1">
              <Link
                href="/owner/estoque"
                onClick={dismiss}
                className="inline-block rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink"
              >
                {locale === "es" ? "Abrir inventario" : "Abrir estoque"}
              </Link>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`${t.common.close} · ${severity}`}
            className="-mt-1 -mr-1 shrink-0"
            onClick={dismiss}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
      </div>
    </aside>
  );
}
