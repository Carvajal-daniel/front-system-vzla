"use client";

import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

interface NavigationProgressContextValue {
  isPending: boolean;
  isNavigating: boolean;
  pendingHref: string | null;
  startNavigation: (href: string) => void;
  isPendingHref: (href: string) => boolean;
}

const NavigationProgressContext =
  createContext<NavigationProgressContextValue>({
    isPending: false,
    isNavigating: false,
    pendingHref: null,
    startNavigation: () => undefined,
    isPendingHref: () => false,
  });

export function useNavigationProgress(): NavigationProgressContextValue {
  return useContext(NavigationProgressContext);
}

/**
 * Normaliza pathname + query string para comparar links internos de forma determinística.
 */
function normalizeInternalHref(rawHref: string): string | null {
  if (typeof window === "undefined") return null;
  const trimmed = rawHref.trim();
  if (
    !trimmed ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("mailto:") ||
    trimmed.startsWith("tel:") ||
    trimmed.startsWith("javascript:")
  ) {
    return null;
  }
  try {
    const url = new URL(trimmed, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    const normalizedPath =
      url.pathname.length > 1 && url.pathname.endsWith("/")
        ? url.pathname.slice(0, -1)
        : url.pathname;
    return `${normalizedPath}${url.search}`;
  } catch {
    return null;
  }
}

function getCurrentRouteKey(): string {
  if (typeof window === "undefined") return "";
  const pathname =
    window.location.pathname.length > 1 && window.location.pathname.endsWith("/")
      ? window.location.pathname.slice(0, -1)
      : window.location.pathname;
  return `${pathname}${window.location.search}`;
}

/**
 * Observador isolado em Suspense para ler usePathname + useSearchParams
 * sem violar o prerender de cacheComponents no Next.js 16.
 */
function RouteChangeObserver({ onRouteSettled }: { onRouteSettled: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;
  const previousKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (previousKeyRef.current === null) {
      previousKeyRef.current = routeKey;
      return;
    }
    if (previousKeyRef.current !== routeKey) {
      previousKeyRef.current = routeKey;
      onRouteSettled();
    }
  }, [onRouteSettled, routeKey]);

  return null;
}

/**
 * Contexto global de transição de rotas para alimentar o skeleton imediato na área
 * de conteúdo (<main>) e o indicador discreto no item clicado do menu.
 */
export function NavigationProgressProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [isPending, setIsPending] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  const activeRef = useRef(false);
  const safetyTimerRef = useRef<number | null>(null);

  const clearSafetyTimer = useCallback(() => {
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const finishNavigation = useCallback(() => {
    if (!activeRef.current) return;
    activeRef.current = false;
    clearSafetyTimer();
    setIsPending(false);
    setPendingHref(null);
  }, [clearSafetyTimer]);

  const startNavigation = useCallback(
    (rawHref: string) => {
      const normalized = normalizeInternalHref(rawHref);
      if (!normalized) return;
      if (normalized === getCurrentRouteKey()) return;

      clearSafetyTimer();
      activeRef.current = true;
      setPendingHref(normalized);
      setIsPending(true);

      // Timeout de segurança para nunca manter o estado pendente travado se a navegação for cancelada.
      safetyTimerRef.current = window.setTimeout(() => {
        finishNavigation();
      }, 8000);
    },
    [clearSafetyTimer, finishNavigation],
  );

  // Interceptação segura em fase de captura para iniciar o feedback imediatamente em qualquer <Link> interno.
  useEffect(() => {
    const handleDocumentClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor) return;
      if (
        anchor.hasAttribute("download") ||
        (anchor.target && anchor.target !== "_self") ||
        anchor.dataset.noNavProgress === "true"
      ) {
        return;
      }
      const hrefAttr = anchor.getAttribute("href");
      if (!hrefAttr) return;
      startNavigation(hrefAttr);
    };

    const handlePopState = () => {
      finishNavigation();
    };

    document.addEventListener("click", handleDocumentClick, true);
    window.addEventListener("popstate", handlePopState);
    return () => {
      document.removeEventListener("click", handleDocumentClick, true);
      window.removeEventListener("popstate", handlePopState);
      clearSafetyTimer();
    };
  }, [clearSafetyTimer, finishNavigation, startNavigation]);

  const isPendingHref = useCallback(
    (href: string) => {
      if (!isPending || !pendingHref) return false;
      const normalized = normalizeInternalHref(href);
      return normalized !== null && normalized === pendingHref;
    },
    [isPending, pendingHref],
  );

  const contextValue = useMemo<NavigationProgressContextValue>(
    () => ({
      isPending,
      isNavigating: isPending,
      pendingHref,
      startNavigation,
      isPendingHref,
    }),
    [isPending, pendingHref, startNavigation, isPendingHref],
  );

  return (
    <NavigationProgressContext value={contextValue}>
      <Suspense fallback={null}>
        <RouteChangeObserver onRouteSettled={finishNavigation} />
      </Suspense>
      {children}
    </NavigationProgressContext>
  );
}

/**
 * Indicador sutil de carregamento no item clicado do menu lateral (sem layout shift).
 */
export function NavPendingIndicator({
  pending,
  compact = false,
}: {
  pending: boolean;
  compact?: boolean;
}) {
  if (!pending) return null;
  if (compact) {
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-0.5 -right-0.5 flex size-2.5 items-center justify-center rounded-full bg-surface ring-1 ring-border-subtle"
      >
        <span className="size-1.5 animate-pulse rounded-full bg-accent" />
      </span>
    );
  }
  return (
    <Loader2
      aria-hidden="true"
      className="size-3.5 shrink-0 animate-spin text-accent"
    />
  );
}
