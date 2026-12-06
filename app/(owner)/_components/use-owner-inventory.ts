"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api-client";

export function useOwnerInventory<T>(path: string | null, revision = 0) {
  const key = path ? path + "#" + revision : null;
  const [result, setResult] = useState<{ path: string; key: string; data: T | null }>();
  useEffect(() => {
    if (!path || !key) return;
    const controller = new AbortController();
    void apiRequest<T>(path, { signal: controller.signal }).then(
      (data) => { if (!controller.signal.aborted) setResult({ path, key, data }); },
      () => { if (!controller.signal.aborted) setResult({ path, key, data: null }); },
    );
    return () => controller.abort();
  }, [path, key]);
  // Mantém os dados da mesma rota visíveis durante revalidação por revision (ex.: INVENTORY_CHANGED_EVENT),
  // evitando flicker enquanto recarrega a lista completa de itens e novos produtos.
  if (!path || !result) return undefined;
  return result.key === key || result.path === path ? result.data : undefined;
}
