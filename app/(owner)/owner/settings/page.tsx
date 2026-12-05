import { Suspense } from "react";
import { SettingsPanel } from "../../_components/settings-panel";

export const instant = false;

export default function OwnerSettingsPage() {
  return (
    <Suspense fallback={null}>
      <SettingsPanel />
    </Suspense>
  );
}
