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
import { whatsappInboxApi } from "@/lib/whatsapp-inbox";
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

// Regra B3: item ativo da sidebar usa superfície elevada neutra + borda sutil + texto principal + barra lateral 3px no acento + ícone no acento
const sidebarActive =
  "border border-[var(--border-subtle)] bg-subtle text-ink font-semibold shadow-xs";
const sidebarInactive =
  "border border-transparent text-[var(--ink-secondary)] hover:bg-subtle/70 hover:text-ink";
const sidebarActiveBar = (
  <span
    aria-hidden="true"
    className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-accent"
  />
);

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
            ? "grid min-h-11 min-w-11 md:min-h-9 md:min-w-9 md:h-9 md:w-9 place-items-center rounded-lg border border-border-subtle bg-surface text-ink hover:border-border-strong hover:bg-subtle transition-[color,background-color] cursor-pointer shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            : "inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 text-xs font-semibold text-ink hover:border-border-strong hover:bg-subtle transition-[color,background-color] cursor-pointer shadow-xs whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        }
      >
        <Plus size={compact ? 16 : 14} aria-hidden="true" />
        {!compact && (
          <>
            <span>{label ?? product.quickCreate}</span>
            <ChevronDown
              size={12}
              aria-hidden="true"
              className={`transition-transform ${open ? "rotate-180" : ""}`}
            />
          </>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div
            role="menu"
            className={`${
              align === "right" ? "motion-popover right-0" : "motion-popover-left left-0"
            } absolute top-full mt-1.5 z-40 w-56 rounded-xl border border-border-subtle bg-surface p-1.5 shadow-xl text-xs space-y-0.5`}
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
  const { place: googlePlace } = useGooglePlace(
    session.company.id,
    onSettingsPage ? null : settings.googlePlaceId,
    { summary: true },
  );
  const companyRating = onSettingsPage
    ? settings.rating
    : displayCompanyRating(settings, googlePlace);

  useEffect(() => {
    applyDashboardTheme(mode, palette);
  }, [mode, palette]);

  useEffect(
    () => () => {
      const root = document.documentElement;
      delete root.dataset.theme;
      delete root.dataset.palette;
      root.classList.remove("dark");
    },
    [],
  );

  useEffect(() => {
    const request = new AbortController();
    const cached = () => {
      try {
        return [
          "atelier_agenda_theme_mode",
          "atelier_agenda_theme_palette",
          "atelier_agenda_locale",
        ]
          .map((key) => localStorage.getItem(key))
          .join("|");
      } catch {
        return "";
      }
    };
    const before = cached();
    void apiRequest<{ appearance: OwnerAppearance | null }>(
      "/companies/me/settings/appearance",
      { signal: request.signal },
    )
      .then(({ appearance }) => {
        if (!appearance || request.signal.aborted || cached() !== before) return;
        setMode(appearance.mode);
        setPalette(appearance.palette);
        setLocale(appearance.locale);
      })
      .catch(() => undefined);
    return () => request.abort();
  }, [session.company.id, setLocale, setMode, setPalette]);

  const { collapsed, toggle } = useSidebarCollapsed();
  const { product } = t;
  const [activeGroup, setActiveGroup] = useState<string | null>(
    pathname === "/owner/clube" ? "clients" : "agenda",
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [flyout, setFlyout] = useState<{ group: string; pathname: string } | null>(null);
  const [whatsappState, setWhatsappState] = useState<EvolutionConnectionStatus | null>(null);
  const [whatsappLoading, setWhatsappLoading] = useState(true);
  const [whatsappRefresh, setWhatsappRefresh] = useState(0);
  const [whatsappUnreadCount, setWhatsappUnreadCount] = useState(0);

  const isAgendaPage =
    pathname === "/owner/appointments" || pathname === "/owner/agenda";
  const whatsappConnected = whatsappState === "CONNECTED";
  const whatsappPending = whatsappState === "QRCODE_PENDING";
  const whatsappStatus = whatsappLoading
    ? t.common.loading
    : whatsappState === null
      ? locale === "es"
        ? "Indisponible"
        : "Indisponível"
      : whatsappConnected
        ? product.whatsappConnected
        : whatsappPending
          ? locale === "es"
            ? "Aguardando QR"
            : "Aguardando QR"
          : product.whatsappDisconnected;

  const whatsappTone =
    whatsappLoading || whatsappState === null
      ? "neutral"
      : whatsappConnected
        ? "success"
        : whatsappPending
          ? "warning"
          : "danger";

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

  // Contador de não lidas do Inbox: reutiliza a fonte do Inbox com atualização leve (máx. 60s e apenas com aba visível)
  useEffect(() => {
    let active = true;
    const fetchUnread = async () => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      try {
        const res = await whatsappInboxApi.listConversations();
        if (!active) return;
        const totalUnread = (res.conversations ?? []).reduce(
          (sum, conv) => sum + (conv.unreadCount > 0 ? conv.unreadCount : 0),
          0,
        );
        setWhatsappUnreadCount(totalUnread);
      } catch {
        // Falha silenciosa para não impactar a navegação global
      }
    };

    void fetchUnread();
    const interval = setInterval(() => {
      void fetchUnread();
    }, 60_000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [session.company.id]);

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
    window.addEventListener(
      WHATSAPP_CONNECTION_UPDATED_EVENT,
      handleConnectionUpdated,
    );
    return () => {
      window.removeEventListener(
        WHATSAPP_CONNECTION_UPDATED_EVENT,
        handleConnectionUpdated,
      );
    };
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const navGroups = [
    {
      key: "agenda",
      label: product.agenda,
      icon: CalendarDays,
      items: [
        { href: "/owner/appointments", label: product.calendar },
        { href: "/owner/blocks", label: product.blocks },
        { href: "/owner/appointments/list", label: product.listing },
        { href: "/owner/appointments/restore", label: product.restore },
      ],
    },
    {
      key: "finance",
      label: product.finance,
      icon: Wallet,
      items: [
        { href: "/owner/finance", label: product.overviewReceipts },
        { href: "/owner/finance/commissions", label: product.commissionsAdvances },
        { href: "/owner/finance/payables", label: product.accounts },
        { href: "/owner/finance/statement", label: product.cashStatement },
        { href: "/owner/finance/payment-methods", label: product.paymentMethods },
        { href: "/owner/finance/online-payments", label: product.onlinePayment },
      ],
    },
    {
      key: "clients",
      label: product.clients,
      icon: Users,
      items: [
        { href: "/owner/clients", label: product.clientBase },
        { href: "/owner/clients/churn", label: product.inactiveClients },
        { href: "/owner/clients/birthdays", label: product.birthdays },
        { href: "/owner/clients/returns", label: product.returns },
        { href: "/owner/clients/loyalty", label: product.loyalty },
        { href: "/owner/clube", label: product.club },
      ],
    },
    {
      key: "services",
      label: product.services,
      icon: Wrench,
      items: [
        { href: "/owner/services", label: product.serviceListing },
        { href: "/owner/services/categories", label: product.categories },
        { href: "/owner/services/packages", label: product.packages },
      ],
    },
    {
      key: "inventory",
      label: product.productsInventory,
      icon: Package,
      items: [
        { href: "/owner/inventory", label: product.productListingMovements },
        { href: "/owner/inventory/categories", label: product.categories },
        { href: "/owner/inventory/suppliers", label: product.suppliers },
        { href: "/owner/inventory/purchase-orders", label: product.purchaseOrders },
      ],
    },
    {
      key: "team",
      label: product.team,
      icon: Users,
      items: [{ href: "/owner/team", label: product.professionalsList }],
    },
    {
      key: "reports",
      label: product.reports,
      icon: ChartNoAxesCombined,
      items: [
        { href: "/owner/dashboard", label: "Dashboard Executivo" },
        { href: "/owner/reports", label: product.mainReport },
        { href: "/owner/reports/agenda", label: product.agendaReport },
        { href: "/owner/reports/finance", label: product.financeReport },
      ],
    },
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
      return (
        pathname === "/owner/finance" ||
        pathname.startsWith("/owner/finance/orders")
      );
    }
    // Garante que a Base de Clientes fique ativa em /owner/clients e fichas /owner/clients/[id], mas não em listas derivadas
    if (href === "/owner/clients") {
      return (
        pathname === "/owner/clients" ||
        (pathname.startsWith("/owner/clients/") &&
          ![
            "/owner/clients/churn",
            "/owner/clients/birthdays",
            "/owner/clients/returns",
            "/owner/clients/loyalty",
          ].some((p) => pathname.startsWith(p)))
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

  const copilotoActive = isActive("/owner/copiloto");
  const inboxActive = isActive("/owner/whatsapp");
  const whatsappSettingsActive = isActive("/owner/settings/whatsapp");
  const settingsActive = pathname === "/owner/settings";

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
      <header
        data-shell-header
        className="sticky top-0 z-40 h-14 w-full border-b border-border-subtle bg-surface/95 backdrop-blur-md"
      >
        <div className="flex h-full items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4 lg:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={product.openMenu}
              title={product.openMenu}
              className="grid min-h-11 min-w-11 shrink-0 cursor-pointer place-items-center rounded-lg text-ink-secondary hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:hidden"
            >
              <Menu className="size-4" aria-hidden="true" />
            </button>
            <div className="flex min-w-0 items-center gap-2.5">
              <CompanyAvatar
                url={session.company.avatarUrl}
                name={session.company.companyName}
              />
              <div className="min-w-0">
                <p
                  title={session.company.companyName}
                  className="truncate text-sm font-semibold tracking-tight text-ink"
                >
                  {session.company.companyName}
                </p>
                {companyRating && (
                  <div className="-mt-0.5">
                    <CompanyRating rating={companyRating} />
                  </div>
                )}
              </div>
            </div>
            <Link
              href="/owner/appointments"
              aria-current={isAgendaPage ? "page" : undefined}
              className={`hidden sm:inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-[color,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                isAgendaPage
                  ? "border-border-strong bg-subtle text-ink shadow-xs"
                  : "border-border-subtle bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
              }`}
            >
              <CalendarDays
                className={`size-4 shrink-0 ${isAgendaPage ? "text-accent" : ""}`}
                aria-hidden="true"
              />
              <span>{product.agenda}</span>
            </Link>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {!isAgendaPage && (
              <>
                <span className="sm:hidden">
                  <QuickCreateDropdown product={product} compact align="right" />
                </span>
                <span className="hidden sm:block">
                  <QuickCreateDropdown
                    product={product}
                    align="right"
                    label={locale === "es" ? "Nuevo" : "Novo"}
                  />
                </span>
              </>
            )}
            <PlanUsagePopover />
            <button
              type="button"
              onClick={() => setMode(mode === "dark" ? "light" : "dark")}
              aria-label={
                mode === "dark" ? "Ativar tema claro" : "Ativar tema escuro"
              }
              title={mode === "dark" ? "Claro" : "Escuro"}
              className="grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-lg border border-border-subtle bg-surface text-ink-secondary hover:border-border-strong hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:size-9 sm:min-h-9 sm:min-w-9"
            >
              {mode === "dark" ? (
                <Sun className="size-4" aria-hidden="true" />
              ) : (
                <Moon className="size-4" aria-hidden="true" />
              )}
            </button>
            <NotificationsBell />
          </div>
        </div>
      </header>

      {/* Drawer Lateral Mobile & Tablet (< lg) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="motion-overlay fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="owner-sidebar motion-drawer-left relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] shadow-2xl [&_a]:cursor-pointer [&_button]:cursor-pointer">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2">
              <span className="truncate text-xs font-semibold text-ink-secondary">
                {session.company.companyName}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label={product.closeMenu}
                className="grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-lg text-ink-secondary hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            {/* Bloco 1: Copiloto IA + WhatsApp */}
            <div className="space-y-2 border-b border-[var(--border-subtle)] p-2.5">
              <Link
                href="/owner/copiloto"
                onClick={() => setMobileMenuOpen(false)}
                aria-current={copilotoActive ? "page" : undefined}
                className={`relative flex min-h-11 items-center gap-2.5 rounded-xl border px-2.5 text-sm font-semibold transition-[color,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  copilotoActive
                    ? "border-[var(--border-subtle)] bg-subtle text-ink shadow-xs"
                    : "border-[var(--border-subtle)] bg-surface text-ink hover:bg-subtle/70"
                }`}
              >
                {copilotoActive && sidebarActiveBar}
                <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-border-subtle bg-subtle text-accent">
                  <Sparkles className="size-[18px]" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1 truncate">Copiloto IA</span>
                <span className="rounded-md border border-border-subtle bg-subtle px-1.5 py-0.5 text-xs font-semibold text-ink-secondary">
                  IA
                </span>
              </Link>

              <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-surface p-2">
                <div className="flex items-center gap-2">
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-border-subtle bg-subtle text-ink-secondary">
                    <WhatsAppIcon className="size-4" />
                  </span>
                  <StatusDot
                    tone={whatsappTone}
                    label={whatsappConnected ? "Conectado" : whatsappStatus}
                    className="min-w-0 flex-1"
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <Link
                    href="/owner/whatsapp"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={inboxActive ? "page" : undefined}
                    className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-semibold transition-[color,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                      inboxActive
                        ? "border-border-strong bg-subtle text-ink shadow-xs"
                        : "border-border-subtle bg-canvas/50 text-ink-secondary hover:bg-subtle hover:text-ink"
                    }`}
                  >
                    <span>Inbox</span>
                    {whatsappUnreadCount > 0 && (
                      <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 py-0.5 text-xs font-semibold text-accent-ink tabular-nums">
                        {whatsappUnreadCount > 99 ? "99+" : whatsappUnreadCount}
                      </span>
                    )}
                  </Link>
                  <Link
                    href="/owner/settings/whatsapp"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={whatsappSettingsActive ? "page" : undefined}
                    className={`inline-flex min-h-11 items-center justify-center rounded-lg border px-2 text-xs font-semibold transition-[color,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                      whatsappSettingsActive
                        ? "border-border-strong bg-subtle text-ink shadow-xs"
                        : "border-border-subtle bg-canvas/50 text-ink-secondary hover:bg-subtle hover:text-ink"
                    }`}
                  >
                    Config.
                  </Link>
                </div>
              </div>
            </div>

            {/* Bloco 2: Navegação Acordeão no Drawer Mobile */}
            <nav className="flex-1 space-y-2 overflow-y-auto px-2.5 py-2.5">
              {navGroups.map((group) => {
                const Icon = group.icon;
                const isSelected = group.items.some(
                  (item) => item.href && isActive(item.href),
                );
                const expanded = activeGroup === group.key;
                return (
                  <div key={group.key}>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveGroup((prev) =>
                          prev === group.key ? null : group.key,
                        )
                      }
                      aria-expanded={expanded}
                      className={`relative flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-[color,background-color,transform] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                        isSelected ? sidebarActive : sidebarInactive
                      }`}
                    >
                      {isSelected && sidebarActiveBar}
                      <Icon
                        className={`size-[18px] shrink-0 ${
                          isSelected ? "text-accent" : "text-ink-secondary"
                        }`}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1 truncate text-left">
                        {group.label}
                      </span>
                      <ChevronDown
                        className={`size-4 shrink-0 text-ink-muted transition-transform duration-150 ${
                          expanded ? "rotate-180" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    <div className="motion-accordion" data-open={expanded} aria-hidden={!expanded}>
                      <div>
                        <div className="ml-4 mt-1 space-y-1 border-l border-[var(--border-subtle)] py-1 pl-2.5">
                          {group.items.map((item, index) => {
                            const itemActive = Boolean(
                              item.href && isActive(item.href),
                            );
                            return item.href ? (
                              <Link
                                key={`${group.key}-${item.label}-${index}`}
                                href={item.href}
                                tabIndex={expanded ? undefined : -1}
                                onClick={() => setMobileMenuOpen(false)}
                                aria-current={itemActive ? "page" : undefined}
                                className={`relative flex min-h-10 items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-[color,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                                  itemActive ? sidebarActive : sidebarInactive
                                }`}
                              >
                                {itemActive && sidebarActiveBar}
                                <span className="truncate">{item.label}</span>
                              </Link>
                            ) : (
                              <span
                                key={`${group.key}-${item.label}-${index}`}
                                className="flex min-h-9 items-center justify-between gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-muted"
                              >
                                <span className="truncate">{item.label}</span>
                                <span className="shrink-0 text-xs opacity-75">
                                  {product.comingSoon}
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Bloco 3: Configurações */}
              <div className="border-t border-[var(--border-subtle)] pt-2">
                <Link
                  href="/owner/settings"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={settingsActive ? "page" : undefined}
                  className={`relative flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-[color,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                    settingsActive ? sidebarActive : sidebarInactive
                  }`}
                >
                  {settingsActive && sidebarActiveBar}
                  <Settings
                    className={`size-[18px] shrink-0 ${
                      settingsActive ? "text-accent" : "text-ink-secondary"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{product.settings}</span>
                </Link>
              </div>
            </nav>

            <div className="space-y-2 border-t border-[var(--border-subtle)] p-2.5">
              <Link
                href="/owner/settings"
                onClick={() => setMobileMenuOpen(false)}
                title={`${session.name} (${session.email})`}
                className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg border border-transparent bg-subtle/60 px-2.5 py-2 transition-[color,background-color] hover:bg-subtle cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {session.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={session.avatarUrl}
                    alt={session.name}
                    className="size-8 shrink-0 rounded-full border border-border-subtle object-cover"
                  />
                ) : (
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-subtle text-xs font-semibold text-ink">
                    {getInitials(session.name)}
                  </span>
                )}
                <p className="min-w-0 flex-1 truncate text-xs font-semibold text-ink">
                  {session.name}
                </p>
              </Link>
              <button
                type="button"
                onClick={logout}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-subtle/60 text-xs font-semibold text-[var(--ink-secondary)] transition-[color,background-color] hover:bg-subtle hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
          transition={{
            duration: reducedMotion ? 0 : 0.22,
            ease: [0.23, 1, 0.32, 1],
          }}
          className="owner-sidebar hidden overflow-hidden border-r border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] lg:fixed lg:top-14 lg:bottom-0 lg:z-30 lg:flex lg:flex-col [&_a]:cursor-pointer [&_button]:cursor-pointer"
        >
          {/* Bloco 1: Copiloto IA + WhatsApp */}
          <div className="space-y-2 border-b border-[var(--border-subtle)] p-2">
            {/* Copiloto IA: linha própria com borda sutil, sparkle no acento em tile neutro, texto neutro e selo IA neutro */}
            <Link
              href="/owner/copiloto"
              onClick={() => setFlyout(null)}
              aria-current={copilotoActive ? "page" : undefined}
              title={collapsed ? "Copiloto IA" : undefined}
              aria-label="Copiloto IA"
              className={`relative flex items-center rounded-xl border text-sm font-semibold transition-[color,background-color] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                collapsed
                  ? "mx-auto size-11 justify-center px-0"
                  : "min-h-10 gap-2.5 px-2.5"
              } ${
                copilotoActive
                  ? "border-[var(--border-subtle)] bg-subtle text-ink shadow-xs"
                  : "border-[var(--border-subtle)] bg-surface text-ink hover:bg-subtle/70"
              }`}
            >
              {copilotoActive && sidebarActiveBar}
              <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-border-subtle bg-subtle text-accent">
                <Sparkles className="size-[18px]" aria-hidden="true" />
              </span>
              {!collapsed && (
                <>
                  <span className="min-w-0 flex-1 truncate">Copiloto IA</span>
                  <span className="rounded-md border border-border-subtle bg-subtle px-1.5 py-0.5 text-xs font-semibold text-ink-secondary">
                    IA
                  </span>
                </>
              )}
            </Link>

            {/* WhatsApp na sidebar: bloco compacto sem truncar; colapsado = ícone 44px com dot + tooltip */}
            {collapsed ? (
              <Link
                href="/owner/whatsapp"
                title={`WhatsApp: ${whatsappConnected ? "Conectado" : whatsappStatus}`}
                aria-label={`WhatsApp: ${whatsappConnected ? "Conectado" : whatsappStatus}`}
                onClick={() => setFlyout(null)}
                className={`relative mx-auto flex size-11 cursor-pointer items-center justify-center rounded-xl border transition-[color,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  inboxActive || whatsappSettingsActive
                    ? "border-[var(--border-subtle)] bg-subtle text-ink shadow-xs"
                    : "border-transparent text-ink-secondary hover:bg-subtle/70 hover:text-ink"
                }`}
              >
                {(inboxActive || whatsappSettingsActive) && sidebarActiveBar}
                <WhatsAppIcon className="size-[18px]" />
                <StatusDot
                  tone={whatsappTone}
                  label={`WhatsApp ${whatsappConnected ? "Conectado" : whatsappStatus}`}
                  labelHidden
                  className="absolute right-2 bottom-2"
                />
              </Link>
            ) : (
              <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-surface p-2">
                <div className="flex items-center gap-2">
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-border-subtle bg-subtle text-ink-secondary">
                    <WhatsAppIcon className="size-4" />
                  </span>
                  <StatusDot
                    tone={whatsappTone}
                    label={whatsappConnected ? "Conectado" : whatsappStatus}
                    className="min-w-0 flex-1"
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <Link
                    href="/owner/whatsapp"
                    onClick={() => setFlyout(null)}
                    aria-current={inboxActive ? "page" : undefined}
                    className={`inline-flex min-h-8 items-center justify-center gap-1 rounded-lg border px-2 text-xs font-semibold transition-[color,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                      inboxActive
                        ? "border-border-strong bg-subtle text-ink shadow-xs"
                        : "border-border-subtle bg-canvas/50 text-ink-secondary hover:bg-subtle hover:text-ink"
                    }`}
                  >
                    <span>Inbox</span>
                    {whatsappUnreadCount > 0 && (
                      <span className="inline-flex min-w-4 items-center justify-center rounded-full bg-accent px-1 text-xs font-semibold text-accent-ink tabular-nums">
                        {whatsappUnreadCount > 99 ? "99+" : whatsappUnreadCount}
                      </span>
                    )}
                  </Link>
                  <Link
                    href="/owner/settings/whatsapp"
                    onClick={() => setFlyout(null)}
                    aria-current={whatsappSettingsActive ? "page" : undefined}
                    className={`inline-flex min-h-8 items-center justify-center rounded-lg border px-2 text-xs font-semibold transition-[color,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                      whatsappSettingsActive
                        ? "border-border-strong bg-subtle text-ink shadow-xs"
                        : "border-border-subtle bg-canvas/50 text-ink-secondary hover:bg-subtle hover:text-ink"
                    }`}
                  >
                    Config.
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Bloco 2: Navegação da Sidebar com Acordeão Único (ritmo 8px, itens 40px, ícones 18px) */}
          <nav
            aria-label="Navegação do proprietário"
            className="min-w-0 flex-1 space-y-2 overflow-x-hidden overflow-y-auto px-2 py-2.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {navGroups.map((group) => {
              const Icon = group.icon;
              const isSelected = group.items.some(
                (item) => item.href && isActive(item.href),
              );
              const expanded = activeGroup === group.key;
              const flyoutOpen =
                flyout?.group === group.key && flyout.pathname === pathname;
              const items = group.items.map((item) => {
                const itemActive = Boolean(item.href && isActive(item.href));
                return item.href ? (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setFlyout(null)}
                    aria-current={itemActive ? "page" : undefined}
                    className={`relative flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-[color,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                      itemActive ? sidebarActive : sidebarInactive
                    }`}
                  >
                    {itemActive && sidebarActiveBar}
                    <span className="truncate">{item.label}</span>
                  </Link>
                ) : (
                  <span
                    key={item.label}
                    className="flex min-h-9 items-center justify-between gap-2 px-2.5 py-1.5 text-xs text-ink-muted"
                  >
                    {item.label}
                    <span className="shrink-0 text-xs opacity-75">
                      {product.comingSoon}
                    </span>
                  </span>
                );
              });

              if (collapsed)
                return (
                  <Popover.Root
                    key={group.key}
                    open={flyoutOpen}
                    onOpenChange={(open) =>
                      setFlyout((current) =>
                        open
                          ? { group: group.key, pathname }
                          : current?.group === group.key
                            ? null
                            : current,
                      )
                    }
                  >
                    <Popover.Trigger
                      aria-label={group.label}
                      title={group.label}
                      className={`relative mx-auto flex size-11 cursor-pointer items-center justify-center rounded-lg transition-[color,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                        isSelected || flyoutOpen
                          ? sidebarActive
                          : sidebarInactive
                      }`}
                    >
                      {isSelected && sidebarActiveBar}
                      <Icon
                        className={`size-[18px] shrink-0 ${
                          isSelected ? "text-accent" : "text-ink-secondary"
                        }`}
                        aria-hidden="true"
                      />
                    </Popover.Trigger>
                    <Popover.Portal>
                      <Popover.Positioner
                        side="right"
                        align="start"
                        sideOffset={14}
                        className="z-50"
                      >
                        <Popover.Popup className="owner-sidebar motion-base-popover max-h-[var(--available-height)] w-60 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2 text-[var(--ink-primary)] shadow-lg outline-none">
                          <Popover.Title className="px-2.5 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
                            {group.label}
                          </Popover.Title>
                          <div className="space-y-1">{items}</div>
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
                    onClick={() =>
                      setActiveGroup((prev) =>
                        prev === group.key ? null : group.key,
                      )
                    }
                    className={`relative flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-[color,background-color,transform] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                      isSelected ? sidebarActive : sidebarInactive
                    }`}
                  >
                    {isSelected && sidebarActiveBar}
                    <Icon
                      className={`size-[18px] shrink-0 ${
                        isSelected ? "text-accent" : "text-ink-secondary"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1 truncate text-left">
                      {group.label}
                    </span>
                    <ChevronDown
                      className={`size-4 shrink-0 text-ink-muted transition-transform duration-150 ${
                        expanded ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  <div className="motion-accordion" data-open={expanded} aria-hidden={!expanded}>
                    <div>
                      <div className="ml-4 mt-1 space-y-1 border-l border-[var(--border-subtle)] py-1 pl-2.5">
                        {expanded ? items : null}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Bloco 3: Configurações separado por divisor sutil */}
            <div className="border-t border-[var(--border-subtle)] pt-2">
              <Link
                href="/owner/settings"
                aria-current={settingsActive ? "page" : undefined}
                title={collapsed ? product.settings : undefined}
                className={`relative flex items-center rounded-lg text-sm font-medium transition-[color,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  collapsed
                    ? "mx-auto size-11 justify-center"
                    : "min-h-10 gap-2.5 px-3"
                } ${settingsActive ? sidebarActive : sidebarInactive}`}
              >
                {settingsActive && sidebarActiveBar}
                <Settings
                  className={`size-[18px] shrink-0 ${
                    settingsActive ? "text-accent" : "text-ink-secondary"
                  }`}
                  aria-hidden="true"
                />
                {!collapsed && <span>{product.settings}</span>}
              </Link>
            </div>
          </nav>

          {/* Rodapé da Sidebar: Recolher menu, Cartão do usuário (e-mail só em tooltip) e Sair */}
          <div className="space-y-2 border-t border-[var(--border-subtle)] p-2">
            <button
              type="button"
              onClick={() => {
                setFlyout(null);
                toggle();
              }}
              aria-label={
                collapsed ? t.common.expandSidebar : t.common.collapseSidebar
              }
              title={
                collapsed ? t.common.expandSidebar : t.common.collapseSidebar
              }
              className={[
                "flex items-center rounded-lg text-xs font-medium text-ink-secondary transition-[color,background-color] hover:bg-subtle hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                collapsed
                  ? "mx-auto size-11 justify-center px-0"
                  : "min-h-10 w-full gap-2 px-2.5",
              ].join(" ")}
            >
              {collapsed ? (
                <PanelLeftOpen className="size-[18px] shrink-0" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="size-[18px] shrink-0" aria-hidden="true" />
              )}
              {!collapsed && (
                <span>
                  {locale === "es" ? "Contraer menú" : "Recolher menu"}
                </span>
              )}
            </button>

            <Link
              href="/owner/settings"
              title={`${session.name} (${session.email})`}
              className={[
                "flex min-w-0 items-center rounded-lg bg-subtle/60 transition-[color,background-color] hover:bg-subtle cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                collapsed
                  ? "mx-auto size-11 justify-center p-0"
                  : "min-h-10 gap-2.5 px-2.5 py-1.5",
              ].join(" ")}
            >
              {session.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={session.avatarUrl}
                  alt={session.name}
                  className="size-8 shrink-0 rounded-full border border-border-subtle object-cover"
                />
              ) : (
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-subtle text-xs font-semibold text-ink">
                  {getInitials(session.name)}
                </span>
              )}
              {!collapsed && (
                <p className="min-w-0 flex-1 truncate text-xs font-semibold text-ink">
                  {session.name}
                </p>
              )}
            </Link>

            <button
              type="button"
              onClick={logout}
              aria-label={t.common.logout}
              title={collapsed ? t.common.logout : undefined}
              className={[
                "flex items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-subtle/60 text-xs font-semibold text-[var(--ink-secondary)] transition-[color,background-color] hover:bg-subtle hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                collapsed
                  ? "mx-auto size-11 px-0"
                  : "min-h-10 w-full gap-2 px-3",
              ].join(" ")}
            >
              <LogOut className="size-[18px] shrink-0" aria-hidden="true" />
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
          <main
            className={`w-full flex-1 px-3.5 sm:px-5 lg:px-6 ${
              isAgendaPage
                ? "min-h-0 overflow-hidden pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-4"
                : "py-5 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:py-6 lg:pb-24"
            }`}
          >
            {isAgendaPage ? (
              children
            ) : (
              <div key={pathname} className="motion-page-enter">
                {children}
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Bottom Bar Mobile com safe-area e 6 atalhos principais */}
      <nav
        aria-label="Navegação móvel"
        className="owner-sidebar fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 pb-[env(safe-area-inset-bottom)] text-[var(--ink-primary)] backdrop-blur-md lg:hidden shadow-lg"
      >
        <div className="mx-auto grid w-full max-w-lg grid-cols-6">
          {mobileItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={[
                  "relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 px-1 py-1.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent",
                  active
                    ? "text-ink font-semibold"
                    : "text-[var(--ink-secondary)] hover:text-ink",
                ].join(" ")}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-accent"
                  />
                )}
                <Icon
                  className={`size-4.5 shrink-0 ${active ? "text-accent" : ""}`}
                  aria-hidden="true"
                />
                <span className="w-full truncate text-center leading-tight">
                  {item.label}
                </span>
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
