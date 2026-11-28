import localFont from "next/font/local";

// Single source for the owner workspace font; the public site keeps Poppins.
export const ownerUiFont = localFont({
  src: "./fonts/InterVariable.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-ui",
  fallback: ["system-ui", "Segoe UI", "Arial", "sans-serif"],
});
