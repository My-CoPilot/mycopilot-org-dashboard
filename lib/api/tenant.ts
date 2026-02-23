import apiClient from "@/lib/api/client";

export type TenantAuthMethod = "PASSWORD" | "SSO";

export interface TenantTheme {
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  logoUrl?: string;
}

export interface TenantAuthProvider {
  id: string;
  label: string;
  url?: string;
}

export interface TenantAuthConfig {
  passwordEnabled: boolean;
  ssoEnabled: boolean;
  ssoProviders: TenantAuthProvider[];
}

export interface TenantBundle {
  id: string;
  slug: string;
  name: string;
  logoUrl?: string;
  theme?: TenantTheme | null;
  auth: TenantAuthConfig;
}

interface ApiEnvelope<T> {
  status?: boolean;
  message?: string;
  data: T;
}

const defaultTenantAuthConfig: TenantAuthConfig = {
  passwordEnabled: true,
  ssoEnabled: false,
  ssoProviders: [],
};

function looksLikeEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function looksLikeDomain(value: string) {
  return /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(value);
}

function looksLikeSlug(value: string) {
  return /^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(value);
}

function normalizeIdentifier(value: string): string {
  return value.trim().toLowerCase();
}

function extractSlugFallbackFromIdentifier(identifier: string): string | null {
  if (looksLikeSlug(identifier)) return identifier;

  if (looksLikeEmail(identifier)) {
    const domain = identifier.split("@")[1] ?? "";
    const firstLabel = domain.split(".")[0] ?? "";
    return looksLikeSlug(firstLabel) ? firstLabel : null;
  }

  if (looksLikeDomain(identifier)) {
    const firstLabel = identifier.split(".")[0] ?? "";
    return looksLikeSlug(firstLabel) ? firstLabel : null;
  }

  return null;
}

function parseTenantAuth(raw: unknown): TenantAuthConfig {
  const auth = (raw ?? {}) as Record<string, unknown>;
  const providers = Array.isArray(auth.ssoProviders) ? auth.ssoProviders : [];

  return {
    passwordEnabled:
      typeof auth.passwordEnabled === "boolean" ? auth.passwordEnabled : true,
    ssoEnabled: typeof auth.ssoEnabled === "boolean" ? auth.ssoEnabled : false,
    ssoProviders: providers
      .map((provider): TenantAuthProvider | null => {
        if (!provider || typeof provider !== "object") return null;
        const value = provider as Record<string, unknown>;
        const id = String(value.id ?? "");
        if (!id) return null;
        return {
          id,
          label: String(value.label ?? id),
          url: value.url ? String(value.url) : undefined,
        };
      })
      .filter((provider): provider is TenantAuthProvider => !!provider),
  };
}

function parseTenantBundle(raw: unknown): TenantBundle {
  const payload = (raw ?? {}) as Record<string, unknown>;
  const id = String(payload.id ?? "");
  const slug = String(payload.slug ?? "");
  const name = String(payload.name ?? "");

  if (!slug || !name) {
    throw new Error("Invalid tenant payload");
  }

  const theme = (payload.theme as TenantTheme | null | undefined) ?? null;
  const logoUrl = String(payload.logoUrl ?? theme?.logoUrl ?? "") || undefined;
  const auth = parseTenantAuth(payload.auth) ?? defaultTenantAuthConfig;

  return {
    id,
    slug,
    name,
    logoUrl,
    theme,
    auth,
  };
}

export async function getTenantBySlug(slug: string): Promise<TenantBundle> {
  const normalizedSlug = normalizeIdentifier(slug);

  const [orgResponse, configResponse] = await Promise.all([
    apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      `/api/v1/orgs/by-slug/${encodeURIComponent(normalizedSlug)}`
    ),
    apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      `/api/v1/orgs/config/${encodeURIComponent(normalizedSlug)}`
    ),
  ]);

  const orgData = orgResponse.data?.data ?? {};
  const configData = configResponse.data?.data ?? {};

  return parseTenantBundle({
    ...orgData,
    ...configData,
    slug: normalizedSlug,
  });
}

export async function resolveTenant(identifier: string): Promise<TenantBundle> {
  const normalizedIdentifier = normalizeIdentifier(identifier);

  try {
    const response = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      "/api/v1/orgs/resolve",
      { identifier: normalizedIdentifier }
    );
    const payload = response.data?.data ?? {};
    const slug = String(payload.slug ?? "");
    if (slug) {
      return getTenantBySlug(slug);
    }
  } catch {
    // fall back to local slug heuristics if resolve endpoint is unavailable.
  }

  const slugFallback = extractSlugFallbackFromIdentifier(normalizedIdentifier);
  if (!slugFallback) {
    throw new Error("Organization could not be resolved from the provided value");
  }

  return getTenantBySlug(slugFallback);
}
