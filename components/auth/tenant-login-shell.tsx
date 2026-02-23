"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, ShieldCheck, Building2, LockKeyhole, KeyRound } from "lucide-react";
import { toast } from "sonner";

import { useOrgSlug } from "@/hooks/use-org-slug";
import { login } from "@/lib/api/auth";
import { getTenantBySlug, resolveTenant, type TenantBundle } from "@/lib/api/tenant";
import { getCachedTenantBundle, setCachedTenantBundle } from "@/lib/tenant-cache";
import { setAuthToken } from "@/lib/auth/token";
import {
  useLoginStore,
  type LoginUiError,
  type LoginStoreState,
} from "@/stores/login-store";
import { TenantResolveForm } from "@/components/forms/tenant-resolve-form";
import { TenantEmailLoginForm } from "@/components/forms/tenant-email-login-form";
import { AppButton } from "@/components/shared/app-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function parseAuthError(error: unknown): LoginUiError {
  const responseData = (error as { response?: { data?: { message?: string; code?: string } } })
    ?.response?.data;
  const rawMessage = responseData?.message || "Authentication failed. Please try again.";
  const normalized = rawMessage.toLowerCase();

  if (normalized.includes("invalid email or password")) {
    return { code: "INVALID_CREDENTIALS", message: "Incorrect email or password." };
  }
  if (normalized.includes("not an admin")) {
    return {
      code: "ROLE_RESTRICTED",
      message: "This account does not have dashboard access for this organization.",
    };
  }
  if (normalized.includes("not a member") || normalized.includes("not in this organization")) {
    return {
      code: "USER_NOT_IN_ORG",
      message: "This account is not a member of the selected organization.",
    };
  }
  if (normalized.includes("organization not found")) {
    return {
      code: "WRONG_ORG",
      message: "The selected organization could not be found.",
    };
  }
  if (normalized.includes("sso required")) {
    return {
      code: "SSO_REQUIRED",
      message: "This organization requires single sign-on.",
    };
  }
  if (normalized.includes("password reset required")) {
    return {
      code: "PASSWORD_RESET_REQUIRED",
      message: "Password update is required before continuing.",
    };
  }
  if (normalized.includes("email not verified")) {
    return {
      code: "EMAIL_NOT_VERIFIED",
      message: "Email verification is required before sign in.",
    };
  }
  if (normalized.includes("disabled")) {
    return {
      code: "ACCOUNT_DISABLED",
      message: "This account is disabled. Contact your organization administrator.",
    };
  }
  if (normalized.includes("locked") || normalized.includes("too many attempts")) {
    return {
      code: "ACCOUNT_LOCKED",
      message: "Your account is temporarily locked. Please try again later.",
    };
  }

  return { code: "UNKNOWN", message: rawMessage };
}

function getTokenFromLoginResponse(payload: unknown): string | null {
  const data = payload as { token?: string; data?: { token?: string } };
  return data?.token ?? data?.data?.token ?? null;
}

function getTenantMethodAvailability(tenant: TenantBundle) {
  const { passwordEnabled, ssoEnabled } = tenant.auth;
  return {
    passwordEnabled,
    ssoEnabled,
    bothEnabled: passwordEnabled && ssoEnabled,
    ssoProviders: tenant.auth.ssoProviders,
  };
}

function buildSsoStartUrl(tenant: TenantBundle, callbackUrl: string) {
  const provider = tenant.auth.ssoProviders[0];
  if (provider?.url) return provider.url;

  const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ?? "";
  const query = new URLSearchParams({
    orgSlug: tenant.slug,
    callbackUrl,
  });
  if (provider?.id) {
    query.set("provider", provider.id);
  }

  return `${apiBase}/api/v1/auth/sso/start?${query.toString()}`;
}

function buildTenantLoginUrl(slug: string, callbackUrl: string) {
  if (typeof window === "undefined") return `/login`;

  const template = process.env.NEXT_PUBLIC_TENANT_LOGIN_URL_TEMPLATE;
  if (template) {
    const loginUrl = template.replace("{slug}", encodeURIComponent(slug));
    const url = new URL(loginUrl);
    if (callbackUrl && callbackUrl !== "/dashboard") {
      url.searchParams.set("callbackUrl", callbackUrl);
    }
    return url.toString();
  }

  const { protocol, hostname, port } = window.location;
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "org.mycopilot.ca";

  const tenantHost =
    hostname === "localhost" || hostname.endsWith(".localhost")
      ? `${slug}.localhost`
      : `${slug}.${rootDomain}`;

  const url = new URL(`${protocol}//${tenantHost}${port ? `:${port}` : ""}/login`);
  if (callbackUrl && callbackUrl !== "/dashboard") {
    url.searchParams.set("callbackUrl", callbackUrl);
  }
  return url.toString();
}

export function TenantLoginShell() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orgSlugFromHost = useOrgSlug();

  const tenantState = useLoginStore((state: LoginStoreState) => state.tenantState);
  const tenant = useLoginStore((state: LoginStoreState) => state.tenant);
  const tenantError = useLoginStore((state: LoginStoreState) => state.tenantError);
  const selectedAuthMethod = useLoginStore(
    (state: LoginStoreState) => state.selectedAuthMethod
  );
  const callbackUrl = useLoginStore((state: LoginStoreState) => state.callbackUrl);
  const authError = useLoginStore((state: LoginStoreState) => state.authError);
  const setCallbackUrl = useLoginStore(
    (state: LoginStoreState) => state.setCallbackUrl
  );
  const startTenantLoading = useLoginStore(
    (state: LoginStoreState) => state.startTenantLoading
  );
  const setTenantResolved = useLoginStore(
    (state: LoginStoreState) => state.setTenantResolved
  );
  const setTenantError = useLoginStore((state: LoginStoreState) => state.setTenantError);
  const resetTenantLookup = useLoginStore(
    (state: LoginStoreState) => state.resetTenantLookup
  );
  const setSelectedAuthMethod = useLoginStore(
    (state: LoginStoreState) => state.setSelectedAuthMethod
  );
  const setAuthError = useLoginStore((state: LoginStoreState) => state.setAuthError);

  const authSubmitting = useLoginStore((state: LoginStoreState) => state.authSubmitting);
  const setAuthSubmitting = useLoginStore(
    (state: LoginStoreState) => state.setAuthSubmitting
  );

  const loadTenantBySlug = React.useCallback(
    async (slug: string, hydrateFromCache = true) => {
      startTenantLoading();

      if (hydrateFromCache) {
        const cached = getCachedTenantBundle(slug);
        if (cached) {
          setTenantResolved(cached);
        }
      }

      try {
        const bundle = await getTenantBySlug(slug);
        setCachedTenantBundle(bundle);
        setTenantResolved(bundle);
      } catch {
        setTenantError("Unable to resolve organization from hostname.");
      }
    },
    [setTenantError, setTenantResolved, startTenantLoading]
  );

  React.useEffect(() => {
    const requestedCallback = searchParams.get("callbackUrl");
    setCallbackUrl(requestedCallback || "/dashboard");
  }, [searchParams, setCallbackUrl]);

  React.useEffect(() => {
    if (!orgSlugFromHost) {
      resetTenantLookup();
      return;
    }

    void loadTenantBySlug(orgSlugFromHost, true);
  }, [loadTenantBySlug, orgSlugFromHost, resetTenantLookup]);

  const themeStyle = React.useMemo(() => {
    const primary = tenant?.theme?.primaryColor || "#0f766e";
    const accent = tenant?.theme?.accentColor || "#0f172a";
    return {
      "--tenant-primary": primary,
      "--tenant-accent": accent,
    } as React.CSSProperties;
  }, [tenant?.theme?.accentColor, tenant?.theme?.primaryColor]);

  const availability = React.useMemo(
    () => (tenant ? getTenantMethodAvailability(tenant) : null),
    [tenant]
  );
  const isTenantLoading = tenantState === "loading";
  const isGenericEntry = !orgSlugFromHost;

  const handleTenantResolve = React.useCallback(
    async (identifier: string) => {
      startTenantLoading();
      setAuthError(null);
      try {
        const bundle = await resolveTenant(identifier);

        if (isGenericEntry) {
          const loginUrl = buildTenantLoginUrl(bundle.slug, callbackUrl);
          window.location.assign(loginUrl);
          return;
        }

        setCachedTenantBundle(bundle);
        setTenantResolved(bundle);
      } catch {
        setTenantError(
          "Organization not found. Verify the organization code or domain and try again."
        );
      }
    },
    [
      callbackUrl,
      isGenericEntry,
      setAuthError,
      setTenantError,
      setTenantResolved,
      startTenantLoading,
    ]
  );

  const handleEmailPasswordLogin = React.useCallback(
    async (values: { email: string; password: string }) => {
      if (!tenant) return;
      setAuthSubmitting(true);
      setAuthError(null);

      try {
        const response = await login({
          email: values.email.trim().toLowerCase(),
          password: values.password,
          orgSlug: tenant.slug,
        });
        const token = getTokenFromLoginResponse(response);
        if (!token) {
          throw new Error("No token returned from login endpoint");
        }

        setAuthToken(token);
        toast.success("Login successful.");
        router.push(callbackUrl || "/dashboard");
      } catch (error) {
        const parsedError = parseAuthError(error);
        setAuthError(parsedError);
        toast.error(parsedError.message);

        if (parsedError.code === "SSO_REQUIRED") {
          setSelectedAuthMethod("SSO");
        }

        if (parsedError.code === "PASSWORD_RESET_REQUIRED") {
          router.push(`/forgot-password?org=${encodeURIComponent(tenant.slug)}`);
        }
      } finally {
        setAuthSubmitting(false);
      }
    },
    [callbackUrl, router, setAuthError, setAuthSubmitting, setSelectedAuthMethod, tenant]
  );

  const handleSsoStart = React.useCallback(() => {
    if (!tenant) return;
    const ssoUrl = buildSsoStartUrl(tenant, callbackUrl);
    window.location.href = ssoUrl;
  }, [callbackUrl, tenant]);

  const renderTenantHeader = () => {
    if (tenantState === "loading" && !tenant) {
      return (
        <div className="space-y-3">
          <Skeleton className="h-10 w-10 rounded-md" />
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-64" />
        </div>
      );
    }

    if (!tenant) return null;

    return (
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          {tenant.logoUrl ? (
            <img
              src={tenant.logoUrl}
              alt={`${tenant.name} logo`}
              className="h-10 w-10 rounded-md border border-border object-cover"
            />
          ) : (
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border bg-muted">
              <Building2 className="size-5 text-muted-foreground" />
            </div>
          )}
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
              Organization
            </p>
            <h2 className="text-lg font-semibold text-foreground">{tenant.name}</h2>
          </div>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs text-muted-foreground">
          <CheckCircle2 className="size-3.5 text-[var(--tenant-primary)]" />
          {tenant.slug}.org.mycopilot.ca
        </div>
      </div>
    );
  };

  const renderAuthError = () => {
    if (!authError) return null;

    const isBlocking = [
      "ACCOUNT_DISABLED",
      "ACCOUNT_LOCKED",
      "ROLE_RESTRICTED",
      "USER_NOT_IN_ORG",
      "WRONG_ORG",
    ].includes(authError.code);

    return (
      <Alert variant={isBlocking ? "destructive" : "default"}>
        <LockKeyhole className="size-4" />
        <AlertTitle>Sign-in issue</AlertTitle>
        <AlertDescription>{authError.message}</AlertDescription>
      </Alert>
    );
  };

  return (
    <div
      style={themeStyle}
      className="relative min-h-svh overflow-hidden bg-[radial-gradient(circle_at_15%_20%,rgba(15,118,110,0.12),transparent_44%),radial-gradient(circle_at_85%_80%,rgba(14,116,144,0.12),transparent_42%),linear-gradient(180deg,#f8fafc,#eef2f7)]"
    >
      <div className="mx-auto grid min-h-svh max-w-6xl grid-cols-1 items-stretch px-4 py-8 md:px-8 lg:grid-cols-12 lg:py-12">
        <aside className="hidden rounded-l-2xl border border-r-0 border-slate-200/70 bg-slate-950 p-10 text-slate-100 lg:col-span-5 lg:flex lg:flex-col lg:justify-between">
          <div>
            <p className="mb-3 text-xs uppercase tracking-[0.14em] text-slate-400">
              MyCoPilot Org Dashboard
            </p>
            <h1 className="text-3xl font-semibold leading-tight">
              Trusted access for organization administrators and staff.
            </h1>
            <p className="mt-5 text-sm leading-relaxed text-slate-300">
              Tenant-scoped authentication with organization branding, access controls,
              and single sign-on support.
            </p>
          </div>
          <div className="space-y-3 text-sm text-slate-300">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-emerald-400" />
              End-to-end secure sign-in.
            </div>
            <div className="flex items-center gap-2">
              <KeyRound className="size-4 text-cyan-400" />
              Role-aware dashboard access.
            </div>
          </div>
        </aside>

        <main className="lg:col-span-7">
          <Card className="h-full rounded-2xl border-slate-200/70 shadow-[0_16px_52px_rgba(2,6,23,0.08)]">
            <CardContent className="flex h-full flex-col gap-7 p-6 md:p-10">
              {renderTenantHeader()}

              {tenantError ? (
                <Alert variant="destructive">
                  <Building2 className="size-4" />
                  <AlertTitle>Organization could not be resolved</AlertTitle>
                  <AlertDescription>{tenantError}</AlertDescription>
                </Alert>
              ) : null}

              {tenantState === "unresolved" || (tenantState === "error" && !tenant) ? (
                <TenantResolveForm
                  loading={isTenantLoading}
                  onResolve={handleTenantResolve}
                  restrictToCodeOrDomain
                  label="Organization code or domain"
                  placeholder="Enter organization code or domain"
                  hint="Examples: testorg, acme.com"
                />
              ) : null}

              {tenant && availability ? (
                <div className="space-y-6">
                  {availability.bothEnabled ? (
                    <div className="inline-flex rounded-lg border border-border bg-muted/30 p-1">
                      <button
                        type="button"
                        onClick={() => setSelectedAuthMethod("PASSWORD")}
                        className={cn(
                          "rounded-md px-3 py-1.5 text-sm transition",
                          selectedAuthMethod === "PASSWORD"
                            ? "bg-background text-foreground shadow-sm"
                            : "text-muted-foreground"
                        )}
                      >
                        Email & password
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedAuthMethod("SSO")}
                        className={cn(
                          "rounded-md px-3 py-1.5 text-sm transition",
                          selectedAuthMethod === "SSO"
                            ? "bg-background text-foreground shadow-sm"
                            : "text-muted-foreground"
                        )}
                      >
                        Single sign-on
                      </button>
                    </div>
                  ) : null}

                  {renderAuthError()}

                  {selectedAuthMethod === "PASSWORD" && availability.passwordEnabled ? (
                    <TenantEmailLoginForm
                      orgSlug={tenant.slug}
                      loading={authSubmitting}
                      onSubmit={handleEmailPasswordLogin}
                    />
                  ) : null}

                  {selectedAuthMethod === "SSO" && availability.ssoEnabled ? (
                    <div className="space-y-4">
                      <p className="text-sm text-muted-foreground">
                        Continue with your organization identity provider.
                      </p>
                      <AppButton type="button" className="w-full" onClick={handleSsoStart}>
                        Continue with SSO
                      </AppButton>
                    </div>
                  ) : null}

                  {!availability.passwordEnabled && !availability.ssoEnabled ? (
                    <Alert variant="destructive">
                      <LockKeyhole className="size-4" />
                      <AlertTitle>No authentication method is configured</AlertTitle>
                      <AlertDescription>
                        Contact your organization administrator to enable sign-in.
                      </AlertDescription>
                    </Alert>
                  ) : null}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  );
}
