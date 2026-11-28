"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";

export type ThemeMode = "light" | "dark";

export type ThemePalette =
  | "indigo"
  | "royal"
  | "ocean"
  | "emerald"
  | "amber"
  | "ruby"
  | "violet"
  | "graphite";

export interface PaletteOption {
  id: ThemePalette;
  swatchLight: string;
  swatchDark: string;
}

export const THEME_PALETTES: PaletteOption[] = [
  { id: "indigo", swatchLight: "#4F46E5", swatchDark: "#818CF8" },
  { id: "royal", swatchLight: "#2563EB", swatchDark: "#60A5FA" },
  { id: "ocean", swatchLight: "#0E7490", swatchDark: "#22D3EE" },
  { id: "emerald", swatchLight: "#047857", swatchDark: "#34D399" },
  { id: "amber", swatchLight: "#B45309", swatchDark: "#FBBF24" },
  { id: "ruby", swatchLight: "#BE123C", swatchDark: "#FB7185" },
  { id: "violet", swatchLight: "#7C3AED", swatchDark: "#A78BFA" },
  { id: "graphite", swatchLight: "#374151", swatchDark: "#D1D5DB" },
];

const MODE_STORAGE_KEY = "atelier_agenda_theme_mode";
const PALETTE_STORAGE_KEY = "atelier_agenda_theme_palette";
const THEME_CHANGE_EVENT = "atelier:theme-change";

const DEFAULT_MODE: ThemeMode = "light";
const DEFAULT_PALETTE: ThemePalette = "royal";

const legacyPalettes: Readonly<Record<string, ThemePalette>> = {
  matte: "graphite", cyan: "ocean", teal: "ocean", gold: "amber", terracotta: "amber",
  cobalt: "royal", rose: "ruby", velvet: "violet", obsidian: "graphite", petrol: "ocean",
};

export function applyDashboardTheme(mode: ThemeMode, palette: ThemePalette) {
  const root = document.documentElement;
  root.dataset.theme = mode;
  root.dataset.palette = palette;
  root.classList.toggle("dark", mode === "dark");
}

const VALID_PALETTES = new Set<string>(THEME_PALETTES.map((p) => p.id));

function readStoredMode(): ThemeMode {
  if (typeof window === "undefined") return DEFAULT_MODE;
  try {
    const raw = window.localStorage.getItem(MODE_STORAGE_KEY);
    return raw === "dark" || raw === "light" ? raw : DEFAULT_MODE;
  } catch {
    return DEFAULT_MODE;
  }
}

function readStoredPalette(): ThemePalette {
  if (typeof window === "undefined") return DEFAULT_PALETTE;
  try {
    const raw = window.localStorage.getItem(PALETTE_STORAGE_KEY);
    if (!raw) return DEFAULT_PALETTE;
    if (VALID_PALETTES.has(raw)) return raw as ThemePalette;
    return Object.hasOwn(legacyPalettes, raw) ? legacyPalettes[raw]! : DEFAULT_PALETTE;
  } catch {
    return DEFAULT_PALETTE;
  }
}

function subscribeThemeStore(callback: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const onStorage = () => callback();
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_CHANGE_EVENT, onStorage);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_CHANGE_EVENT, onStorage);
  };
}

interface ThemeContextValue {
  mode: ThemeMode;
  palette: ThemePalette;
  setMode: (next: ThemeMode) => void;
  toggleMode: () => void;
  setPalette: (next: ThemePalette) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const mode = useSyncExternalStore<ThemeMode>(
    subscribeThemeStore,
    readStoredMode,
    () => DEFAULT_MODE,
  );

  const palette = useSyncExternalStore<ThemePalette>(
    subscribeThemeStore,
    readStoredPalette,
    () => DEFAULT_PALETTE,
  );

  const setMode = useCallback((next: ThemeMode) => {
    try {
      window.localStorage.setItem(MODE_STORAGE_KEY, next);
      if (document.documentElement.dataset.theme) applyDashboardTheme(next, readStoredPalette());
    } catch {
      // Ignora falhas de storage
    }
    window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT));
  }, []);

  const toggleMode = useCallback(() => {
    setMode(readStoredMode() === "dark" ? "light" : "dark");
  }, [setMode]);

  const setPalette = useCallback((next: ThemePalette) => {
    try {
      window.localStorage.setItem(PALETTE_STORAGE_KEY, next);
      if (document.documentElement.dataset.theme) applyDashboardTheme(readStoredMode(), next);
    } catch {
      // Ignora falhas de storage
    }
    window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT));
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ mode, palette, setMode, toggleMode, setPalette }),
    [mode, palette, setMode, toggleMode, setPalette],
  );

  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return ctx;
}
