"use client";

import { apiRequest } from "@/lib/api-client";
import { displayCompanyRating, type OwnerAppearance } from "@/lib/company-settings";
import { CompanyRating } from "@/components/ui/company-rating";
import { useCompanySettings } from "@/lib/use-company-settings";
import { useGooglePlace } from "@/lib/use-google-place";
import {
  WHATSAPP_CONNECTION_UPDATED_EVENT,
  whatsappConnectionApi,
  type EvolutionConnectionStatus,
  type WhatsAppConnectionUpdatedDetail,
} from "@/lib/whatsapp-connection";
import { Popover } from "@base-ui/react/popover";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { Toaster } from "sonner";
import { useEffect, useState } from "react";
import {
  Ban,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronDown,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Receipt,
  Settings,
  Sun,
  Moon,
  Sparkles,
  UserPlus,
  Users,
  Wallet,
  Wrench,
  X,
} from "lucide-react";
import { useLocale } from "@/lib/i18n/locale-context";
import { applyDashboardTheme, useTheme } from "@/lib/theme-context";
import { useSidebarCollapsed } from "@/lib/use-sidebar-collapsed";

import { useSession } from "@/components/ui/auth-guard";
import { CompanyAvatar } from "@/components/ui/company-avatar";
import { NotificationsBell } from "@/components/ui/notifications-bell";
import { PlanUsagePopover } from "@/components/ui/plan-usage-popover";
import { StatusDot } from "@/components/ui/status-badge";
import { FloatingAssistantButton } from "@/components/ui/floating-assistant-button";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";

const sidebarActive = "bg-accent/10 text-accent font-semibold";
const sidebarInactive = "text-[var(--ink-secondary)] hover:bg-subtle hover:text-ink";
const sidebarActiveDot = <span aria-hidden="true" className="ml-auto block size-1.5 shrink-0 rounded-full bg-accent" />;

function QuickCreateDropdown({
  product,
  compact = false,
  align = "left",
  label,
}: {
  product: any;
  compact?: boolean;
  align?: "left" | "right";
  label?: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={label ?? product.quickCreate}
        title={label ?? product.quickCreate}
        className={
          compact
            ? "grid min-h-11 min-w-11 md:min-h-9 md:min-w-9 md:h-9 md:w-9 place-items-center rounded-lg bg-accent text-accent-ink hover:bg-accent-hover transition-colors cursor-pointer shadow-xs"
            : "inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-accent-ink hover:bg-accent-hover transition-colors cursor-pointer shadow-xs whitespace-nowrap"
        }
      >
        <Plus size={compact ? 16 : 14} aria-hidden="true" />
        {!compact && (
          <>
            <span>{label ?? product.quickCreate}</span>
            <ChevronDown size={12} aria-hidden="true" className={`transition-transform ${open ? "rotate-180" : ""}`} />
          </>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div
            role="menu"
            className={`absolute ${
              align === "right" ? "right-0" : "left-0"
            } top-full mt-1.5 z-40 w-56 rounded-xl border border-border-subtle bg-surface p-1.5 shadow-xl text-xs space-y-0.5`}
          >
            <Link
              href="/owner/appointments?action=new-appointment"
              onClick={() => setOpen(false)}
              className="flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-2 font-medium text-ink hover:bg-subtle transition-colors"
            >
              <CalendarDays size={14} className="text-accent shrink-0" aria-hidden="true" />
              <span>{product.newAppointment}</span>
            </Link>
            <Link
              href="/owner/appointments?action=new-block"
              onClick={() => setOpen(false)}
              className="flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-2 font-medium text-ink hover:bg-subtle transition-colors"
            >
              <Ban size={14} className="text-[var(--status-danger)] shrink-0" aria-hidden="true" />
              <span>{product.blockAgenda}</span>
            </Link>
            <Link
              href="/owner/finance?action=new-sale"
              onClick={() => setOpen(false)}
              className="flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-2 font-medium text-ink hover:bg-subtle transition-colors"
            >
              <Receipt size={14} className="text-[var(--status-success)] shrink-0" aria-hidden="true" />
              <span>{product.newOrder}</span>
            </Link>
            <Link
              href="/owner/clients?action=new-client"
              onClick={() => setOpen(false)}
              className="flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-2 font-medium text-ink hover:bg-subtle transition-colors"
            >
              <UserPlus size={14} className="text-accent shrink-0" aria-hidden="true" />
              <span>{product.newClient}</span>
            </Link>
            <Link
              href="/owner/finance/payables?action=new-payable"
              onClick={() => setOpen(false)}
              className="flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-2 font-medium text-ink hover:bg-subtle transition-colors"
            >
              <Wallet size={14} className="text-[var(--status-warning)] shrink-0" aria-hidden="true" />
              <span>{product.newPayable}</span>
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function OwnerShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();
  const { t, locale, setLocale } = useLocale();
  const { mode, palette, setMode, setPalette } = useTheme();
  const { session, logout } = useSession();
  const { settings } = useCompanySettings(session.company.id);
  const onSettingsPage = pathname === "/owner/settings";
  const { place: googlePlace } = useGooglePlace(session.company.id, onSettingsPage ? null : settings.googlePlaceId, { summary: true });
  const companyRating = onSettingsPage ? settings.rating : displayCompanyRating(settings, googlePlace);

  useEffect(() => {
    applyDashboardTheme(mode, palette);
  }, [mode, palette]);

  useEffect(() => () => {
    const root = document.documentElement;
    delete root.dataset.theme;
    delete root.dataset.palette;
    root.classList.remove("dark");
  }, []);

  useEffect(() => {
    const request = new AbortController();
    const cached = () => {
      try {
        return ["atelier_agenda_theme_mode", "atelier_agenda_theme_palette", "atelier_agenda_locale"]
          .map((key) => localStorage.getItem(key)).join("|");
      } catch {
        return "";
      }
    };
    const before = cached();
    void apiRequest<{ appearance: OwnerAppearance | null }>("/companies/me/settings/appearance", { signal: request.signal })
      .then(({ appearance }) => {
        if (!appearance || request.signal.aborted || cached() !== before) return;
        setMode(appearance.mode);
        setPalette(appearance.palette);
        setLocale(appearance.locale);
      }).catch(() => undefined);
    return () => request.abort();
  }, [session.company.id, setLocale, setMode, setPalette]);
  const { collapsed, toggle } = useSidebarCollapsed();
  const { product } = t;
  const [activeGroup, setActiveGroup] = useState<string | null>(pathname === "/owner/clube" ? "clients" : "agenda");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [flyout, setFlyout] = useState<{ group: string; pathname: string } | null>(null);
  const [whatsappState, setWhatsappState] = useState<EvolutionConnectionStatus | null>(null);
  const [whatsappLoading, setWhatsappLoading] = useState(true);
  const [whatsappRefresh, setWhatsappRefresh] = useState(0);
  const isAgendaPage = pathname === "/owner/appointments" || pathname === "/owner/agenda";
  const whatsappConnected = whatsappState === "CONNECTED";
  const whatsappPending = whatsappState === "QRCODE_PENDING";
  const whatsappStatus = whatsappLoading
    ? t.common.loading
    : whatsappState === null
      ? (locale === "es" ? "Estado no disponible" : "Status indisponível")
      : whatsappConnected
        ? product.whatsappConnected
        : whatsappPending
          ? (locale === "es" ? "Esperando QR Code" : "Aguardando QR Code")
          : product.whatsappDisconnected;

  useEffect(() => {
    const request = new AbortController();
    // Lê o status oficial do canal Evolution em /v1/whatsapp/channels/status (mesma fonte da tela /owner/settings/whatsapp),
    // com fallback para /v1/whatsapp/connection caso o tenant ainda não tenha registro em tenant_whatsapp_channels.
    void whatsappConnectionApi
      .getChannelsStatus(request.signal)
      .then(async (channelsResponse) => {
        if (request.signal.aborted) return;
        const evolutionChannel = channelsResponse.channels.find(
          (channel) => channel.provider === "EVOLUTION",
        );
        if (evolutionChannel) {
          setWhatsappState(evolutionChannel.status);
          return;
        }
        const legacyConnection = await whatsappConnectionApi.get(request.signal);
        if (!request.signal.aborted) {
          setWhatsappState(legacyConnection.evolution.status);
        }
      })
      .catch(() => {
        if (!request.signal.aborted) setWhatsappState(null);
      })
      .finally(() => {
        if (!request.signal.aborted) setWhatsappLoading(false);
      });
    return () => request.abort();
  }, [session.company.id, whatsappRefresh]);

  useEffect(() => {
    const handleConnectionUpdated = (event: Event) => {
      const detail = (
        event as CustomEvent<WhatsAppConnectionUpdatedDetail | undefined>
      ).detail;
      if (detail?.status) {
        setWhatsappState(detail.status);
        setWhatsappLoading(false);
      }
      setWhatsappRefresh((value) => value + 1);
    };
    window.addEventListener(WHATSAPP_CONNECTION_UPDATED_EVENT, handleConnectionUpdated);
    return () => {
      window.removeEventListener(WHATSAPP_CONNECTION_UPDATED_EVENT, handleConnectionUpdated);
    };
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const navGroups = [
    { key: "agenda", label: product.agenda, icon: CalendarDays, items: [
      { href: "/owner/appointments", label: product.calendar },
      { href: "/owner/blocks", label: product.blocks },
      { href: "/owner/appointments/list", label: product.listing },
      { href: "/owner/appointments/restore", label: product.restore },
    ] },
    { key: "finance", label: product.finance, icon: Wallet, items: [
      { href: "/owner/finance", label: product.overviewReceipts },
      { href: "/owner/finance/commissions", label: product.commissionsAdvances },
      { href: "/owner/finance/payables", label: product.accounts },
      { href: "/owner/finance/statement", label: product.cashStatement },
      { href: "/owner/finance/payment-methods", label: product.paymentMethods },
      { href: "/owner/finance/online-payments", label: product.onlinePayment },
    ] },
    { key: "clients", label: product.clients, icon: Users, items: [
      { href: "/owner/clients", label: product.clientBase },
      { href: "/owner/clients/churn", label: product.inactiveClients },
      { href: "/owner/clients/birthdays", label: product.birthdays },
      { href: "/owner/clients/returns", label: product.returns },
      { href: "/owner/clients/loyalty", label: product.loyalty },
      { href: "/owner/clube", label: product.club },
    ] },
    { key: "services", label: product.services, icon: Wrench, items: [
      { href: "/owner/services", label: product.serviceListing },
      { href: "/owner/services/categories", label: product.categories },
      { href: "/owner/services/packages", label: product.packages },
    ] },
    { key: "inventory", label: product.productsInventory, icon: Package, items: [
      { href: "/owner/inventory", label: product.productListingMovements },
      { href: "/owner/inventory/categories", label: product.categories },
      { href: "/owner/inventory/suppliers", label: product.suppliers },
      { href: "/owner/inventory/purchase-orders", label: product.purchaseOrders },
    ] },
    { key: "team", label: product.team, icon: Users, items: [
      { href: "/owner/team", label: product.professionalsList },
    ] },
    { key: "reports", label: product.reports, icon: ChartNoAxesCombined, items: [
      { href: "/owner/dashboard", label: "Dashboard Executivo" },
      { href: "/owner/reports", label: product.mainReport },
      { href: "/owner/reports/agenda", label: product.agendaReport },
      { href: "/owner/reports/finance", label: product.financeReport },
    ] },
  ];
  const mobileItems = [
    { href: "/owner/dashboard", label: "Dashboard", icon: ChartNoAxesCombined },
    { href: "/owner/appointments", label: product.agenda, icon: CalendarDays },
    { href: "/owner/finance", label: product.overviewReceipts, icon: Receipt },
    { href: "/owner/clients", label: product.clients, icon: Users },
    { href: "/owner/team", label: product.team, icon: Users },
    { href: "/owner/settings", label: product.settings, icon: Settings },
  ];

  const isActive = (href: string) => {
    // Garante que o calendário principal não fique ativo nas sub-páginas /list e /restore
    if (href === "/owner/appointments") {
      return isAgendaPage;
    }
    // Garante que a tela de Comandas permaneça ativa em /owner/finance e /owner/finance/orders/*, mas não em comissões ou contas a pagar
    if (href === "/owner/finance") {
      return pathname === "/owner/finance" || pathname.startsWith("/owner/finance/orders");
    }
    // Garante que a Base de Clientes fique ativa em /owner/clients e fichas /owner/clients/[id], mas não em listas derivadas
    if (href === "/owner/clients") {
      return (
        pathname === "/owner/clients" ||
        (pathname.startsWith("/owner/clients/") &&
          !["/owner/clients/churn", "/owner/clients/birthdays", "/owner/clients/returns", "/owner/clients/loyalty"].some(
            (p) => pathname.startsWith(p),
          ))
      );
    }
    // Garante que a Inbox do WhatsApp não fique ativa na sub-rota /intelligence
    if (href === "/owner/whatsapp") {
      return pathname === "/owner/whatsapp";
    }
    // Garante que o relatório principal não permaneça ativo em sub-rotas como /owner/reports/agenda
    if (href === "/owner/reports") {
      return pathname === "/owner/reports";
    }
    // Garante que Serviços não permaneça ativo em sub-rotas como /categories ou /packages
    if (href === "/owner/services") {
      return pathname === "/owner/services";
    }
    // Garante que Produtos e Estoque não permaneça ativo em sub-rotas como /categories, /suppliers ou /purchase-orders
    if (href === "/owner/inventory") {
      return pathname === "/owner/inventory";
    }
    // Mantém o item Equipe destacado nas rotas individuais /owner/collaborators/[id] e /owner/team/[id]
    if (href === "/owner/team") {
      return (
        pathname === "/owner/team" ||
        pathname.startsWith("/owner/team/") ||
        pathname === "/owner/collaborators" ||
        pathname.startsWith("/owner/collaborators/")
      );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div
      data-palette={palette}
      data-theme={mode}
      className={[
        mode === "dark" ? "dark" : "",
        "dashboard-shell min-h-dvh flex flex-col bg-canvas text-ink transition-colors duration-200",
        isAgendaPage ? "h-dvh overflow-hidden" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* ======================================================== */}
      {/* 1. TOPBAR GLOBAL DE LARGURA INTEIRA (W-FULL) */}
      {/* ======================================================== */}
      <header data-shell-header className="sticky top-0 z-40 h-14 w-full border-b border-border-subtle bg-surface/95 backdrop-blur-md">
        <div className="flex h-full items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4 lg:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button type="button" onClick={() => setMobileMenuOpen(true)} aria-label={product.openMenu} title={product.openMenu}
              className="grid min-h-11 min-w-11 shrink-0 cursor-pointer place-items-center rounded-lg text-ink-secondary hover:bg-subtle hover:text-ink lg:hidden">
              <Menu className="size-4" aria-hidden="true" />
            </button>
            <div className="flex min-w-0 items-center gap-2.5">
              <CompanyAvatar url={session.company.avatarUrl} name={session.company.companyName} />
              <div className="min-w-0">
                <p title={session.company.companyName} className="truncate text-sm font-semibold tracking-tight text-ink">{session.company.companyName}</p>
                {companyRating && <div className="-mt-0.5"><CompanyRating rating={companyRating} /></div>}
              </div>
            </div>
            <Link
              href="/owner/appointments"
              aria-current={isAgendaPage ? "page" : undefined}
              className={`hidden sm:inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                isAgendaPage
                  ? "border-accent/40 bg-accent-soft text-accent"
                  : "border-border-subtle bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
              }`}
            >
              <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
              <span>{product.agenda}</span>
            </Link>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {!isAgendaPage && (
              <>
                <span className="sm:hidden"><QuickCreateDropdown product={product} compact align="right" /></span>
                <span className="hidden sm:block"><QuickCreateDropdown product={product} align="right" label={locale === "es" ? "Nuevo" : "Novo"} /></span>
              </>
            )}
            <PlanUsagePopover />
            <button type="button" onClick={() => setMode(mode === "dark" ? "light" : "dark")}
              aria-label={mode === "dark" ? "Ativar tema claro" : "Ativar tema escuro"}
              title={mode === "dark" ? "Claro" : "Escuro"}
              className="grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-lg border border-border-subtle bg-surface text-ink-secondary hover:border-border-strong hover:text-ink sm:size-9 sm:min-h-9 sm:min-w-9">
              {mode === "dark" ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
            </button>
            <NotificationsBell />
          </div>
        </div>
      </header>
      {/* Drawer Lateral Mobile & Tablet (< lg) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="owner-sidebar relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] shadow-2xl animate-in slide-in-from-left duration-200 [&_a]:cursor-pointer [&_button]:cursor-pointer">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2">
              <span className="truncate text-xs font-semibold text-ink-secondary">{session.company.companyName}</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)} aria-label={product.closeMenu}
                className="grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-lg text-ink-secondary hover:bg-subtle hover:text-ink">
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="mx-3 flex min-h-11 items-center gap-2 border-b border-[var(--border-subtle)] py-2">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-subtle text-[#25D366]">
                <WhatsAppIcon className="size-4" />
              </span>
              <StatusDot
                tone={whatsappLoading || whatsappState === null ? "neutral" : whatsappConnected ? "success" : whatsappPending ? "warning" : "danger"}
                label={`WhatsApp ${whatsappConnected ? "Conectado" : whatsappStatus}`}
                className="min-w-0 flex-1 truncate"
              />
              <Link href="/owner/whatsapp" onClick={() => setMobileMenuOpen(false)} className="inline-flex min-h-11 items-center rounded-md px-2 text-xs font-medium text-ink-secondary hover:bg-subtle hover:text-ink">Inbox</Link>
              <Link href="/owner/settings/whatsapp" onClick={() => setMobileMenuOpen(false)} className="inline-flex min-h-11 items-center rounded-md px-2 text-xs font-medium text-ink-secondary hover:bg-subtle hover:text-ink">Config.</Link>
            </div>
            {/* Entrada destacada do Copiloto IA no topo do Drawer Mobile */}
            <div className="px-2.5 pt-3">
              <Link
                href="/owner/copiloto"
                onClick={() => setMobileMenuOpen(false)}
                aria-current={isActive("/owner/copiloto") ? "page" : undefined}
                className={`flex min-h-11 items-center gap-2.5 rounded-xl border px-3 text-sm font-semibold transition-colors cursor-pointer ${
                  isActive("/owner/copiloto")
                    ? "border-accent bg-accent text-accent-ink shadow-xs"
                    : "border-accent/35 bg-accent-soft text-accent hover:bg-accent hover:text-accent-ink"
                }`}
              >
                <Sparkles className="size-4 shrink-0" aria-hidden="true" />
                <span>Copiloto IA</span>
              </Link>
            </div>
            {/* Navegação Acordeão no Drawer Mobile */}
            <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-2.5">
              {navGroups.map((group) => {
                const Icon = group.icon;
                const isSelected = group.items.some((item) => item.href && isActive(item.href));
                const expanded = activeGroup === group.key;
                return (
                  <div key={group.key}>
                    <button
                      type="button"
                      onClick={() => setActiveGroup((prev) => (prev === group.key ? null : group.key))}
                      aria-expanded={expanded}
                      className={`flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors ${
                        isSelected ? sidebarActive : sidebarInactive
                      }`}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate text-left">{group.label}</span>
                      {isSelected && !expanded ? sidebarActiveDot : <ChevronDown
                        className={`size-3.5 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`}
                        aria-hidden="true"
                      />}
                    </button>
                    {expanded && (
                      <div className="ml-4 space-y-0.5 border-l border-[var(--border-subtle)] py-1 pl-2">
                        {group.items.map((item, index) =>
                          item.href ? (
                            <Link
                              key={`${group.key}-${item.label}-${index}`}
                              href={item.href}
                              onClick={() => setMobileMenuOpen(false)}
                              aria-current={isActive(item.href) ? "page" : undefined}
                              className={`flex min-h-10 items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${isActive(item.href) ? sidebarActive : sidebarInactive}`}
                            >
                              {item.label}
                              {isActive(item.href) && sidebarActiveDot}
                            </Link>
                          ) : (
                            <span
                              key={`${group.key}-${item.label}-${index}`}
                              className="flex min-h-9 items-center justify-between gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-400"
                            >
                              <span className="truncate">{item.label}</span>
                              <span className="text-xs shrink-0 opacity-75">{product.comingSoon}</span>
                            </span>
                          ),
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              <Link
                href="/owner/settings"
                onClick={() => setMobileMenuOpen(false)}
                aria-current={isActive("/owner/settings") ? "page" : undefined}
                className={`flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm font-medium ${
                  isActive("/owner/settings") ? sidebarActive : sidebarInactive
                }`}
              >
                <Settings className="size-4 shrink-0" aria-hidden="true" />
                <span>{product.settings}</span>
                {isActive("/owner/settings") && sidebarActiveDot}
              </Link>
            </nav>

            <div className="space-y-2 border-t border-[var(--border-subtle)] p-3">
              <Link
                href="/owner/settings"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg bg-subtle/60 px-2.5 py-2 transition-colors hover:bg-subtle cursor-pointer"
              >
                {session.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={session.avatarUrl}
                    alt={session.name}
                    className="size-8 shrink-0 rounded-full object-cover border border-border-subtle"
                  />
                ) : (
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
                    {getInitials(session.name)}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-ink">{session.name}</p>
                  <p className="truncate text-xs text-ink-secondary">{session.email}</p>
                </div>
              </Link>
              <button
                type="button"
                onClick={logout}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-subtle/60 text-xs font-semibold text-[var(--ink-secondary)] hover:bg-subtle hover:text-ink cursor-pointer"
              >
                <LogOut className="size-4 shrink-0" aria-hidden="true" />
                <span>{t.common.logout}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. CORPO: SIDEBAR FIXA ABAIXO DO HEADER + CONTEÚDO PRINCIPAL */}
      {/* ======================================================== */}
      <div className="flex min-h-0 min-w-0 flex-1">
        {/* Sidebar retrátil à esquerda (desktop) */}
        <motion.aside
          initial={false}
          animate={{ width: collapsed ? 76 : 232 }}
          transition={{ duration: reducedMotion ? 0 : 0.22, ease: [0.23, 1, 0.32, 1] }}
          className="owner-sidebar hidden overflow-hidden border-r border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] lg:fixed lg:top-14 lg:bottom-0 lg:z-30 lg:flex lg:flex-col [&_a]:cursor-pointer [&_button]:cursor-pointer"
        >
          {/* Entrada destacada do Copiloto IA no topo da Sidebar Desktop */}
          <div className="px-2 pt-3">
            <Link
              href="/owner/copiloto"
              onClick={() => setFlyout(null)}
              aria-current={isActive("/owner/copiloto") ? "page" : undefined}
              title={collapsed ? "Copiloto IA" : undefined}
              aria-label="Copiloto IA"
              className={`flex min-h-10 items-center rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                collapsed ? "justify-center px-0" : "gap-2.5 px-3"
              } ${
                isActive("/owner/copiloto")
                  ? "border-accent bg-accent text-accent-ink shadow-xs"
                  : "border-accent/35 bg-accent-soft text-accent hover:bg-accent hover:text-accent-ink"
              }`}
            >
              <Sparkles className="size-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span>Copiloto IA</span>}
            </Link>
          </div>

          <div className={`mx-3 mt-2.5 flex min-h-9 items-center gap-2 ${collapsed ? "justify-center" : ""}`}>
            <Link
              href="/owner/whatsapp"
              title={`WhatsApp: ${whatsappConnected ? "Conectado" : whatsappStatus}`}
              aria-label={`WhatsApp: ${whatsappConnected ? "Conectado" : whatsappStatus}`}
              onClick={() => setFlyout(null)}
              className="relative inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-subtle text-[#25D366] hover:bg-subtle/80"
            >
              <WhatsAppIcon className="size-4" />
              {collapsed && (
                <StatusDot
                  tone={whatsappLoading || whatsappState === null ? "neutral" : whatsappConnected ? "success" : whatsappPending ? "warning" : "danger"}
                  label={`WhatsApp ${whatsappConnected ? "Conectado" : whatsappStatus}`}
                  labelHidden
                  className="absolute -right-0.5 -bottom-0.5"
                />
              )}
            </Link>
            {!collapsed && <>
              <StatusDot
                tone={whatsappLoading || whatsappState === null ? "neutral" : whatsappConnected ? "success" : whatsappPending ? "warning" : "danger"}
                label={`WhatsApp ${whatsappConnected ? "Conectado" : whatsappStatus}`}
                className="min-w-0 flex-1 truncate"
              />
              <Link href="/owner/whatsapp" title="Inbox" aria-label="WhatsApp Inbox" onClick={() => setFlyout(null)} className="rounded-md px-1.5 py-1 text-xs font-medium text-ink-secondary hover:bg-subtle hover:text-ink">Inbox</Link>
              <Link href="/owner/settings/whatsapp" title="Configurações do WhatsApp" aria-label="Configurações do WhatsApp" onClick={() => setFlyout(null)} className="rounded-md px-1.5 py-1 text-xs font-medium text-ink-secondary hover:bg-subtle hover:text-ink">Config.</Link>
            </>}
          </div>
          {/* Navegação da Sidebar com Acordeão Único */}
          <nav
            aria-label="Navegação do proprietário"
            className="min-w-0 flex-1 space-y-1 overflow-x-hidden overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden px-2 py-2.5"
          >
            {navGroups.map((group) => {
              const Icon = group.icon;
              const isSelected = group.items.some((item) => item.href && isActive(item.href));
              const expanded = activeGroup === group.key;
              const flyoutOpen = flyout?.group === group.key && flyout.pathname === pathname;
              const items = group.items.map((item) => item.href ? (
                <Link key={item.href} href={item.href} onClick={() => setFlyout(null)}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={`flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${isActive(item.href) ? sidebarActive : sidebarInactive}`}>
                  {item.label}{isActive(item.href) && sidebarActiveDot}
                </Link>
              ) : (
                <span key={item.label} className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs text-slate-400">
                  {item.label}<span className="shrink-0 text-xs opacity-75">{product.comingSoon}</span>
                </span>
              ));
              if (collapsed) return (
                <Popover.Root key={group.key} open={flyoutOpen} onOpenChange={(open) =>
                  setFlyout((current) => open ? { group: group.key, pathname } : current?.group === group.key ? null : current)}>
                  <Popover.Trigger aria-label={group.label} title={group.label}
                    className={`relative flex min-h-10 w-full cursor-pointer items-center justify-center rounded-lg transition-colors ${isSelected || flyoutOpen ? sidebarActive : sidebarInactive}`}>
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    {isSelected && <span className="absolute right-2">{sidebarActiveDot}</span>}
                  </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Positioner side="right" align="start" sideOffset={14} className="z-50">
                      <Popover.Popup className="owner-sidebar max-h-[var(--available-height)] w-60 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2 text-[var(--ink-primary)] shadow-lg outline-none">
                        <Popover.Title className="px-2.5 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">{group.label}</Popover.Title>
                        <div className="space-y-0.5">{items}</div>
                      </Popover.Popup>
                    </Popover.Positioner>
                  </Popover.Portal>
                </Popover.Root>
              );
              return (
                <div key={group.key} className="min-w-0">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setActiveGroup((prev) => prev === group.key ? null : group.key)}
                    className={`relative flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors ${isSelected ? sidebarActive : sidebarInactive}`}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-left">{group.label}</span>
                    {isSelected && !expanded ? sidebarActiveDot : <ChevronDown
                      className={`size-3.5 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />}
                  </button>
                  {expanded && <div className="ml-4 space-y-0.5 border-l border-[var(--border-subtle)] py-1 pl-2">{items}</div>}
                </div>
              );
            })}
            <Link
              href="/owner/settings"
              aria-current={isActive("/owner/settings") ? "page" : undefined}
              className={`relative flex min-h-10 items-center rounded-lg text-sm font-medium ${
                collapsed ? "justify-center" : "gap-2.5 px-3"
              } ${isActive("/owner/settings") ? sidebarActive : sidebarInactive}`}
              title={collapsed ? product.settings : undefined}
            >
              <Settings className="size-4 shrink-0" aria-hidden="true" />
              {!collapsed && product.settings}
              {isActive("/owner/settings") && (collapsed ? <span className="absolute right-2">{sidebarActiveDot}</span> : sidebarActiveDot)}
            </Link>

          </nav>

          {/* Rodapé da Sidebar: Recolher menu, Perfil do Usuário e Logout */}
          <div className="space-y-2 border-t border-[var(--border-subtle)] p-2.5">
            <button
              type="button"
              onClick={() => { setFlyout(null); toggle(); }}
              aria-label={collapsed ? t.common.expandSidebar : t.common.collapseSidebar}
              title={collapsed ? t.common.expandSidebar : t.common.collapseSidebar}
              className={[
                "flex min-h-9 w-full items-center rounded-lg text-xs font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink cursor-pointer",
                collapsed ? "justify-center px-0" : "gap-2 px-2.5",
              ].join(" ")}
            >
              {collapsed ? <PanelLeftOpen className="size-4 shrink-0" aria-hidden="true" /> : <PanelLeftClose className="size-4 shrink-0" aria-hidden="true" />}
              {!collapsed && <span>{locale === "es" ? "Contraer menú" : "Recolher menu"}</span>}
            </button>

            <Link
              href="/owner/settings"
              title={collapsed ? session.name : undefined}
              className={[
                "flex min-w-0 items-center rounded-lg bg-subtle/60 transition-colors hover:bg-subtle cursor-pointer",
                collapsed ? "justify-center p-2" : "gap-2.5 px-2.5 py-2",
              ].join(" ")}
            >
              {session.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={session.avatarUrl}
                  alt={session.name}
                  className="size-8 shrink-0 rounded-full object-cover border border-border-subtle"
                />
              ) : (
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
                  {getInitials(session.name)}
                </span>
              )}
              {!collapsed && (
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold">
                    {session.name}
                  </p>
                  <p className="truncate text-xs text-[var(--ink-secondary)]">
                    {session.email}
                  </p>
                </div>
              )}
            </Link>

            <button
              type="button"
              onClick={logout}
              aria-label={t.common.logout}
              title={collapsed ? t.common.logout : undefined}
              className={[
                "flex min-h-10 w-full items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-subtle/60 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-subtle hover:text-ink cursor-pointer",
                collapsed ? "px-0" : "gap-2 px-3",
              ].join(" ")}
            >
              <LogOut className="size-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span>{t.common.logout}</span>}
            </button>
          </div>
        </motion.aside>

        {/* Conteúdo principal */}
        <div
          className={[
            "flex flex-1 flex-col min-w-0 transition-[padding] duration-220 ease-out",
            collapsed ? "lg:pl-[76px]" : "lg:pl-[232px]",
          ].join(" ")}
        >
          <main className={`w-full flex-1 px-3.5 sm:px-5 lg:px-6 ${isAgendaPage ? "min-h-0 overflow-hidden pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-4" : "py-5 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:py-6 lg:pb-10"}`}>
            {children}
          </main>
        </div>
      </div>

      {/* Bottom Bar Mobile com safe-area e 5 atalhos principais */}
      <nav
        aria-label="Navegação móvel"
        className="owner-sidebar fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 pb-[env(safe-area-inset-bottom)] text-[var(--ink-primary)] backdrop-blur-md lg:hidden shadow-lg"
      >
        <div className="grid w-full max-w-lg grid-cols-6 mx-auto">
          {mobileItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={[
                  "relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 px-1 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  active ? "text-accent font-semibold" : "text-[var(--ink-secondary)] hover:text-ink",
                ].join(" ")}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-accent"
                  />
                )}
                <Icon className="size-4.5 shrink-0" aria-hidden="true" />
                <span className="w-full truncate text-center leading-tight">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Toaster sincronizado com o tema claro/escuro do shell */}
      <Toaster theme={mode} richColors position="bottom-right" />

      <FloatingAssistantButton />
    </div>
  );
}
