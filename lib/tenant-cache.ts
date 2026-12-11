/**
 * Cache em memória estritamente isolado por tenant (companyId) e usuário (userId),
 * com staleTime configurável e deduplicação de requisições concorrentes (in-flight).
 * Sempre limpo no logout ou expiração de sessão para impedir vazamento entre contas.
 */

interface CacheEntry {
  value: unknown;
  fetchedAt: number;
}

const dataCache = new Map<string, CacheEntry>();
const inFlightCache = new Map<string, Promise<unknown>>();

function buildScopedKey(scope: string, key: string): string {
  return `${scope}::${key}`;
}

export function getTenantCacheValue<T>(
  scope: string,
  key: string,
  staleTimeMs: number,
): T | undefined {
  if (!scope) return undefined;
  const fullKey = buildScopedKey(scope, key);
  const entry = dataCache.get(fullKey);
  if (!entry) return undefined;
  if (Date.now() - entry.fetchedAt > staleTimeMs) return undefined;
  return entry.value as T;
}

export function setTenantCacheValue<T>(scope: string, key: string, value: T): void {
  if (!scope) return;
  dataCache.set(buildScopedKey(scope, key), {
    value,
    fetchedAt: Date.now(),
  });
}

export function invalidateTenantCache(scope?: string, keyPrefix?: string): void {
  if (!scope) {
    dataCache.clear();
    inFlightCache.clear();
    return;
  }
  const prefix = keyPrefix ? `${scope}::${keyPrefix}` : `${scope}::`;
  for (const key of dataCache.keys()) {
    if (key.startsWith(prefix)) dataCache.delete(key);
  }
  for (const key of inFlightCache.keys()) {
    if (key.startsWith(prefix)) inFlightCache.delete(key);
  }
}

export function clearTenantCache(): void {
  dataCache.clear();
  inFlightCache.clear();
}

export async function fetchWithTenantCache<T>(
  scope: string,
  key: string,
  staleTimeMs: number,
  fetcher: () => Promise<T>,
  forceRefresh = false,
): Promise<T> {
  if (!scope) {
    return fetcher();
  }
  const fullKey = buildScopedKey(scope, key);
  if (!forceRefresh) {
    const cached = getTenantCacheValue<T>(scope, key, staleTimeMs);
    if (cached !== undefined) {
      return cached;
    }
    const existingFlight = inFlightCache.get(fullKey);
    if (existingFlight) {
      return existingFlight as Promise<T>;
    }
  }

  const promise = fetcher()
    .then((result) => {
      dataCache.set(fullKey, { value: result, fetchedAt: Date.now() });
      return result;
    })
    .finally(() => {
      if (inFlightCache.get(fullKey) === promise) {
        inFlightCache.delete(fullKey);
      }
    });

  inFlightCache.set(fullKey, promise);
  return promise;
}
