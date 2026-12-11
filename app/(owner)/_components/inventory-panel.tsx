"use client";

import { useDeferredValue, useEffect, useRef, useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Boxes, ChevronDown, Download, FileSpreadsheet, MoreHorizontal, Package, Plus, Search, TriangleAlert, Wallet, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/components/ui/auth-guard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KpiCard, KpiCardSkeleton, type KpiCardVariant } from "@/components/ui/kpi-card";
import { usePageMotionReady } from "@/components/ui/page-motion";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { INVENTORY_CHANGED_EVENT } from "@/lib/api-client";
import { getCurrencyFormatter, getTodayIsoDateInTimezone } from "@/lib/format";
import { useLocale } from "@/lib/i18n/locale-context";
import {
  inventoryCategories, type InventoryCategory, type InventoryItem, type InventoryList, type InventoryMovement, type InventorySummary,
} from "@/lib/types/inventory";
import { InventoryOperationDialog, type InventoryOperation } from "./inventory-operation-dialog";
import { ownerControl, ownerField, ownerSection } from "./owner-modal";
import { SpreadsheetImport } from "./spreadsheet-import";
import { useOwnerInventory } from "./use-owner-inventory";

const tableCell = "px-4 py-3";
const tableTitle = tableCell + " font-semibold";

type StockCardTone = "blue" | "emerald" | "violet" | "critical";

const stockToneToVariant: Record<StockCardTone, KpiCardVariant> = {
  blue: "accent",
  emerald: "success",
  violet: "accent",
  critical: "danger",
};

function StockCard({
  title, value, icon: Icon, hint, onClick, tone = "blue",
}: {
  title: string;
  value: string;
  icon: LucideIcon;
  hint?: string;
  onClick?: () => void;
  tone?: StockCardTone;
}) {
  const isCritical = tone === "critical";
  return (
    <KpiCard
      variant={stockToneToVariant[tone]}
      valueTone={isCritical ? "danger" : "default"}
      label={title}
      icon={<Icon className="size-4" aria-hidden="true" />}
      value={<span data-motion="count" className="tabular-nums">{value}</span>}
      subtitle={
        hint ? (
          <span className={isCritical ? "font-semibold text-[var(--status-danger-ink)]" : undefined}>
            {hint}
          </span>
        ) : undefined
      }
      onClick={onClick}
      className={isCritical ? "motion-safe:animate-pulse border-[var(--status-danger-border)]" : undefined}
    />
  );
}

function RequestState({ result, onRetry }: { result: null | undefined; onRetry: () => void }) {
  const { t } = useLocale();
  if (result === undefined) return <p role="status" className="p-4 text-sm text-ink-muted">{t.common.loading}</p>;
  return <div role="alert" className="flex flex-wrap items-center gap-2 p-4 text-sm text-ink-muted">
    {t.errors.networkDescription}<Button type="button" variant="outline" size="sm" onClick={onRetry}>{t.common.retry}</Button>
  </div>;
}

function Pager({ page, hasMore, onChange }: { page: number; hasMore: boolean; onChange: (page: number) => void }) {
  const { t } = useLocale();
  return <div className="flex justify-end gap-2 border-t border-border-subtle p-3">
    <Button type="button" variant="outline" size="sm" disabled={page < 2} onClick={() => onChange(page - 1)}>{t.common.back}</Button>
    <Button type="button" variant="outline" size="sm" disabled={!hasMore} onClick={() => onChange(page + 1)}>{t.common.next}</Button>
  </div>;
}

function dateMinusDays(date: string, days: number) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - days)).toISOString().slice(0, 10);
}

function isLow(item: InventoryItem) {
  return item.currentStock > 0 && item.currentStock <= item.minStock;
}

export function InventoryPanel() {
  const { t, locale } = useLocale();
  const { session } = useSession();
  const { executive: x, finance: f } = t;
  const [view, setView] = useState<"items" | "movements">("items");
  const [category, setCategory] = useState<InventoryCategory | "">("");
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "critical" | "zero">("all");
  const [movementPeriod, setMovementPeriod] = useState<"all" | "30" | "90">("30");
  const [movementType, setMovementType] = useState<InventoryMovement["movementType"] | "">("");
  const [itemPage, setItemPage] = useState(1);
  const [movementPage, setMovementPage] = useState(1);
  const [historyItem, setHistoryItem] = useState<InventoryItem>();
  const [operation, setOperation] = useState<InventoryOperation | null>(null);
  const [importing, setImporting] = useState(false);
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState("");
  // Controla os menus do cabeçalho de forma mutuamente exclusiva (abrir um fecha o outro)
  const [openHeaderMenu, setOpenHeaderMenu] = useState<"movement" | "more" | null>(null);
  const headerMenusRef = useRef<HTMLDivElement>(null);
  const listSectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!openHeaderMenu) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (headerMenusRef.current && !headerMenusRef.current.contains(event.target as Node)) {
        setOpenHeaderMenu(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenHeaderMenu(null);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openHeaderMenu]);
  const deferredSearch = useDeferredValue(search);
  const query = new URLSearchParams({ page: String(itemPage), search: deferredSearch });
  if (category) query.set("category", category);
  if (stockFilter !== "all") query.set("lowStock", "true");
  const historyQuery = new URLSearchParams({ page: String(movementPage) });
  if (historyItem) historyQuery.set("itemId", historyItem.id);
  const summary = useOwnerInventory<InventorySummary>("/inventory/summary", revision);
  const products = useOwnerInventory<InventoryList<InventoryItem>>(view === "items" ? "/inventory/items?" + query : null, revision);
  const movements = useOwnerInventory<InventoryList<InventoryMovement>>(view === "movements" ? "/inventory/movements?" + historyQuery : null, revision);
  const isDefaultItemQuery =
    view === "items" &&
    search === "" &&
    category === "" &&
    stockFilter === "all" &&
    itemPage === 1;
  const isInitialLoading = summary === undefined || (isDefaultItemQuery && products === undefined);
  const isRefreshingList =
    !isInitialLoading &&
    ((view === "items" && products === undefined) ||
      (view === "movements" && movements === undefined));
  usePageMotionReady(!isInitialLoading);
  const today = summary?.today ?? getTodayIsoDateInTimezone(session.company.timezone);
  const number = new Intl.NumberFormat(locale);
  const currency = summary?.currency ?? session.company.currency ?? "BRL";
  const formatter = getCurrencyFormatter(locale, currency);
  const money = (cents: number) => formatter.format(cents / 100);
  const formatDate = new Intl.DateTimeFormat(locale, { dateStyle: "short", timeZone: "UTC" });
  const refresh = () => setRevision((n) => n + 1);

  // Atualiza tabela, KPIs e movimentações automaticamente quando o estoque muda em outro canal (ex.: WhatsApp)
  // ou quando o proprietário retorna à aba do painel.
  useEffect(() => {
    const onInventoryChanged = () => setRevision((n) => n + 1);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") setRevision((n) => n + 1);
    };
    window.addEventListener(INVENTORY_CHANGED_EVENT, onInventoryChanged);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener(INVENTORY_CHANGED_EVENT, onInventoryChanged);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  const visibleItems = (products?.items ?? []).filter((item) => {
    if (stockFilter === "low") return isLow(item);
    if (stockFilter === "critical" || stockFilter === "zero") return item.currentStock === 0;
    return true;
  });
  const visibleZeroCount = (products?.items ?? []).filter((item) => item.currentStock === 0).length;
  const movementStartDate = movementPeriod === "all" ? "" : dateMinusDays(today, Number(movementPeriod));
  const visibleMovements = (movements?.items ?? []).filter((entry) => {
    return (!movementType || entry.movementType === movementType) &&
      (!movementStartDate || entry.occurredOn.slice(0, 10) >= movementStartDate);
  });
  const scrollToList = () => listSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  function showAllItems() {
    setSearch("");
    setCategory("");
    setStockFilter("all");
    setItemPage(1);
    setView("items");
    scrollToList();
  }

  function showLowStockItems() {
    setSearch("");
    setCategory("");
    setStockFilter("low");
    setItemPage(1);
    setView("items");
    scrollToList();
  }

  function showMonthlyMovements() {
    setHistoryItem(undefined);
    setMovementPage(1);
    setView("movements");
    scrollToList();
  }

  function afterSave(message: string) {
    setOperation(null);
    setImporting(false);
    setNotice(message);
    refresh();
  }

  const handleExportCsv = () => {
    const es = locale === "es";
    if (!products || products.items.length === 0) {
      toast.warning(es ? "No hay artículos en el inventario para exportar." : "Não há itens no estoque para exportar.");
      return;
    }
    const headers = es
      ? ["Nombre", "Categoría", "Stock Actual", "Stock Mínimo", `Costo (${currency})`, `Precio Venta (${currency})`]
      : ["Nome", "Categoria", "Estoque Atual", "Estoque Mínimo", `Custo (${currency})`, `Preço Venda (${currency})`];
    const rows = products.items.map((it) => [
      `"${it.name.replace(/"/g, '""')}"`,
      `"${it.category}"`,
      it.currentStock,
      it.minStock,
      (it.costPriceCents / 100).toFixed(2),
      it.salePriceCents ? (it.salePriceCents / 100).toFixed(2) : "—",
    ].join(","));
    const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `estoque_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(es ? "¡Inventario exportado en CSV con éxito!" : "Estoque exportado em CSV com sucesso!");
  };

  return <div className="space-y-5">
    {operation && <InventoryOperationDialog operation={operation} today={today} onClose={() => setOperation(null)} onSaved={afterSave} />}
    {importing && <SpreadsheetImport kind="inventory" today={today} onClose={() => setImporting(false)} onImported={afterSave} />}
    <header className="relative z-20 flex flex-wrap items-center justify-between gap-3 overflow-visible rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs sm:p-5">
      <div><h1 className="text-xl font-semibold text-ink sm:text-2xl text-balance">{x.stock}</h1><p className="mt-1 text-sm text-ink-secondary">{locale === "es" ? "Productos e insumos" : "Produtos e insumos"}</p></div>
      <div ref={headerMenusRef} className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <button
            type="button"
            aria-expanded={openHeaderMenu === "movement"}
            aria-haspopup="menu"
            onClick={() => setOpenHeaderMenu((current) => (current === "movement" ? null : "movement"))}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-accent"
          >
            <span>{locale === "es" ? "Movimientos" : "Movimentar"}</span>
            <ChevronDown className={`h-4 w-4 shrink-0 text-ink-muted transition-transform ${openHeaderMenu === "movement" ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
          {openHeaderMenu === "movement" && (
            <div role="menu" className="absolute right-0 top-full z-50 mt-1.5 grid min-w-48 gap-1 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-xl">
              <button type="button" role="menuitem" onClick={() => { setOpenHeaderMenu(null); setOperation({ kind: "movement", mode: "in" }); }} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-muted"><ArrowDownToLine size={15} className="text-emerald-600 dark:text-emerald-400" />{x.registerIn}</button>
              <button type="button" role="menuitem" onClick={() => { setOpenHeaderMenu(null); setOperation({ kind: "movement", mode: "out" }); }} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-muted"><ArrowUpFromLine size={15} className="text-rose-600 dark:text-rose-400" />{x.registerOut}</button>
              <button type="button" role="menuitem" onClick={() => { setOpenHeaderMenu(null); setOperation({ kind: "movement", mode: "adjust" }); }} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-muted"><MoreHorizontal size={15} className="text-amber-600 dark:text-amber-400" />{x.adjustment}</button>
            </div>
          )}
        </div>
        <div className="relative">
          <button
            type="button"
            aria-label={locale === "es" ? "Más opciones" : "Mais opções"}
            aria-expanded={openHeaderMenu === "more"}
            aria-haspopup="menu"
            onClick={() => setOpenHeaderMenu((current) => (current === "more" ? null : "more"))}
            className="grid size-8 cursor-pointer place-items-center rounded-lg border border-border bg-background text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-accent"
          >
            <MoreHorizontal size={16} />
          </button>
          {openHeaderMenu === "more" && (
            <div role="menu" className="absolute right-0 top-full z-50 mt-1.5 grid min-w-44 gap-1 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-xl">
              <button type="button" role="menuitem" onClick={() => { setOpenHeaderMenu(null); setImporting(true); }} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-muted"><FileSpreadsheet size={15} className="text-indigo-600 dark:text-indigo-400" />{x.importSheet}</button>
              <button type="button" role="menuitem" onClick={() => { setOpenHeaderMenu(null); handleExportCsv(); }} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-muted"><Download size={15} className="text-emerald-600 dark:text-emerald-400" />{locale === "es" ? "Exportar CSV" : "Salvar em CSV"}</button>
            </div>
          )}
        </div>
        <Button type="button" size="sm" onClick={() => { setOpenHeaderMenu(null); setOperation({ kind: "item" }); }}><Plus aria-hidden="true" />{x.newItem}</Button>
      </div>
    </header>
    {notice && <p role="status" className="rounded-lg border border-border-subtle bg-subtle px-4 py-2 text-sm font-medium text-ink">{notice}</p>}
    {isInitialLoading ? (
      <div className="space-y-5" aria-busy="true" aria-label={t.common.loading}>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((idx) => (
            <KpiCardSkeleton key={idx} />
          ))}
        </div>
        <div className="h-16 animate-pulse rounded-2xl border border-border-subtle bg-surface" />
        <div className="h-72 animate-pulse rounded-2xl border border-border-subtle bg-surface" />
      </div>
    ) : (
      <div className={`space-y-5 transition-opacity duration-[250ms] ${isRefreshingList ? "opacity-65" : "opacity-100"}`} aria-busy={isRefreshingList}>
        {summary ? <section data-motion-block="1" className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label={f.summaryTitle}>
          <StockCard title={x.totalItems} icon={Package} value={number.format(summary.totalItems)} tone="blue" onClick={showAllItems} />
          <StockCard title={x.stockCost} icon={Wallet} value={money(summary.stockCostCents)} tone="emerald" />
          <StockCard title={x.lowItems} icon={TriangleAlert} value={number.format(summary.lowStockItems)}
            tone={summary.lowStockItems > 0 ? "critical" : "emerald"}
            hint={summary.lowStockItems === 0 ? (locale === "es" ? "Todo al día" : "Tudo em dia") : (locale === "es" ? "Atención: reponer stock" : "Atenção: repor estoque")} onClick={showLowStockItems} />
          <StockCard title={x.monthlyOut} icon={Boxes} value={number.format(summary.outgoingMovements)} tone="violet"
            hint={x.monthlySales + " · " + money(summary.salesCents)} onClick={showMonthlyMovements} />
        </section> : <div className={ownerSection}><RequestState result={summary} onRetry={refresh} /></div>}
        <section ref={listSectionRef} className={ownerSection}>
          <div data-motion-block="2">
            <div className="flex flex-wrap gap-2 border-b border-border-subtle p-4">
              <Button type="button" size="sm" variant={view === "items" ? "default" : "outline"} aria-pressed={view === "items"}
                onClick={() => setView("items")}>{x.inventoryItems}</Button>
              <Button type="button" size="sm" variant={view === "movements" ? "default" : "outline"} aria-pressed={view === "movements"}
                onClick={() => { setHistoryItem(undefined); setMovementPage(1); setView("movements"); }}>{x.inventoryHistory}</Button>
            </div>
          </div>
          <div data-motion-block="3">
      {view === "items" ? <>
        <div className="flex flex-wrap items-end gap-3 border-b border-border-subtle bg-subtle/40 px-4 py-3">
          <label className={ownerField + " min-w-48 flex-1"}>{x.inventorySearch}
            <span className="relative block"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" /><Input aria-label={x.inventorySearch} className="ps-9" maxLength={100} value={search} onChange={(event) => { setSearch(event.target.value); setItemPage(1); }} /></span>
          </label>
          <div className={ownerField}><span>{f.expenseCategory}</span>
            <Select value={category || null} onValueChange={(value) => { setCategory((value ?? "") as InventoryCategory | ""); setItemPage(1); }}>
              <SelectTrigger className={ownerControl + " min-w-44"}><SelectValue placeholder={x.allItems} /></SelectTrigger>
              <SelectContent>{inventoryCategories.map((type) => <SelectItem key={type} value={type}>{x.categories[type]}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div role="group" aria-label={locale === "es" ? "Estado del inventario" : "Status do estoque"} className="flex flex-wrap gap-1.5">
            {([
              ["all", locale === "es" ? "Todos" : "Todos", summary?.totalItems ?? 0],
              ["low", locale === "es" ? "Bajo" : "Baixo", summary?.lowStockItems ?? 0],
              ["critical", locale === "es" ? "Crítico" : "Crítico", visibleZeroCount],
              ["zero", locale === "es" ? "Sin stock" : "Zerado", visibleZeroCount],
            ] as const).map(([status, label, count]) => <Button key={status} type="button" size="sm" variant={stockFilter === status ? "default" : "outline"} aria-pressed={stockFilter === status} onClick={() => { setStockFilter(status); setItemPage(1); }}>
              {label}<span className={stockFilter === status ? "rounded-full bg-primary-foreground/15 px-1.5 tabular-nums" : "rounded-full bg-muted px-1.5 tabular-nums"}>{number.format(count)}</span>
            </Button>)}
          </div>
        </div>
        {products ? <>
          {!visibleItems.length ? <p className="p-4 text-sm text-ink-muted">{f.noDataPeriod}</p> : <>
            <div className="hidden max-h-[min(62vh,40rem)] overflow-auto md:block">
            <table className="w-full min-w-[49rem] text-left text-xs">
              <thead className="sticky top-0 z-10 bg-subtle text-ink-secondary"><tr>
                {[x.name, f.expenseCategory, x.stockQty, x.costPrice, x.salePrice, locale === "es" ? "Margen" : "Margem", locale === "es" ? "Acciones" : "Ações"].map((title) =>
                  <th scope="col" key={title} className={tableTitle}>{title}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-border-subtle text-ink">
                {visibleItems.map((item) => {
                  const critical = item.currentStock === 0;
                  const low = isLow(item);
                  const margin = item.salePriceCents && item.salePriceCents > 0
                    ? Math.round(((item.salePriceCents - item.costPriceCents) / item.salePriceCents) * 100)
                    : null;
                  return <tr key={item.id}>
                    <th scope="row" className="px-4 py-2 font-semibold">
                      {item.name}{item.sku && <span className="block font-normal text-ink-muted">{item.sku}</span>}
                      {item.description && <p className="mt-1 max-w-64 whitespace-pre-line break-words font-normal text-ink-secondary">{item.description}</p>}
                    </th>
                    <td className="px-4 py-2 text-ink-secondary">{x.categories[item.category]}</td>
                    <td className="px-4 py-2 text-right whitespace-nowrap tabular-nums">
                      <span className="font-semibold">{number.format(item.currentStock)} {item.unit}</span>
                      {(critical || low) && <span className={"ms-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium " + (critical ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground")}><TriangleAlert size={12} aria-hidden="true" />{critical ? x.criticalStock : x.lowStock}</span>}
                      <p className="text-ink-muted">{locale === "es" ? "mín." : "mín."} {number.format(item.minStock)}</p>
                    </td>
                    <td className="px-4 py-2 text-right whitespace-nowrap tabular-nums">{money(item.costPriceCents)}</td>
                    <td className="px-4 py-2 text-right whitespace-nowrap tabular-nums">{item.salePriceCents == null ? "—" : money(item.salePriceCents)}</td>
                    <td className="px-4 py-2 text-right whitespace-nowrap tabular-nums">{margin == null ? "—" : `${number.format(margin)}%`}</td>
                    <td className="px-3 py-2"><div className="flex items-center justify-end gap-1">
                      <Button type="button" size="icon-sm" variant="ghost" aria-label={`${x.registerIn} · ${item.name}`} title={x.registerIn} onClick={() => setOperation({ kind: "movement", mode: "in", item })}><ArrowDownToLine aria-hidden="true" /></Button>
                      <Button type="button" size="icon-sm" variant="ghost" aria-label={`${x.registerOut} · ${item.name}`} title={x.registerOut} onClick={() => setOperation({ kind: "movement", mode: "out", item })}><ArrowUpFromLine aria-hidden="true" /></Button>
                      <details className="group relative"><summary aria-label={`${locale === "es" ? "Más acciones" : "Mais ações"} · ${item.name}`} className="grid size-7 cursor-pointer list-none place-items-center rounded-lg text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden"><MoreHorizontal size={16} /></summary>
                        <div className="absolute right-0 z-30 mt-1 grid min-w-52 gap-1 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg">
                          <button type="button" onClick={() => setOperation({ kind: "movement", mode: "adjust", item })} className="min-h-9 rounded-lg px-2 text-left text-sm hover:bg-muted">{x.adjustment}</button>
                          <button type="button" onClick={() => setOperation({ kind: "item", item })} className="min-h-9 rounded-lg px-2 text-left text-sm hover:bg-muted">{t.common.edit}</button>
                          <button type="button" onClick={() => setOperation({ kind: "minimum", item })} className="min-h-9 rounded-lg px-2 text-left text-sm hover:bg-muted">{x.alertMinimum}</button>
                          <button type="button" onClick={() => { setHistoryItem(item); setMovementPage(1); setView("movements"); }} className="min-h-9 rounded-lg px-2 text-left text-sm hover:bg-muted">{x.inventoryHistory}</button>
                          <button type="button" onClick={() => setOperation({ kind: "archive", item })} className="min-h-9 rounded-lg px-2 text-left text-sm text-destructive hover:bg-destructive/10">{x.archiveItem}</button>
                        </div>
                      </details>
                      </div>
                    </td>
                  </tr>;
                })}
              </tbody>
            </table>
            </div>
            <ul className="divide-y divide-border-subtle md:hidden">
              {visibleItems.map((item) => {
                const critical = item.currentStock === 0;
                const low = isLow(item);
                return <li key={item.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="break-words text-sm font-semibold">{item.name}</p>{item.sku && <p className="text-xs text-ink-muted">{item.sku}</p>}{(critical || low) && <span className={"mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs " + (critical ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground")}><TriangleAlert size={12} aria-hidden="true" />{critical ? x.criticalStock : x.lowStock}</span>}</div><p className="shrink-0 text-right text-sm font-semibold tabular-nums">{number.format(item.currentStock)} {item.unit}<span className="block text-xs font-normal text-ink-muted">mín. {number.format(item.minStock)}</span></p></div>
                  {item.description && <p className="whitespace-pre-line break-words text-xs text-ink-secondary">{item.description}</p>}
                  <div className="flex items-center justify-between gap-2"><p className="text-xs text-ink-secondary">{x.categories[item.category]} · {money(item.costPriceCents)}{item.salePriceCents == null ? "" : ` · ${money(item.salePriceCents)}`}</p><div className="flex items-center gap-1">
                    <Button type="button" size="icon-sm" variant="ghost" aria-label={`${x.registerIn} · ${item.name}`} title={x.registerIn} onClick={() => setOperation({ kind: "movement", mode: "in", item })}><ArrowDownToLine aria-hidden="true" /></Button>
                    <Button type="button" size="icon-sm" variant="ghost" aria-label={`${x.registerOut} · ${item.name}`} title={x.registerOut} onClick={() => setOperation({ kind: "movement", mode: "out", item })}><ArrowUpFromLine aria-hidden="true" /></Button>
                    <details className="group relative">
                      <summary aria-label={`${locale === "es" ? "Más acciones" : "Mais ações"} · ${item.name}`} className="grid size-7 cursor-pointer list-none place-items-center rounded-lg hover:bg-muted focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden"><MoreHorizontal size={16} /></summary>
                      <div className="absolute right-0 z-30 mt-1 grid min-w-48 gap-1 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg">
                        <button type="button" onClick={() => setOperation({ kind: "movement", mode: "adjust", item })} className="min-h-9 rounded-lg px-2 text-left text-sm hover:bg-muted">{x.adjustment}</button>
                        <button type="button" onClick={() => setOperation({ kind: "item", item })} className="min-h-9 rounded-lg px-2 text-left text-sm hover:bg-muted">{t.common.edit}</button>
                        <button type="button" onClick={() => setOperation({ kind: "minimum", item })} className="min-h-9 rounded-lg px-2 text-left text-sm hover:bg-muted">{x.alertMinimum}</button>
                        <button type="button" onClick={() => { setHistoryItem(item); setMovementPage(1); setView("movements"); }} className="min-h-9 rounded-lg px-2 text-left text-sm hover:bg-muted">{x.inventoryHistory}</button>
                        <button type="button" onClick={() => setOperation({ kind: "archive", item })} className="min-h-9 rounded-lg px-2 text-left text-sm text-destructive hover:bg-destructive/10">{x.archiveItem}</button>
                      </div>
                    </details>
                  </div></div>
                </li>;
              })}
            </ul>
          </>}
          {(itemPage > 1 || products.hasMore) && <Pager page={itemPage} hasMore={products.hasMore} onChange={setItemPage} />}
        </> : <RequestState result={products} onRetry={refresh} />}
      </> : <>
        {historyItem && <p className="px-4 py-3 text-sm font-semibold">{historyItem.name}</p>}
        <div className="flex flex-wrap gap-2 border-b border-border-subtle bg-subtle/40 px-4 py-3">
          <label className={ownerField}>{locale === "es" ? "Período" : "Período"}
            <Select value={movementPeriod} onValueChange={(value) => setMovementPeriod((value ?? "30") as "all" | "30" | "90")}>
              <SelectTrigger className={ownerControl + " min-w-36"}><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="30">{locale === "es" ? "Últimos 30 días" : "Últimos 30 dias"}</SelectItem><SelectItem value="90">{locale === "es" ? "Últimos 90 días" : "Últimos 90 dias"}</SelectItem><SelectItem value="all">{locale === "es" ? "Todo el período" : "Todo o período"}</SelectItem></SelectContent>
            </Select>
          </label>
          <label className={ownerField}>{locale === "es" ? "Tipo" : "Tipo"}
            <Select value={movementType || "all"} onValueChange={(value) => setMovementType((value === "all" ? "" : value) as InventoryMovement["movementType"] | "")}>
              <SelectTrigger className={ownerControl + " min-w-44"}><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">{locale === "es" ? "Todos los tipos" : "Todos os tipos"}</SelectItem>{(["PURCHASE_IN", "SALE_OUT", "COLLABORATOR_WITHDRAWAL", "INTERNAL_CONSUMPTION", "ADJUSTMENT"] as const).map((type) => <SelectItem key={type} value={type}>{x.movements[type]}</SelectItem>)}</SelectContent>
            </Select>
          </label>
        </div>
        {movements ? <>
          {!visibleMovements.length ? <p className="p-4 text-sm text-ink-muted">{f.noDataPeriod}</p> :
            <ul className="divide-y divide-border-subtle text-sm">
              {visibleMovements.map((entry) => <li key={entry.id}
                className="grid gap-3 px-4 py-2.5 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 break-words font-semibold">{entry.stockDelta > 0 ? <ArrowDownToLine className="size-4 shrink-0 text-ink-secondary" aria-hidden="true" /> : entry.stockDelta < 0 ? <ArrowUpFromLine className="size-4 shrink-0 text-ink-secondary" aria-hidden="true" /> : <MoreHorizontal className="size-4 shrink-0 text-ink-secondary" aria-hidden="true" />}{entry.itemName}</p>
                  <p className="text-xs text-ink-secondary">
                    {x.movements[entry.movementType]} · {formatDate.format(new Date(entry.occurredOn))}
                    {entry.collaboratorName && " · " + entry.collaboratorName}
                    {entry.paymentMethod && " · " + f.paymentMethods[entry.paymentMethod]}
                  </p>
                  {entry.financeReferenceType && <p className="text-xs text-ink-secondary">{x.stockFinanceLink}</p>}
                  {entry.notes && <p className="break-words text-xs text-ink-muted">{entry.notes}</p>}
                </div>
                <p className="whitespace-nowrap text-xs tabular-nums"><strong>{entry.stockDelta > 0 ? "+" : ""}{number.format(entry.stockDelta)}</strong>
                  {" · "}{money(entry.totalAmountCents)}</p>
                {entry.reversed || entry.reversesMovementId ? <span className="text-xs text-ink-muted">
                  {entry.reversed ? x.reversed : x.movementReversal}
                </span> : <Button type="button" variant="outline" size="sm"
                  onClick={() => setOperation({ kind: "reverse", movement: entry })}>{x.reverse}</Button>}
              </li>)}
            </ul>}
          {(movementPage > 1 || movements.hasMore) && <Pager page={movementPage} hasMore={movements.hasMore} onChange={setMovementPage} />}
        </> : <RequestState result={movements} onRetry={refresh} />}
      </>}
          </div>
        </section>
      </div>
    )}
  </div>;
}
