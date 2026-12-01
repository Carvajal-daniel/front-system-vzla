import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { LocaleProvider } from "@/lib/i18n/locale-context";
import { ThemeProvider } from "@/lib/theme-context";
import { PrivacyProvider } from "@/lib/privacy-context";
import "./globals.css";

const poppins = localFont({
  src: [
    { path: "./fonts/Poppins-400.woff2", weight: "400" },
    { path: "./fonts/Poppins-500.woff2", weight: "500" },
    { path: "./fonts/Poppins-600.woff2", weight: "600" },
    { path: "./fonts/Poppins-700.woff2", weight: "700" },
  ],
  variable: "--font-poppins",
  display: "swap",
  fallback: ["system-ui", "Segoe UI", "Arial", "sans-serif"],
});

const geistMono = localFont({
  src: "./fonts/GeistMonoVariable.woff2",
  weight: "100 900",
  variable: "--font-geist-mono",
  display: "swap",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
});

export const metadata: Metadata = {
  title: {
    default: "Atelier Agenda — Gestão de Barbearias e Salões",
    template: "%s | Atelier Agenda",
  },
  description:
    "Plataforma de agendamento online e gestão operacional para barbearias e salões no Brasil e na Venezuela.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/fa.png", type: "image/png", sizes: "512x512" },
    ],
    shortcut: "/favicon.ico",
    apple: "/fa.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F8FAFC" },
    { media: "(prefers-color-scheme: dark)", color: "#09090B" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${poppins.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-dvh flex flex-col bg-canvas text-ink">
        <ThemeProvider>
          <PrivacyProvider>
            <LocaleProvider>{children}</LocaleProvider>
          </PrivacyProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
