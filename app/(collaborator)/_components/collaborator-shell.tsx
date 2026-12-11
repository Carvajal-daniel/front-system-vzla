"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Popover } from "@base-ui/react/popover";
import { motion, useReducedMotion } from "framer-motion";
import { Toaster } from "sonner";
import {
  Ban,
  CalendarDays,
  ChevronsUpDown,
  Clock,
  Globe2,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  UserCircle2,
} from "lucide-react";
import { useLocale } from "@/lib/i18n/locale-context";
import { applyDashboardTheme, useTheme } from "@/lib/theme-context";
import { useSidebarCollapsed } from "@/lib/use-sidebar-collapsed";
import { useSession } from "@/components/ui/auth-guard";
import { CompanyAvatar } from "@/components/ui/company-avatar";
import { LocaleSwitcher } from "@/components/ui/locale-switcher";
import { NavPendingIndicator, useNavigationProgress } from "@/components/ui/navigation-progress";
import { NotificationsBell } from "@/components/ui/notifications-bell";
import { RouteLoadingSkeleton } from "@/components/ui/route-loading-skeleton";
import { ThemeCustomizer } from "@/components/ui/theme-customizer";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function CollaboratorShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { isPending, isPendingHref } = useNavigationProgress();
  const reducedMotion = useReducedMotion();
  const { t } = useLocale();
  const { mode, palette } = useTheme();
  const { session, logout } = useSession();
  const { collapsed, toggle } = useSidebarCollapsed();
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  useEffect(() => {
    applyDashboardTheme(mode, palette);
  }, [mode, palette]);

  useEffect(() => () => {
    const root = document.documentElement;
    delete root.dataset.theme;
    delete root.dataset.palette;
    root.classList.remove("dark");
  }, []);

  const navItems = [
    { href: "/collaborator", label: t.nav.collaboratorAgenda, icon: CalendarDays },
    { href: "/collaborator/schedule", label: t.nav.collaboratorSchedule, icon: Clock },
    { href: "/collaborator/blocks", label: t.nav.collaboratorBlocks, icon: Ban },
    { href: "/collaborator/profile", label: t.nav.collaboratorProfile, icon: UserCircle2 },
  ];

  const isActive = (href: string) =>
    href === "/collaborator"
      ? pathname === "/collaborator"
      : pathname.startsWith(href);

  const activeItem = navItems.find((item) => isActive(item.href)) ?? navItems[0];

  return (
    <div
      data-palette={palette}
      data-theme={mode}
      className={[
        mode === "dark" ? "dark" : "",
        "dashboard-shell min-h-dvh flex bg-canvas text-ink transition-colors duration-200",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Sidebar retrátil à esquerda (desktop) */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 76 : 232 }}
        transition={{ duration: reducedMotion ? 0 : 0.22, ease: [0.23, 1, 0.32, 1] }}
        className="hidden md:flex md:flex-col md:fixed md:inset-y-0 z-30 border-r border-border-subtle bg-surface overflow-visible"
      >
        <div
          className={[
            "flex h-14 items-center border-b border-border-subtle",
            collapsed ? "justify-center px-2" : "px-3.5",
          ].join(" ")}
        >
          {collapsed ? (
            <CompanyAvatar url={session.company.avatarUrl} />
          ) : (
            <div className="flex items-center gap-2.5 min-w-0">
              <CompanyAvatar url={session.company.avatarUrl} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold leading-tight text-ink">
                  {session.company.companyName}
                </p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-mono text-ink-muted truncate">
                  <Globe2 className="size-3 shrink-0" aria-hidden="true" />
                  {session.company.timezone}
                </p>
              </div>
            </div>
          )}
        </div>

        <nav
          aria-label="Navegação do colaborador"
          className="flex-1 space-y-0.5 p-2 overflow-y-auto"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            const pending = isPendingHref(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                title={collapsed ? item.label : undefined}
                className={[
                  "group relative flex min-h-9 items-center rounded-lg text-[13px] font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  collapsed ? "mx-auto size-9 justify-center px-0" : "gap-2.5 px-2.5 py-1.5",
                  active
                    ? "sidebar-item-active text-ink font-medium"
                    : pending
                      ? "bg-accent-soft/60 text-ink"
                      : "text-ink-secondary hover:bg-subtle/60 hover:text-ink",
                ].join(" ")}
              >
                {active && !collapsed && (
                  <motion.span
                    layoutId="collab-sidebar-active"
                    className="pointer-events-none absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r-full bg-accent"
                    transition={reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
                <Icon
                  className={`size-4 shrink-0 transition-colors ${
                    active || pending
                      ? "text-[var(--accent-text,var(--accent-primary))]"
                      : "text-ink-muted group-hover:text-ink-secondary"
                  }`}
                  aria-hidden="true"
                />
                {!collapsed && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
                <NavPendingIndicator pending={pending} compact={collapsed} />

                {/* Tooltip flutuante elegante no modo compacto */}
                {collapsed && (
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute left-[calc(100%+12px)] z-50 whitespace-nowrap rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink shadow-lg opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                  >
                    {item.label}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Rodapé compacto: menu suspenso do perfil (com Sair integrado) + botão de recolher na mesma linha */}
        <div className="border-t border-border-subtle p-2">
          <div className={collapsed ? "flex flex-col items-center gap-1.5" : "flex items-center gap-1"}>
            {collapsed && (
              <button
                type="button"
                onClick={toggle}
                aria-label={t.common.expandSidebar}
                title={t.common.expandSidebar}
                className="grid size-9 shrink-0 place-items-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-subtle/70 hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <PanelLeftOpen className="size-4" aria-hidden="true" />
              </button>
            )}

            <Popover.Root open={profileMenuOpen} onOpenChange={setProfileMenuOpen}>
              <Popover.Trigger
                title={collapsed ? `${session.name} (${session.email})` : undefined}
                aria-label={session.name}
                className={[
                  "group flex min-w-0 cursor-pointer items-center rounded-lg transition-colors duration-150 hover:bg-subtle/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  collapsed ? "mx-auto size-9 justify-center p-0" : "h-9 flex-1 gap-2 px-2",
                ].join(" ")}
              >
                {session.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={session.avatarUrl}
                    alt={session.name}
                    className="size-7 shrink-0 rounded-full object-cover border border-border-subtle"
                  />
                ) : (
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-accent-soft text-xs font-semibold text-[var(--accent-text,var(--accent-primary))]">
                    {getInitials(session.name)}
                  </span>
                )}
                {!collapsed && (
                  <>
                    <span className="min-w-0 flex-1 truncate text-left text-xs font-medium text-ink">
                      {session.name}
                    </span>
                    <ChevronsUpDown
                      className="size-3.5 shrink-0 text-ink-muted transition-colors group-hover:text-ink-secondary"
                      aria-hidden="true"
                    />
                  </>
                )}
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner
                  side={collapsed ? "right" : "top"}
                  align={collapsed ? "end" : "start"}
                  sideOffset={8}
                  className="z-50"
                >
                  <Popover.Popup className="motion-base-popover w-56 rounded-xl border border-border-subtle bg-surface p-1.5 text-ink shadow-lg outline-none">
                    <div className="mb-1 border-b border-border-subtle px-2.5 py-2">
                      <p className="truncate text-xs font-semibold text-ink">
                        {session.name}
                      </p>
                      <p className="truncate text-xs text-ink-muted">
                        {session.email}
                      </p>
                    </div>
                    <div className="space-y-0.5">
                      <Link
                        href="/collaborator/profile"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition-colors duration-150 hover:bg-subtle/70 hover:text-ink"
                      >
                        <UserCircle2 className="size-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                        <span className="truncate">{t.nav.collaboratorProfile}</span>
                      </Link>
                      <div className="my-1 border-t border-border-subtle" />
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          logout();
                        }}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition-colors duration-150 hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)]"
                      >
                        <LogOut className="size-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{t.common.logout}</span>
                      </button>
                    </div>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>

            {!collapsed && (
              <button
                type="button"
                onClick={toggle}
                aria-label={t.common.collapseSidebar}
                title={t.common.collapseSidebar}
                className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-subtle/70 hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <PanelLeftClose className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </motion.aside>

      {/* Conteúdo principal + Topbar limpo */}
      <div
        className={[
          "flex flex-1 flex-col min-w-0 transition-[padding] duration-220 ease-out",
          collapsed ? "md:pl-[76px]" : "md:pl-[232px]",
        ].join(" ")}
      >
        <header data-shell-header className="sticky top-0 z-20 h-14 border-b border-border-subtle bg-surface/95 backdrop-blur-md">
          <div className="flex h-full w-full items-center justify-between gap-3 px-3.5 sm:px-5 lg:px-6">
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink-muted md:hidden truncate leading-none mb-0.5">
                {session.company.companyName}
              </p>
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-ink truncate leading-tight">
                {activeItem.label}
              </h1>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <NotificationsBell />
              <ThemeCustomizer />
              <LocaleSwitcher />
              <button
                type="button"
                onClick={logout}
                aria-label={t.common.logout}
                title={t.common.logout}
                className="grid md:hidden min-h-11 min-w-11 place-items-center rounded-lg border border-border-subtle bg-surface text-ink-secondary hover:border-border-strong hover:text-ink cursor-pointer"
              >
                <LogOut className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        <main className="w-full flex-1 px-3.5 py-5 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-5 lg:px-6 lg:py-6 lg:pb-10">
          {isPending ? <RouteLoadingSkeleton variant="collaborator" /> : children}
        </main>
      </div>

      {/* Bottom Bar Mobile com safe-area e alvos de toque confortáveis (>= 48px) */}
      <nav
        aria-label="Navegação móvel"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border-subtle bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden shadow-lg"
      >
        <div className="grid w-full max-w-lg grid-cols-4 mx-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            const pending = isPendingHref(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={[
                  "relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 px-1 py-1.5 text-xs font-medium transition-colors",
                  active || pending ? "text-accent font-semibold" : "text-ink-muted hover:text-ink",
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
                <NavPendingIndicator pending={pending} compact />
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Toaster sincronizado com o tema claro/escuro do shell */}
      <Toaster theme={mode} richColors position="bottom-right" />
    </div>
  );
}
