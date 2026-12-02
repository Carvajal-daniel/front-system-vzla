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
import { listClientReturns } from "@/lib/client-returns";
import { Popover } from "@base-ui/react/popover";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { Toaster } from "sonner";
import { useEffect, useRef, useState } from "react";
import {
  Ban,
  BrainCircuit,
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
import { getNavLabels } from "@/lib/nav-labels";
import { applyDashboardTheme, useTheme } from "@/lib/theme-context";
import { useSidebarCollapsed } from "@/lib/use-sidebar-collapsed";

import { useSession } from "@/components/ui/auth-guard";
import { CompanyAvatar } from "@/components/ui/company-avatar";
import { NotificationsBell } from "@/components/ui/notifications-bell";
import { PlanUsagePopover } from "@/components/ui/plan-usage-popover";
import { StatusDot } from "@/components/ui/status-badge";
import { FloatingAssistantButton } from "@/components/ui/floating-assistant-button";
import { PageMotion } from "@/components/ui/page-motion";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { gsap, MOTION, REDUCED_MOTION_QUERY, useGSAP } from "@/lib/motion";

// Controla entrada única do shell (sidebar + header) por sessão
let ownerShellAnimated = false;

// Regra B4: item ativo da sidebar sem barra lateral — superfície elevada neutra + borda sutil + texto semibold + ícone no acento
const sidebarActive =
  "border border-[var(--border-strong)] bg-subtle text-ink font-semibold shadow-xs";
const sidebarInactive =
  "border border-transparent text-[var(--ink-secondary)] hover:bg-subtle/70 hover:text-ink";
// Subitem ativo: apenas texto principal + ponto de 6px no acento à esquerda, sem barra e sem fundo de tinta
const sidebarSubActive = "text-ink font-semibold";
const sidebarSubInactive =
  "text-[var(--ink-secondary)] hover:bg-subtle/70 hover:text-ink";

function QuickCreateDropdown({
  product,
  compact = false,
  align = "left",
  label,
  variant = "default",
}: {
  product: any;
  compact?: boolean;
  align?: "left" | "right";
  label?: string;
  variant?: "default" | "on-gradient";
}) {
  const [open, setOpen] = useState(false);
  const onGradient = variant === "on-gradient";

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
            ? onGradient
              ? "grid min-h-11 min-w-11 md:min-h-9 md:min-w-9 md:h-9 md:w-9 place-items-center rounded-2xl border-0 ring-0 bg-slate-200 text-slate-950 hover:bg-slate-100 dark:bg-[#121317] dark:hover:bg-[#1C1E24] dark:text-white transition-[color,background-color] cursor-pointer shadow-sm focus:outline-none focus-visible:ring-0"
              : "grid min-h-11 min-w-11 md:min-h-9 md:min-w-9 md:h-9 md:w-9 place-items-center rounded-lg border border-border-subtle bg-surface text-ink hover:border-border-strong hover:bg-subtle transition-[color,background-color] cursor-pointer shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            : onGradient
              ? "inline-flex h-9 items-center gap-1.5 rounded-2xl border-0 ring-0 bg-slate-200 px-3 text-xs font-semibold text-slate-950 hover:bg-slate-100 dark:bg-[#121317] dark:hover:bg-[#1C1E24] dark:text-white transition-[color,background-color] cursor-pointer shadow-sm whitespace-nowrap focus:outline-none focus-visible:ring-0"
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
            } absolute top-full mt-1.5 z-40 w-56 rounded-lg border border-border-subtle bg-surface p-1.5 shadow-xl text-xs space-y-0.5`}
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

export function OwnerShell({ children, fontClassName }: { children: ReactNode; fontClassName: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const shellRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotion();

  // Entrada inicial única do shell por sessão (header fade + sidebar 8px da esquerda)
  useGSAP(
    () => {
      if (ownerShellAnimated || !shellRef.current) return;
      ownerShellAnimated = true;
      const mm = gsap.matchMedia();
      mm.add(REDUCED_MOTION_QUERY, () => {
        const header = shellRef.current?.querySelector<HTMLElement>("[data-shell-header]");
        const sidebar = shellRef.current?.querySelector<HTMLElement>("[data-shell-sidebar]");
        if (header) {
          gsap.from(header, {
            opacity: 0,
            duration: MOTION.duration.shellHeader,
            ease: MOTION.ease.enter,
            clearProps: "opacity",
          });
        }
        if (sidebar) {
          gsap.from(sidebar, {
            opacity: 0,
            x: -8,
            duration: MOTION.duration.shellSidebar,
            ease: MOTION.ease.enter,
            clearProps: "opacity,transform",
          });
        }
      });
    },
    { scope: shellRef },
  );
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

  useEffect(() => {
    document.body.classList.add("owner-font-scope", fontClassName);
    return () => document.body.classList.remove("owner-font-scope", fontClassName);
  }, []);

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
  const navLabels = getNavLabels(locale);
  // Todos os grupos da sidebar iniciam recolhidos por padrão (expandem apenas por clique do usuário)
  const [activeGroup, setActiveGroup] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [flyout, setFlyout] = useState<{ group: string; pathname: string } | null>(null);
  const [whatsappState, setWhatsappState] = useState<EvolutionConnectionStatus | null>(null);
  const [whatsappLoading, setWhatsappLoading] = useState(true);
  const [whatsappRefresh, setWhatsappRefresh] = useState(0);
  const [whatsappUnreadCount, setWhatsappUnreadCount] = useState(0);
  const [returnsDueCount, setReturnsDueCount] = useState(0);

  const isAgendaPage =
    pathname === "/owner/appointments" || pathname === "/owner/agenda";
  const isWhatsAppInboxPage = pathname === "/owner/whatsapp";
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
        const [res, returnsRes] = await Promise.all([
          whatsappInboxApi.listConversations().catch(() => null),
          listClientReturns().catch(() => null),
        ]);
        if (!active) return;
        if (res) {
          const totalUnread = (res.conversations ?? []).reduce(
            (sum, conv) => sum + (conv.unreadCount > 0 ? conv.unreadCount : 0),
            0,
          );
          setWhatsappUnreadCount(totalUnread);
        }
        if (returnsRes) {
          setReturnsDueCount(returnsRes.dueSoonCount ?? 0);
        }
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

  type SidebarEntry =
    | {
        kind: "group";
        key: string;
        label: string;
        icon: typeof CalendarDays;
        badge?: number;
        items: Array<{ href?: string; label: string; badge?: number }>;
      }
    | {
        kind: "link";
        key: string;
        href: string;
        label: string;
        icon: typeof CalendarDays;
        badge?: number;
      };

  const navSections: Array<{
    key: string;
    label: string;
    entries: SidebarEntry[];
  }> = [
    {
      key: "attendance",
      label: navLabels.sections.attendance,
      entries: [
        {
          kind: "group",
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
          kind: "group",
          key: "clients",
          label: product.clients,
          icon: Users,
          badge: returnsDueCount,
          items: [
            { href: "/owner/clients", label: product.clientBase },
            { href: "/owner/clients/churn", label: product.inactiveClients },
            { href: "/owner/clients/birthdays", label: product.birthdays },
            { href: "/owner/clients/returns", label: product.returns, badge: returnsDueCount },
            { href: "/owner/clients/loyalty", label: product.loyalty },
            { href: "/owner/clube", label: product.club },
          ],
        },
      ],
    },
    {
      key: "management",
      label: navLabels.sections.management,
      entries: [
        {
          kind: "group",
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
          kind: "group",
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
          kind: "group",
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
          kind: "group",
          key: "team",
          label: product.team,
          icon: Users,
          items: [{ href: "/owner/team", label: product.professionalsList }],
        },
      ],
    },
    {
      key: "analysis",
      label: navLabels.sections.analysis,
      entries: [
        {
          kind: "group",
          key: "intelligence",
          label: navLabels.intelligence,
          icon: BrainCircuit,
          items: [
            { href: "/owner/inteligencia", label: locale === "es" ? "Visión general" : "Visão geral" },
            { href: "/owner/inteligencia/atendimento", label: locale === "es" ? "Atención" : "Atendimento" },
            { href: "/owner/inteligencia/leads", label: "Leads" },
            { href: "/owner/inteligencia/marketing", label: "Marketing" },
            { href: "/owner/inteligencia/atividade", label: locale === "es" ? "Actividad" : "Atividade" },
          ],
        },
        {
          kind: "group",
          key: "reports",
          label: product.reports,
          icon: ChartNoAxesCombined,
          items: [
            { href: "/owner/dashboard", label: "Dashboard Executivo" },
            { href: "/owner/reports", label: product.mainReport },
            { href: "/owner/reports/agenda", label: product.agendaReport },
            { href: "/owner/reports/finance", label: product.financeReport },
            {
              href: "/owner/reports/expenses",
              label: locale === "es" ? "Salidas y Costos IA" : "Saídas & Custos IA",
            },
          ],
        },
      ],
    },
    {
      key: "system",
      label: navLabels.sections.system,
      entries: [
        {
          kind: "group",
          key: "settings",
          label: product.settings,
          icon: Settings,
          items: [
            { href: "/owner/settings?tab=company", label: "Empresa" },
            { href: "/owner/settings?tab=hours", label: "Horários" },
            { href: "/owner/settings?tab=online", label: "Agendamento online" },
            { href: "/owner/settings?tab=payments", label: locale === "es" ? "Pagos y Pix Automático" : "Pagamentos & Pix Automático" },
            { href: "/owner/settings?tab=clients", label: "Clientes e avaliações" },
            { href: "/owner/settings?tab=communication", label: "Comunicação" },
            { href: "/owner/services/packages?from=settings", label: "Pacotes" },
            { href: "/owner/settings/whatsapp", label: "WhatsApp" },
            { href: "/owner/settings?tab=security", label: "Segurança" },
            { href: "/owner/settings?tab=appearance", label: "Aparência" },
            { href: "/owner/meu-plano", label: "Meu plano" },
          ],
        },
      ],
    },
  ];
  const mobileItems = [
    { href: "/owner/dashboard", label: locale === "es" ? "Panel" : "Painel", icon: ChartNoAxesCombined },
    { href: "/owner/appointments", label: product.agenda, icon: CalendarDays },
    { href: "/owner/finance", label: product.overviewReceipts, icon: Receipt },
    { href: "/owner/clients", label: product.clients, icon: Users },
    { href: "/owner/settings", label: "Config.", icon: Settings },
  ];

  const isActive = (href: string) => {
    if (href.startsWith("/owner/settings?")) {
      return pathname === "/owner/settings" && (searchParams.get("tab") ?? "company") === new URLSearchParams(href.split("?")[1]).get("tab");
    }
    if (href === "/owner/services/packages?from=settings") {
      return pathname === "/owner/services/packages" && searchParams.get("from") === "settings";
    }
    if (href === "/owner/services/packages") {
      return pathname === "/owner/services/packages" && searchParams.get("from") !== "settings";
    }
    if (href === "/owner/inteligencia") return pathname === href;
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
    // Garante que Configurações não fique ativo em /owner/settings/whatsapp
    if (href === "/owner/settings") {
      return pathname === "/owner/settings" || pathname.startsWith("/owner/settings/");
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const copilotoActive = isActive("/owner/copiloto");
  const inboxActive = isActive("/owner/whatsapp");
  const whatsappSettingsActive = isActive("/owner/settings/whatsapp");

  return (
    <div
      ref={shellRef}
      data-palette={palette}
      data-theme={mode}
      className={[
        mode === "dark" ? "dark" : "",
        `dashboard-shell owner-font-scope ${fontClassName} min-h-dvh flex flex-col overflow-x-clip bg-canvas text-ink transition-colors duration-200`,
        isAgendaPage || isWhatsAppInboxPage ? "h-dvh overflow-hidden" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* ======================================================== */}
      {/* 1. TOPBAR GLOBAL DE LARGURA INTEIRA (W-FULL) */}
      {/* ======================================================== */}
      {/* Alternativa Azul/Vermelho/Amarelo: bg-[linear-gradient(135deg,#1E40AF_0%,#DC2626_55%,#F59E0B_100%)] */}
      <header
        data-shell-header
        className="sticky top-0 z-40 h-14 w-full border-b border-white/20 bg-[linear-gradient(135deg,#1D4ED8_0%,#DB2777_52%,#F97316_100%)] text-white"
      >
        <div className="flex h-full items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4 lg:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={product.openMenu}
              title={product.openMenu}
              className="grid min-h-11 min-w-11 shrink-0 cursor-pointer place-items-center rounded-2xl border-0 ring-0 bg-slate-200 text-slate-950 shadow-sm hover:bg-slate-100 dark:bg-[#121317] dark:hover:bg-[#1C1E24] dark:text-white focus:outline-none focus-visible:ring-0 lg:hidden"
            >
              <Menu className="size-4" aria-hidden="true" />
            </button>
            <div className="flex min-w-0 items-center gap-2.5">
              <CompanyAvatar
                url={session.company.avatarUrl}
                name={session.company.companyName}
                variant="on-gradient"
              />
              <div className="hidden min-w-0 sm:block">
                <p
                  title={session.company.companyName}
                  className="truncate text-sm font-semibold tracking-tight text-white"
                >
                  {session.company.companyName}
                </p>
                {companyRating && (
                  <div className="-mt-0.5 text-white/95">
                    <CompanyRating rating={companyRating} />
                  </div>
                )}
              </div>
            </div>
            <Link
              href="/owner/appointments"
              aria-current={isAgendaPage ? "page" : undefined}
              aria-label={product.agenda}
              title={product.agenda}
              className="hidden h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-2xl border-0 ring-0 bg-slate-200 px-2.5 text-xs font-semibold text-slate-950 shadow-sm transition-[color,background-color] hover:bg-slate-100 dark:bg-[#121317] dark:hover:bg-[#1C1E24] dark:text-white focus:outline-none focus-visible:ring-0 lg:inline-flex"
            >
              <CalendarDays
                className="h-3.5 w-3.5 shrink-0 text-slate-950 dark:text-white"
                aria-hidden="true"
              />
              <span>{product.agenda}</span>
            </Link>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {!isAgendaPage && (
              <>
                <span className="sm:hidden">
                  <QuickCreateDropdown
                    product={product}
                    compact
                    align="right"
                    variant="on-gradient"
                  />
                </span>
                <span className="hidden sm:block">
                  <QuickCreateDropdown
                    product={product}
                    align="right"
                    variant="on-gradient"
                    label={locale === "es" ? "Nuevo" : "Novo"}
                  />
                </span>
              </>
            )}
            <PlanUsagePopover variant="on-gradient" />
            <button
              type="button"
              onClick={() => setMode(mode === "dark" ? "light" : "dark")}
              aria-label={
                mode === "dark" ? "Ativar tema claro" : "Ativar tema escuro"
              }
              title={mode === "dark" ? "Claro" : "Escuro"}
              className="grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-2xl border-0 ring-0 bg-slate-200 text-slate-950 shadow-sm hover:bg-slate-100 dark:bg-[#121317] dark:hover:bg-[#1C1E24] dark:text-white focus:outline-none focus-visible:ring-0 sm:size-9 sm:min-h-9 sm:min-w-9"
            >
              {mode === "dark" ? (
                <Sun className="size-4" aria-hidden="true" />
              ) : (
                <Moon className="size-4" aria-hidden="true" />
              )}
            </button>
            <NotificationsBell variant="on-gradient" />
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
          <aside className="owner-sidebar motion-drawer-left relative z-10 flex h-full w-[min(86vw,320px)] flex-col border-r border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] shadow-2xl [&_a]:cursor-pointer [&_button]:cursor-pointer">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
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

            {/* Bloco 1: Assistente + WhatsApp */}
            <div className="grid grid-cols-2 gap-2 border-b border-[var(--border-subtle)] p-4">
              <Link
                href="/owner/copiloto"
                onClick={() => setMobileMenuOpen(false)}
                aria-current={copilotoActive ? "page" : undefined}
                className={`flex min-h-11 min-w-0 items-center gap-2 rounded-lg border p-2 text-xs font-semibold transition-[color,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  copilotoActive
                    ? "border-[var(--border-strong)] bg-subtle text-ink shadow-xs"
                    : "border-[var(--border-subtle)] bg-surface text-ink hover:bg-subtle/70"
                }`}
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-md border border-border-subtle bg-subtle text-accent">
                  <Sparkles className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1 truncate">{navLabels.assistant}</span>
              </Link>

              <Link
                href="/owner/whatsapp"
                onClick={() => setMobileMenuOpen(false)}
                aria-current={inboxActive ? "page" : undefined}
                title={`WhatsApp: ${whatsappConnected ? "Conectado" : whatsappStatus}`}
                className={`flex min-h-11 min-w-0 items-center gap-2 rounded-lg border p-2 text-xs font-semibold transition-[color,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  inboxActive || whatsappSettingsActive
                    ? "border-[var(--border-strong)] bg-subtle text-ink shadow-xs"
                    : "border-[var(--border-subtle)] bg-surface text-ink hover:bg-subtle/70"
                }`}
              >
                <span className="relative grid size-7 shrink-0 place-items-center rounded-md border border-border-subtle bg-subtle">
                  <WhatsAppIcon color="#25D366" className="size-4" />
                  {whatsappUnreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 inline-flex min-w-[16px] h-[16px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold leading-none text-accent-ink tabular-nums shadow-xs">
                      {whatsappUnreadCount > 99 ? "99+" : whatsappUnreadCount}
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate">WhatsApp</span>
                <StatusDot
                  tone={whatsappTone}
                  label={whatsappConnected ? "Conectado" : whatsappStatus}
                  labelHidden
                  className="shrink-0"
                />
              </Link>
            </div>

            {/* Bloco 2: Navegação por setores no Drawer Mobile */}
            <nav className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
              {navSections.map((section, sectionIdx) => (
                <div
                  key={section.key}
                  className={
                    sectionIdx > 0
                      ? "space-y-2 border-t border-[var(--border-subtle)] pt-4"
                      : "space-y-2"
                  }
                >
                  <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">
                    {section.label}
                  </p>
                  <div className="space-y-1.5">
                    {section.entries.map((entry) => {
                      const Icon = entry.icon;
                      if (entry.kind === "link") {
                        const active = isActive(entry.href);
                        return (
                          <Link
                            key={entry.key}
                            href={entry.href}
                            onClick={() => setMobileMenuOpen(false)}
                            aria-current={active ? "page" : undefined}
                            className={`flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-[color,background-color,transform] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                              active ? sidebarActive : sidebarInactive
                            }`}
                          >
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                active ? "text-accent" : "text-ink-secondary"
                              }`}
                              aria-hidden="true"
                            />
                            <span className="min-w-0 flex-1 text-left">
                              {entry.label}
                            </span>
                          </Link>
                        );
                      }

                      const isSelected = entry.items.some(
                        (item) => item.href && isActive(item.href),
                      );
                      const settingsRoute = pathname === "/owner/settings" || pathname.startsWith("/owner/settings/whatsapp") || pathname === "/owner/meu-plano" || (pathname === "/owner/services/packages" && searchParams.get("from") === "settings");
                      const expanded = activeGroup === entry.key || (entry.key === "settings" && settingsRoute && activeGroup !== "settings-collapsed");
                      return (
                        <div key={entry.key}>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveGroup((prev) =>
                                prev === entry.key ? (entry.key === "settings" && settingsRoute ? "settings-collapsed" : null) : entry.key,
                              )
                            }
                            aria-expanded={expanded}
                            className={`flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-[color,background-color,transform] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                              isSelected ? sidebarActive : sidebarInactive
                            }`}
                          >
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                isSelected ? "text-accent" : "text-ink-secondary"
                              }`}
                              aria-hidden="true"
                            />
                            <span className="min-w-0 flex-1 text-left">
                              {entry.label}
                            </span>
                            <ChevronDown
                              className={`h-3.5 w-3.5 shrink-0 text-ink-muted transition-transform duration-150 ${
                                expanded ? "rotate-180" : ""
                              }`}
                              aria-hidden="true"
                            />
                          </button>
                          <div className="motion-accordion" data-open={expanded} aria-hidden={!expanded}>
                            <div>
                              <div className="ml-4 mt-1 space-y-0.5 border-l border-[var(--border-subtle)] py-1 pl-3">
                                {entry.items.map((item, index) => {
                                  const itemActive = Boolean(
                                    item.href && isActive(item.href),
                                  );
                                  return item.href ? (
                                    <Link
                                      key={`${entry.key}-${item.label}-${index}`}
                                      href={item.href}
                                      tabIndex={expanded ? undefined : -1}
                                      onClick={() => setMobileMenuOpen(false)}
                                      aria-current={itemActive ? "page" : undefined}
                                      className={`flex min-h-9 items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium transition-[color,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                                        itemActive ? sidebarSubActive : sidebarSubInactive
                                      }`}
                                    >
                                      {itemActive && (
                                        <span
                                          aria-hidden="true"
                                          className="size-1.5 shrink-0 rounded-full bg-accent"
                                        />
                                      )}
                                      <span>{item.label}</span>
                                    </Link>
                                  ) : (
                                    <span
                                      key={`${entry.key}-${item.label}-${index}`}
                                      className="flex min-h-9 items-center justify-between gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-muted"
                                    >
                                      <span>{item.label}</span>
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
                  </div>
                </div>
              ))}
            </nav>

            <div className="shrink-0 space-y-2 border-t border-[var(--border-subtle)] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <Link
                href="/owner/settings"
                onClick={() => setMobileMenuOpen(false)}
                title={`${session.name} (${session.email})`}
                className="flex min-h-12 min-w-0 items-center gap-2.5 rounded-lg border border-transparent bg-subtle/60 px-3 py-2 transition-[color,background-color] hover:bg-subtle cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
        {/* Sidebar retrátil à esquerda (desktop — largura 248px aberta, 72px recolhida) */}
        <motion.aside
          data-shell-sidebar
          initial={false}
          animate={{ width: collapsed ? 72 : 248 }}
          transition={{
            duration: reducedMotion ? 0 : 0.22,
            ease: [0.23, 1, 0.32, 1],
          }}
          className="owner-sidebar hidden overflow-hidden border-r border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] lg:fixed lg:top-14 lg:bottom-0 lg:z-30 lg:flex lg:flex-col [&_a]:cursor-pointer [&_button]:cursor-pointer"
        >
          {/* Bloco 1: Assistente + WhatsApp lado a lado quando expandida */}
          <div className={`border-b border-[var(--border-subtle)] p-2 ${collapsed ? "space-y-1.5" : "grid grid-cols-2 gap-1.5"}`}>
            <Link
              href="/owner/copiloto"
              onClick={() => setFlyout(null)}
              aria-current={copilotoActive ? "page" : undefined}
              title={navLabels.assistant}
              aria-label={navLabels.assistant}
              className={`flex items-center rounded-lg border text-xs font-semibold transition-[color,background-color] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                collapsed
                  ? "mx-auto size-10 justify-center p-0"
                  : "h-10 min-w-0 gap-1.5 px-2"
              } ${
                copilotoActive
                  ? "border-[var(--border-strong)] bg-subtle text-ink shadow-xs"
                  : "border-[var(--border-subtle)] bg-surface text-ink hover:bg-subtle/70"
              }`}
            >
              <span
                className={`grid shrink-0 place-items-center rounded-md text-accent ${
                  collapsed
                    ? "size-8 bg-subtle"
                    : "size-6 border border-border-subtle bg-subtle"
                }`}
              >
                <Sparkles className={collapsed ? "size-4" : "size-3.5"} aria-hidden="true" />
              </span>
              {!collapsed && (
                <span className="min-w-0 flex-1 truncate">{navLabels.assistant}</span>
              )}
            </Link>

            {/* WhatsApp na sidebar: card compacto lado a lado com status e badge numérica */}
            {collapsed ? (
              <Link
                href="/owner/whatsapp"
                title={`WhatsApp: ${whatsappConnected ? "Conectado" : whatsappStatus}${whatsappUnreadCount > 0 ? ` (${whatsappUnreadCount} não lidas)` : ""}`}
                aria-label={`WhatsApp: ${whatsappConnected ? "Conectado" : whatsappStatus}`}
                onClick={() => setFlyout(null)}
                className={`relative mx-auto flex size-10 cursor-pointer items-center justify-center rounded-lg border transition-[color,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  inboxActive || whatsappSettingsActive
                    ? sidebarActive
                    : sidebarInactive
                }`}
              >
                <span className="relative grid size-7 place-items-center">
                  <WhatsAppIcon color="#25D366" className="size-4" />
                  {whatsappUnreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 inline-flex min-w-[16px] h-[16px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold leading-none text-accent-ink tabular-nums shadow-xs">
                      {whatsappUnreadCount > 99 ? "99+" : whatsappUnreadCount}
                    </span>
                  )}
                </span>
                <StatusDot
                  tone={whatsappTone}
                  label={`WhatsApp ${whatsappConnected ? "Conectado" : whatsappStatus}`}
                  labelHidden
                  className="absolute right-1 bottom-1"
                />
              </Link>
            ) : (
              <Link
                href="/owner/whatsapp"
                onClick={() => setFlyout(null)}
                aria-current={inboxActive ? "page" : undefined}
                title={`Abrir Inbox do WhatsApp (${whatsappConnected ? "Conectado" : whatsappStatus})`}
                className={`flex h-10 min-w-0 items-center gap-1.5 rounded-lg border px-2 text-xs font-semibold transition-[color,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  inboxActive || whatsappSettingsActive
                    ? "border-[var(--border-strong)] bg-subtle text-ink shadow-xs"
                    : "border-[var(--border-subtle)] bg-surface text-ink hover:bg-subtle/70"
                }`}
              >
                <span className="relative grid size-6 shrink-0 place-items-center rounded-md border border-border-subtle bg-subtle">
                  <WhatsAppIcon color="#25D366" className="size-3.5" />
                  {whatsappUnreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 inline-flex min-w-[16px] h-[16px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold leading-none text-accent-ink tabular-nums shadow-xs">
                      {whatsappUnreadCount > 99 ? "99+" : whatsappUnreadCount}
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate">WhatsApp</span>
                <StatusDot
                  tone={whatsappTone}
                  label={whatsappConnected ? "Conectado" : whatsappStatus}
                  labelHidden
                  className="shrink-0"
                />
              </Link>
            )}
          </div>

          {/* Bloco 2: Navegação compacta por setores (itens 36px, ícones 16px, gap 2px, rótulos 12px) */}
          <nav
            aria-label="Navegação do proprietário"
            className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-2 py-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {navSections.map((section, sectionIdx) => (
              <div
                key={section.key}
                className={
                  sectionIdx > 0
                    ? collapsed
                      ? "mt-2 border-t border-[var(--border-subtle)] pt-2"
                      : "mt-3"
                    : ""
                }
              >
                {!collapsed && (
                  <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">
                    {section.label}
                  </p>
                )}

                <div className="space-y-0.5">
                  {section.entries.map((entry) => {
                    const Icon = entry.icon;

                    if (entry.kind === "link") {
                      const active = isActive(entry.href);
                      return (
                        <Link
                          key={entry.key}
                          href={entry.href}
                          onClick={() => setFlyout(null)}
                          aria-current={active ? "page" : undefined}
                          title={collapsed ? entry.label : undefined}
                          aria-label={collapsed ? entry.label : undefined}
                          className={`flex items-center rounded-lg text-[13px] font-medium transition-[color,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                            collapsed
                              ? "mx-auto size-9 justify-center"
                              : "gap-2 px-2.5 py-1.5"
                          } ${active ? sidebarActive : sidebarInactive}`}
                        >
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              active ? "text-accent" : "text-ink-secondary"
                            }`}
                            aria-hidden="true"
                          />
                          {!collapsed && <span className="whitespace-nowrap">{entry.label}</span>}
                        </Link>
                      );
                    }

                    const isSelected = entry.items.some(
                      (item) => item.href && isActive(item.href),
                    );
                    const settingsRoute = pathname === "/owner/settings" || pathname.startsWith("/owner/settings/whatsapp") || pathname === "/owner/meu-plano" || (pathname === "/owner/services/packages" && searchParams.get("from") === "settings");
                    const expanded = activeGroup === entry.key || (entry.key === "settings" && settingsRoute && activeGroup !== "settings-collapsed");
                    const flyoutOpen =
                      flyout?.group === entry.key && flyout.pathname === pathname;

                    const items = entry.items.map((item) => {
                      const itemActive = Boolean(item.href && isActive(item.href));
                      return item.href ? (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setFlyout(null)}
                          aria-current={itemActive ? "page" : undefined}
                          className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[12.5px] font-medium transition-[color,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                            itemActive ? sidebarSubActive : sidebarSubInactive
                          }`}
                        >
                          {itemActive && (
                            <span
                              aria-hidden="true"
                              className="size-1.5 shrink-0 rounded-full bg-accent"
                            />
                          )}
                          <span className="truncate flex-1">{item.label}</span>
                          {item.badge !== undefined && item.badge > 0 && (
                            <span className="inline-flex min-w-[18px] h-[18px] shrink-0 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold leading-none text-accent-ink tabular-nums">
                              {item.badge > 99 ? "99+" : item.badge}
                            </span>
                          )}
                        </Link>
                      ) : (
                        <span
                          key={item.label}
                          className="flex items-center justify-between gap-2 px-2 py-1.5 text-[12.5px] text-ink-muted"
                        >
                          {item.label}
                          <span className="shrink-0 text-xs opacity-75">
                            {product.comingSoon}
                          </span>
                        </span>
                      );
                    });

                    if (collapsed) {
                      return (
                        <Popover.Root
                          key={entry.key}
                          open={flyoutOpen}
                          onOpenChange={(open) =>
                            setFlyout((current) =>
                              open
                                ? { group: entry.key, pathname }
                                : current?.group === entry.key
                                  ? null
                                  : current,
                            )
                          }
                        >
                          <Popover.Trigger
                            aria-label={entry.label}
                            title={entry.label}
                            className={`relative mx-auto flex size-9 cursor-pointer items-center justify-center rounded-lg transition-[color,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                              isSelected || flyoutOpen
                                ? sidebarActive
                                : sidebarInactive
                            }`}
                          >
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                isSelected ? "text-accent" : "text-ink-secondary"
                              }`}
                              aria-hidden="true"
                            />
                            {entry.badge !== undefined && entry.badge > 0 && (
                              <span className="absolute -top-1 -right-1 inline-flex min-w-[16px] h-[16px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold leading-none text-accent-ink tabular-nums shadow-xs">
                                {entry.badge > 99 ? "99+" : entry.badge}
                              </span>
                            )}
                          </Popover.Trigger>
                          <Popover.Portal>
                            <Popover.Positioner
                              side="right"
                              align="start"
                              sideOffset={14}
                              className="z-50"
                            >
                              <Popover.Popup className="owner-sidebar motion-base-popover max-h-[var(--available-height)] w-60 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2 text-[var(--ink-primary)] shadow-lg outline-none">
                                <Popover.Title className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                                  {entry.label}
                                </Popover.Title>
                                <div className="space-y-0.5">{items}</div>
                              </Popover.Popup>
                            </Popover.Positioner>
                          </Popover.Portal>
                        </Popover.Root>
                      );
                    }

                    return (
                      <div key={entry.key} className="min-w-0">
                        <button
                          type="button"
                          aria-expanded={expanded}
                          onClick={() =>
                            setActiveGroup((prev) =>
                              prev === entry.key ? (entry.key === "settings" && settingsRoute ? "settings-collapsed" : null) : entry.key,
                            )
                          }
                          className={`flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-[color,background-color,transform] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                            isSelected ? sidebarActive : sidebarInactive
                          }`}
                        >
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isSelected ? "text-accent" : "text-ink-secondary"
                            }`}
                            aria-hidden="true"
                          />
                          <span className="min-w-0 flex-1 whitespace-nowrap text-left">
                            {entry.label}
                          </span>
                          {entry.badge !== undefined && entry.badge > 0 && (
                            <span className="inline-flex min-w-[18px] h-[18px] shrink-0 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold leading-none text-accent-ink tabular-nums">
                              {entry.badge > 99 ? "99+" : entry.badge}
                            </span>
                          )}
                          <ChevronDown
                            className={`h-3.5 w-3.5 shrink-0 text-ink-muted transition-transform duration-150 ${
                              expanded ? "rotate-180" : ""
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                        <div className="motion-accordion" data-open={expanded} aria-hidden={!expanded}>
                          <div>
                            <div className="ml-4 mt-0.5 space-y-0.5 border-l border-[var(--border-subtle)] py-0.5 pl-2.5">
                              {expanded ? items : null}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* Rodapé compacto: Recolher (32px), Usuário (40px, avatar 28px) e Sair (36px); em altura < 900px usa máx. 2 linhas */}
          <div className="space-y-1.5 border-t border-[var(--border-subtle)] p-2">
            <div className={collapsed ? "space-y-1.5" : "flex flex-col gap-1.5 [@media(max-height:899px)]:flex-row"}>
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
                    ? "mx-auto size-10 justify-center px-0"
                    : "h-8 w-full gap-2 px-2.5 [@media(max-height:899px)]:flex-1",
                ].join(" ")}
              >
                {collapsed ? (
                  <PanelLeftOpen className="size-4 shrink-0" aria-hidden="true" />
                ) : (
                  <PanelLeftClose className="size-4 shrink-0" aria-hidden="true" />
                )}
                {!collapsed && (
                  <span className="truncate">
                    {locale === "es" ? "Contraer menú" : "Recolher menu"}
                  </span>
                )}
              </button>

              {!collapsed && (
                <button
                  type="button"
                  onClick={logout}
                  aria-label={t.common.logout}
                  className="hidden h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-subtle/60 px-2.5 text-xs font-semibold text-[var(--ink-secondary)] transition-[color,background-color] hover:bg-subtle hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [@media(max-height:899px)]:inline-flex"
                >
                  <LogOut className="size-4 shrink-0" aria-hidden="true" />
                  <span>{t.common.logout}</span>
                </button>
              )}
            </div>

            <Link
              href="/owner/settings"
              title={`${session.name} (${session.email})`}
              className={[
                "flex min-w-0 items-center rounded-lg bg-subtle/60 transition-[color,background-color] hover:bg-subtle cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                collapsed
                  ? "mx-auto size-10 justify-center p-0"
                  : "h-10 gap-2 px-2.5",
              ].join(" ")}
            >
              {session.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={session.avatarUrl}
                  alt={session.name}
                  className="size-7 shrink-0 rounded-full border border-border-subtle object-cover"
                />
              ) : (
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-subtle text-xs font-semibold text-ink">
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
                  ? "mx-auto size-10 px-0"
                  : "h-9 w-full gap-2 px-3 [@media(max-height:899px)]:hidden",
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
            collapsed ? "lg:pl-[72px]" : "lg:pl-[248px]",
          ].join(" ")}
        >
          <main
            className={`w-full min-w-0 flex-1 overflow-x-clip px-3.5 sm:px-5 lg:px-6 ${
              isAgendaPage || isWhatsAppInboxPage
                ? "min-h-0 overflow-hidden pt-3 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-4"
                : "py-5 pb-[calc(7.5rem+env(safe-area-inset-bottom))] lg:py-6 lg:pb-24"
            }`}
          >
            {isAgendaPage || isWhatsAppInboxPage ? (
              children
            ) : (
              <PageMotion pathname={pathname}>{children}</PageMotion>
            )}
          </main>
        </div>
      </div>

      {/* Bottom Bar Mobile com safe-area e 5 colunas iguais (ícone 22px + rótulo 12px sem truncar) */}
      <nav
        aria-label="Navegação móvel"
        className="owner-sidebar fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 px-1.5 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] text-[var(--ink-primary)] backdrop-blur-md lg:hidden shadow-lg"
      >
        <div className="mx-auto grid w-full max-w-lg grid-cols-5 gap-1">
          {mobileItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={[
                  "flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-lg border px-1 py-1.5 text-xs font-medium transition-[color,background-color] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent",
                  active
                    ? "border-[var(--border-strong)] bg-subtle text-ink font-semibold shadow-xs"
                    : "border-transparent text-[var(--ink-secondary)] hover:text-ink",
                ].join(" ")}
              >
                <Icon
                  className={`size-[22px] shrink-0 ${active ? "text-accent" : ""}`}
                  aria-hidden="true"
                />
                <span className="whitespace-nowrap text-center leading-none">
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
