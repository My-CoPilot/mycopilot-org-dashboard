"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock3,
  KeyRound,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";

import { useOrgSlug } from "@/hooks/use-org-slug";
import { resetPassword, verifyResetToken } from "@/lib/api/auth";
import { getTenantBySlug } from "@/lib/api/tenant";
import { getCachedTenantBundle, setCachedTenantBundle } from "@/lib/tenant-cache";
import {
  useResetPasswordStore,
  type ResetPasswordStoreState,
} from "@/stores/reset-password-store";
import { ResetPasswordPolicyForm } from "@/components/forms/reset-password-policy-form";
import { AppButton } from "@/components/shared/app-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { type PasswordPolicyContext } from "@/lib/password-policy";

interface ParsedResetError {
  type: "RATE_LIMITED" | "INVALID_TOKEN" | "OFFLINE" | "WEAK_PASSWORD" | "UNKNOWN";
  message: string;
  retryAfterSeconds: number | null;
}

const INVALID_TOKEN_MESSAGE =
  "This reset link is invalid or has expired. Request a new reset link to continue.";
const GENERIC_SERVER_ERROR =
  "We could not update your password right now. Please try again.";

function parsePositiveInteger(value: unknown): number | null {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return Math.floor(parsed);
}

function normalizeSlug(value: string): string | null {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return null;
  return /^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(normalized) ? normalized : null;
}

function formatTimer(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function parseApiError(error: unknown): ParsedResetError {
  const axiosError = error as {
    code?: string;
    response?: {
      status?: number;
      headers?: Record<string, string | undefined>;
      data?: {
        code?: string;
        message?: string;
        retryAfterSeconds?: number;
        data?: { retryAfterSeconds?: number };
      };
    };
  };

  if (
    axiosError.code === "ERR_NETWORK" ||
    (typeof navigator !== "undefined" && !navigator.onLine)
  ) {
    return {
      type: "OFFLINE",
      message: "You are offline. Reconnect to continue.",
      retryAfterSeconds: null,
    };
  }

  const status = axiosError.response?.status;
  const responseData = axiosError.response?.data;
  const message = responseData?.message || GENERIC_SERVER_ERROR;
  const code = responseData?.code;

  const retryAfterHeader = parsePositiveInteger(
    axiosError.response?.headers?.["retry-after"]
  );
  const retryAfterBody =
    parsePositiveInteger(responseData?.retryAfterSeconds) ??
    parsePositiveInteger(responseData?.data?.retryAfterSeconds);
  const retryAfterSeconds = retryAfterBody ?? retryAfterHeader ?? 60;

  if (status === 429 || code === "RATE_LIMITED") {
    return {
      type: "RATE_LIMITED",
      message: "Too many attempts. Please wait before trying again.",
      retryAfterSeconds,
    };
  }

  if (code === "INVALID_OR_EXPIRED_TOKEN" || message.toLowerCase().includes("expired")) {
    return {
      type: "INVALID_TOKEN",
      message: INVALID_TOKEN_MESSAGE,
      retryAfterSeconds: null,
    };
  }

  if (code === "WEAK_PASSWORD") {
    return {
      type: "WEAK_PASSWORD",
      message,
      retryAfterSeconds: null,
    };
  }

  return {
    type: "UNKNOWN",
    message,
    retryAfterSeconds: null,
  };
}

export function TenantResetPasswordShell() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orgSlugFromHost = useOrgSlug();

  const tenantState = useResetPasswordStore(
    (state: ResetPasswordStoreState) => state.tenantState
  );
  const tenant = useResetPasswordStore((state: ResetPasswordStoreState) => state.tenant);
  const tenantError = useResetPasswordStore(
    (state: ResetPasswordStoreState) => state.tenantError
  );
  const tokenState = useResetPasswordStore((state: ResetPasswordStoreState) => state.tokenState);
  const tokenMessage = useResetPasswordStore(
    (state: ResetPasswordStoreState) => state.tokenMessage
  );
  const tokenExpiresInSeconds = useResetPasswordStore(
    (state: ResetPasswordStoreState) => state.tokenExpiresInSeconds
  );
  const personalTerms = useResetPasswordStore(
    (state: ResetPasswordStoreState) => state.personalTerms
  );
  const rateLimitUntil = useResetPasswordStore(
    (state: ResetPasswordStoreState) => state.rateLimitUntil
  );
  const resetState = useResetPasswordStore((state: ResetPasswordStoreState) => state.resetState);
  const resetError = useResetPasswordStore((state: ResetPasswordStoreState) => state.resetError);

  const startTenantLoading = useResetPasswordStore(
    (state: ResetPasswordStoreState) => state.startTenantLoading
  );
  const setTenantResolved = useResetPasswordStore(
    (state: ResetPasswordStoreState) => state.setTenantResolved
  );
  const setTenantError = useResetPasswordStore(
    (state: ResetPasswordStoreState) => state.setTenantError
  );
  const resetTenantLookup = useResetPasswordStore(
    (state: ResetPasswordStoreState) => state.resetTenantLookup
  );
  const startTokenVerification = useResetPasswordStore(
    (state: ResetPasswordStoreState) => state.startTokenVerification
  );
  const setTokenValid = useResetPasswordStore(
    (state: ResetPasswordStoreState) => state.setTokenValid
  );
  const setTokenInvalid = useResetPasswordStore(
    (state: ResetPasswordStoreState) => state.setTokenInvalid
  );
  const setTokenError = useResetPasswordStore(
    (state: ResetPasswordStoreState) => state.setTokenError
  );
  const setRateLimited = useResetPasswordStore(
    (state: ResetPasswordStoreState) => state.setRateLimited
  );
  const clearRateLimit = useResetPasswordStore(
    (state: ResetPasswordStoreState) => state.clearRateLimit
  );
  const startResetSubmit = useResetPasswordStore(
    (state: ResetPasswordStoreState) => state.startResetSubmit
  );
  const setResetSuccess = useResetPasswordStore(
    (state: ResetPasswordStoreState) => state.setResetSuccess
  );
  const setResetError = useResetPasswordStore(
    (state: ResetPasswordStoreState) => state.setResetError
  );
  const resetFlow = useResetPasswordStore((state: ResetPasswordStoreState) => state.resetFlow);

  const [isOffline, setIsOffline] = React.useState(false);
  const [now, setNow] = React.useState<number>(() => Date.now());

  const token = searchParams.get("token");
  const orgSlugFromQuery = searchParams.get("org");
  const seedSlug = React.useMemo(() => {
    if (orgSlugFromHost) return orgSlugFromHost;
    if (!orgSlugFromQuery) return null;
    return normalizeSlug(orgSlugFromQuery);
  }, [orgSlugFromHost, orgSlugFromQuery]);

  const cooldownRemainingSeconds = React.useMemo(() => {
    if (!rateLimitUntil) return 0;
    return Math.max(0, Math.ceil((rateLimitUntil - now) / 1000));
  }, [now, rateLimitUntil]);

  const isTenantLoading = tenantState === "loading";
  const forgotHref = tenant ? `/forgot-password?org=${encodeURIComponent(tenant.slug)}` : "/forgot-password";
  const loginHref = tenant ? `/login?org=${encodeURIComponent(tenant.slug)}` : "/login";

  const policyContext = React.useMemo<PasswordPolicyContext>(
    () => ({
      orgName: tenant?.name,
      orgSlug: tenant?.slug,
      personalTerms,
    }),
    [personalTerms, tenant?.name, tenant?.slug]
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

  const runTokenVerification = React.useCallback(
    async (rawToken: string) => {
      startTokenVerification();
      try {
        const response = await verifyResetToken(rawToken, seedSlug || undefined);
        const expiresInSeconds = parsePositiveInteger(response.data?.expiresInSeconds);
        const resolvedSlug = response.data?.org?.slug
          ? normalizeSlug(response.data.org.slug)
          : null;

        if (!seedSlug && resolvedSlug) {
          const cached = getCachedTenantBundle(resolvedSlug);
          if (cached) {
            setTenantResolved(cached);
          }
          try {
            const bundle = await getTenantBySlug(resolvedSlug);
            setCachedTenantBundle(bundle);
            setTenantResolved(bundle);
          } catch {
            // keep reset flow functional even if tenant branding fetch fails
          }
        }

        setTokenValid({
          expiresInSeconds,
          personalTerms: response.data?.personalTerms ?? [],
        });
      } catch (error) {
        const parsed = parseApiError(error);
        if (parsed.type === "RATE_LIMITED") {
          setRateLimited(parsed.message, parsed.retryAfterSeconds ?? 60);
          return;
        }
        if (parsed.type === "INVALID_TOKEN") {
          setTokenInvalid(parsed.message);
          return;
        }
        setTokenError(parsed.message);
      }
    },
    [
      seedSlug,
      setRateLimited,
      setTenantResolved,
      setTokenError,
      setTokenInvalid,
      setTokenValid,
      startTokenVerification,
    ]
  );

  React.useEffect(() => {
    if (typeof navigator === "undefined") return;
    const updateOnlineStatus = () => setIsOffline(!navigator.onLine);
    updateOnlineStatus();
    window.addEventListener("online", updateOnlineStatus);
    window.addEventListener("offline", updateOnlineStatus);
    return () => {
      window.removeEventListener("online", updateOnlineStatus);
      window.removeEventListener("offline", updateOnlineStatus);
    };
  }, []);

  React.useEffect(() => {
    if (!rateLimitUntil) return;
    const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, [rateLimitUntil]);

  React.useEffect(() => {
    if (rateLimitUntil && cooldownRemainingSeconds <= 0) {
      clearRateLimit();
    }
  }, [clearRateLimit, cooldownRemainingSeconds, rateLimitUntil]);

  React.useEffect(() => {
    if (!seedSlug) {
      resetTenantLookup();
      return;
    }
    void loadTenantBySlug(seedSlug, true);
  }, [loadTenantBySlug, resetTenantLookup, seedSlug]);

  React.useEffect(() => {
    resetFlow();
    if (!token) {
      setTokenInvalid(INVALID_TOKEN_MESSAGE);
      return;
    }
    void runTokenVerification(token);
  }, [resetFlow, runTokenVerification, setTokenInvalid, token]);

  const themeStyle = React.useMemo(() => {
    const primary = tenant?.theme?.primaryColor || "#0f766e";
    const accent = tenant?.theme?.accentColor || "#0f172a";
    return {
      "--tenant-primary": primary,
      "--tenant-accent": accent,
    } as React.CSSProperties;
  }, [tenant?.theme?.accentColor, tenant?.theme?.primaryColor]);

  const handleResetSubmit = React.useCallback(
    async (values: { password: string; confirmPassword: string }) => {
      if (!token) {
        setTokenInvalid(INVALID_TOKEN_MESSAGE);
        return;
      }
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const offlineMessage = "You are offline. Reconnect to continue.";
        setResetError(offlineMessage);
        toast.error(offlineMessage);
        return;
      }

      startResetSubmit();
      try {
        await resetPassword(token, values.password);
        setResetSuccess();
        toast.success("Password updated successfully.");
      } catch (error) {
        const parsed = parseApiError(error);
        if (parsed.type === "RATE_LIMITED") {
          setRateLimited(parsed.message, parsed.retryAfterSeconds ?? 60);
          toast.error(parsed.message);
          return;
        }
        if (parsed.type === "INVALID_TOKEN") {
          setTokenInvalid(parsed.message);
          toast.error(parsed.message);
          return;
        }
        setResetError(parsed.message);
        toast.error(parsed.message);
      }
    },
    [
      setRateLimited,
      setResetError,
      setResetSuccess,
      setTokenInvalid,
      startResetSubmit,
      token,
    ]
  );

  const handleRetryVerification = React.useCallback(() => {
    if (!token || cooldownRemainingSeconds > 0 || isOffline) return;
    void runTokenVerification(token);
  }, [cooldownRemainingSeconds, isOffline, runTokenVerification, token]);

  const renderTenantHeader = () => {
    if (isTenantLoading && !tenant) {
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

  return (
    <div
      style={themeStyle}
      className="relative min-h-svh overflow-hidden bg-[radial-gradient(circle_at_12%_12%,rgba(15,118,110,0.11),transparent_42%),radial-gradient(circle_at_90%_82%,rgba(15,23,42,0.11),transparent_44%),linear-gradient(180deg,#f8fafc,#eef3f8)]"
    >
      <div className="mx-auto grid min-h-svh max-w-6xl grid-cols-1 items-stretch px-4 py-8 md:px-8 lg:grid-cols-12 lg:py-12">
        <aside className="hidden rounded-l-2xl border border-r-0 border-slate-200/70 bg-slate-950 p-10 text-slate-100 lg:col-span-5 lg:flex lg:flex-col lg:justify-between">
          <div>
            <p className="mb-3 text-xs uppercase tracking-[0.14em] text-slate-400">
              MyCoPilot Org Dashboard
            </p>
            <h1 className="text-3xl font-semibold leading-tight">
              Reset your password with enterprise-grade account protection.
            </h1>
            <p className="mt-5 text-sm leading-relaxed text-slate-300">
              This secure flow verifies your reset link before allowing password updates.
            </p>
          </div>
          <div className="space-y-3 text-sm text-slate-300">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-emerald-400" />
              Strong password policy enforced.
            </div>
            <div className="flex items-center gap-2">
              <KeyRound className="size-4 text-cyan-400" />
              One-time reset link verification.
            </div>
          </div>
        </aside>

        <main className="lg:col-span-7">
          <Card className="h-full rounded-2xl border-slate-200/70 shadow-[0_16px_52px_rgba(2,6,23,0.08)]">
            <CardContent className="flex h-full flex-col gap-6 p-6 md:p-10">
              {renderTenantHeader()}

              {tenantError ? (
                <Alert variant="destructive">
                  <Building2 className="size-4" />
                  <AlertTitle>Organization could not be resolved</AlertTitle>
                  <AlertDescription>{tenantError}</AlertDescription>
                </Alert>
              ) : null}

              {isOffline ? (
                <Alert variant="destructive">
                  <WifiOff className="size-4" />
                  <AlertTitle>Network unavailable</AlertTitle>
                  <AlertDescription>You are offline. Reconnect to continue.</AlertDescription>
                </Alert>
              ) : null}

              {cooldownRemainingSeconds > 0 ? (
                <Alert>
                  <Clock3 className="size-4" />
                  <AlertTitle>Request limit reached</AlertTitle>
                  <AlertDescription>
                    Please wait {formatTimer(cooldownRemainingSeconds)} before trying again.
                  </AlertDescription>
                </Alert>
              ) : null}

              {tokenState === "verifying" ? (
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">Verifying reset link...</p>
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : null}

              {tokenState === "invalid" ? (
                <div className="space-y-4">
                  <Alert variant="destructive">
                    <AlertTriangle className="size-4" />
                    <AlertTitle>Reset link unavailable</AlertTitle>
                    <AlertDescription>{tokenMessage || INVALID_TOKEN_MESSAGE}</AlertDescription>
                  </Alert>
                  <AppButton asChild className="w-full">
                    <Link href={forgotHref}>Request a new reset link</Link>
                  </AppButton>
                  <AppButton asChild variant="outline" className="w-full">
                    <Link href={loginHref}>Back to sign in</Link>
                  </AppButton>
                </div>
              ) : null}

              {tokenState === "error" ? (
                <div className="space-y-4">
                  <Alert variant="destructive">
                    <AlertTriangle className="size-4" />
                    <AlertTitle>Verification failed</AlertTitle>
                    <AlertDescription>
                      {tokenMessage || "We could not verify this reset link right now."}
                    </AlertDescription>
                  </Alert>
                  <AppButton
                    type="button"
                    className="w-full"
                    onClick={handleRetryVerification}
                    disabled={isOffline || cooldownRemainingSeconds > 0}
                  >
                    Retry verification
                  </AppButton>
                </div>
              ) : null}

              {tokenState === "rate_limited" ? (
                <div className="space-y-4">
                  <Alert>
                    <Clock3 className="size-4" />
                    <AlertTitle>Verification temporarily limited</AlertTitle>
                    <AlertDescription>
                      {tokenMessage || "Please wait before retrying verification."}
                    </AlertDescription>
                  </Alert>
                  <AppButton
                    type="button"
                    className="w-full"
                    onClick={handleRetryVerification}
                    disabled={isOffline || cooldownRemainingSeconds > 0}
                  >
                    {cooldownRemainingSeconds > 0
                      ? `Retry in ${formatTimer(cooldownRemainingSeconds)}`
                      : "Retry verification"}
                  </AppButton>
                </div>
              ) : null}

              {tokenState === "valid" && resetState !== "success" ? (
                <div className="space-y-5">
                  <div className="space-y-1">
                    <h2 className="text-xl font-semibold text-foreground">Set a new password</h2>
                    <p className="text-sm text-muted-foreground">
                      Create a secure password for your organization dashboard account.
                    </p>
                    {tokenExpiresInSeconds ? (
                      <p className="text-xs text-muted-foreground">
                        This reset link is valid for approximately{" "}
                        {Math.max(1, Math.ceil(tokenExpiresInSeconds / 60))} more minute
                        {Math.ceil(tokenExpiresInSeconds / 60) === 1 ? "" : "s"}.
                      </p>
                    ) : null}
                  </div>

                  {resetError ? (
                    <Alert variant="destructive">
                      <AlertTriangle className="size-4" />
                      <AlertTitle>Password could not be updated</AlertTitle>
                      <AlertDescription>{resetError}</AlertDescription>
                    </Alert>
                  ) : null}

                  <ResetPasswordPolicyForm
                    loading={resetState === "submitting"}
                    disabled={isOffline || cooldownRemainingSeconds > 0}
                    policyContext={policyContext}
                    onSubmit={handleResetSubmit}
                  />

                  <AppButton asChild variant="ghost" className="w-full">
                    <Link href={loginHref}>Back to sign in</Link>
                  </AppButton>
                </div>
              ) : null}

              {tokenState === "valid" && resetState === "success" ? (
                <div className="space-y-5">
                  <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-4">
                    <div className="mb-2 flex items-center gap-2 text-emerald-800">
                      <CheckCircle2 className="size-4" />
                      <p className="text-sm font-semibold">Password updated</p>
                    </div>
                    <p className="text-sm text-emerald-900">
                      Your password was updated successfully. You can now sign in.
                    </p>
                  </div>
                  <AppButton
                    type="button"
                    className="w-full"
                    onClick={() => router.push(loginHref)}
                  >
                    Go to sign in
                  </AppButton>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  );
}
