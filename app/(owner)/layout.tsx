import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AuthGuard } from "@/components/ui/auth-guard";
import { NavigationProgressProvider } from "@/components/ui/navigation-progress";
import { ownerUiFont } from "../owner-font";
import { OwnerShell } from "./_components/owner-shell";

export const instant = false;

export const metadata: Metadata = {
  title: "Painel do Proprietário",
  robots: { index: false, follow: false },
};

export default function OwnerLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGuard requiredRole="OWNER">
      <div className={`${ownerUiFont.variable} owner-font-scope`}>
        <NavigationProgressProvider>
          <OwnerShell fontClassName={ownerUiFont.variable}>{children}</OwnerShell>
        </NavigationProgressProvider>
      </div>
    </AuthGuard>
  );
}
