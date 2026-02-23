import type { TenantBundle } from "@/lib/api/tenant";

const CACHE_KEY_PREFIX = "mcp_tenant_bundle";
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

interface TenantCacheRecord {
  value: TenantBundle;
  expiresAt: number;
}

function getCacheKey(slug: string) {
  return `${CACHE_KEY_PREFIX}:${slug}`;
}

export function getCachedTenantBundle(slug: string): TenantBundle | null {
  if (typeof window === "undefined") return null;
  const raw = window.sessionStorage.getItem(getCacheKey(slug));
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as TenantCacheRecord;
    if (!parsed?.expiresAt || Date.now() > parsed.expiresAt) {
      window.sessionStorage.removeItem(getCacheKey(slug));
      return null;
    }
    return parsed.value ?? null;
  } catch {
    window.sessionStorage.removeItem(getCacheKey(slug));
    return null;
  }
}

export function setCachedTenantBundle(bundle: TenantBundle) {
  if (typeof window === "undefined") return;
  const record: TenantCacheRecord = {
    value: bundle,
    expiresAt: Date.now() + CACHE_TTL_MS,
  };
  window.sessionStorage.setItem(getCacheKey(bundle.slug), JSON.stringify(record));
}
