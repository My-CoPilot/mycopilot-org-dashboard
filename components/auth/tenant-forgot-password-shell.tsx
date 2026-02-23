"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  Clock3,
  KeyRound,
  MailCheck,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";

import { useOrgSlug } from "@/hooks/use-org-slug";
import {
  requestPasswordReset,
  type RequestPasswordResetResponse,
} from "@/lib/api/auth";
import { getTenantBySlug, resolveTenant } from "@/lib/api/tenant";
import { getCachedTenantBundle, setCachedTenantBundle } from "@/lib/tenant-cache";
import {
  useForgotPasswordStore,
  type ForgotPasswordStoreState,
} from "@/stores/forgot-password-store";
import { TenantResolveForm } from "@/components/forms/tenant-resolve-form";
import { TenantForgotPasswordForm } from "@/components/forms/tenant-forgot-password-form";
import { AppButton } from "@/components/shared/app-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface ParsedRequestError {
  type: "RATE_LIMITED" | "OFFLINE" | "EMAIL_SERVICE_FAILURE" | "UNKNOWN";
  message: string;
  retryAfterSeconds: number | null;
}

const GENERIC_SUCCESS_MESSAGE =
  "If an account exists for this email and organization, we've sent a password reset link.";
const DEFAULT_RESEND_COOLDOWN_SECONDS = 45;
const DEFAULT_EXPIRY_MINUTES = 60;
const MIN_EXPIRY_MINUTES = 15;
const MAX_EXPIRY_MINUTES = 60;

function parsePositiveInteger(value: unknown): number | null {
  const candidate = Number(value);
  if (!Number.isFinite(candidate) || candidate <= 0) return null;
  return Math.floor(candidate);
}

function resolveConfiguredExpiryMinutes(): number {
  const configured = parsePositiveInteger(
    process.env.NEXT_PUBLIC_PASSWORD_RESET_EXPIRY_MINUTES
  );
  const minutes = configured ?? DEFAULT_EXPIRY_MINUTES;
  return Math.min(MAX_EXPIRY_MINUTES, Math.max(MIN_EXPIRY_MINUTES, minutes));
}

function resolveExpiryMinutes(payload: RequestPasswordResetResponse): number {
  const fromResponse = parsePositiveInteger(
    payload.expiresInMinutes ?? payload.data?.expiresInMinutes
  );
  const minutes = fromResponse ?? resolveConfiguredExpiryMinutes();
  return Math.min(MAX_EXPIRY_MINUTES, Math.max(MIN_EXPIRY_MINUTES, minutes));
}

function resolveCooldownSeconds(payload: RequestPasswordResetResponse): number {
  const fromResponse = parsePositiveInteger(
    payload.resendCooldownSeconds ?? payload.data?.resendCooldownSeconds
  );
  const configured = parsePositiveInteger(
    process.env.NEXT_PUBLIC_FORGOT_PASSWORD_RESEND_COOLDOWN_SECONDS
  );
  return fromResponse ?? configured ?? DEFAULT_RESEND_COOLDOWN_SECONDS;
}

function formatTimer(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function normalizeSlug(value: string): string | null {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return null;
  return /^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(normalized) ? normalized : null;
}

function parseForgotPasswordError(error: unknown): ParsedRequestError {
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
      message: "You appear to be offline. Reconnect and try again.",
      retryAfterSeconds: null,
    };
  }

  const status = axiosError.response?.status;
  const responseData = axiosError.response?.data;
  const message =
    responseData?.message || "We could not process this request right now. Please try again.";
  const normalizedMessage = message.toLowerCase();

  const retryAfterHeader = parsePositiveInteger(
    axiosError.response?.headers?.["retry-after"]
  );
  const retryAfterData =
    parsePositiveInteger(responseData?.retryAfterSeconds) ??
    parsePositiveInteger(responseData?.data?.retryAfterSeconds);
  const retryAfterSeconds = retryAfterData ?? retryAfterHeader ?? 60;

  if (status === 429 || responseData?.code === "RATE_LIMITED") {
    return {
      type: "RATE_LIMITED",
      message: "Too many attempts. Please wait before trying again.",
      retryAfterSeconds,
    };
  }

  if (
    status === 503 ||
    normalizedMessage.includes("email service") ||
    normalizedMessage.includes("temporarily unavailable")
  ) {
    return {
      type: "EMAIL_SERVICE_FAILURE",
      message: "Email delivery is temporarily unavailable. Please try again shortly.",
      retryAfterSeconds: null,
    };
  }

  return {
    type: "UNKNOWN",
    message,
    retryAfterSeconds: null,
  };
}

export function TenantForgotPasswordShell() {
  const searchParams = useSearchParams();
  const orgSlugFromHost = useOrgSlug();

  const tenantState = useForgotPasswordStore(
    (state: ForgotPasswordStoreState) => state.tenantState
  );
  const tenant = useForgotPasswordStore((state: ForgotPasswordStoreState) => state.tenant);
  const tenantError = useForgotPasswordStore(
    (state: ForgotPasswordStoreState) => state.tenantError
  );
  const requestState = useForgotPasswordStore(
    (state: ForgotPasswordStoreState) => state.requestState
  );
  const requestError = useForgotPasswordStore(
    (state: ForgotPasswordStoreState) => state.requestError
  );
  const rateLimitUntil = useForgotPasswordStore(
    (state: ForgotPasswordStoreState) => state.rateLimitUntil
  );
  const rateLimitMessage = useForgotPasswordStore(
    (state: ForgotPasswordStoreState) => state.rateLimitMessage
  );
  const lastSubmittedEmail = useForgotPasswordStore(
    (state: ForgotPasswordStoreState) => state.lastSubmittedEmail
  );
  const linkExpiryMinutes = useForgotPasswordStore(
    (state: ForgotPasswordStoreState) => state.linkExpiryMinutes
  );
  const startTenantLoading = useForgotPasswordStore(
    (state: ForgotPasswordStoreState) => state.startTenantLoading
  );
  const setTenantResolved = useForgotPasswordStore(
    (state: ForgotPasswordStoreState) => state.setTenantResolved
  );
  const setTenantError = useForgotPasswordStore(
    (state: ForgotPasswordStoreState) => state.setTenantError
  );
  const resetTenantLookup = useForgotPasswordStore(
    (state: ForgotPasswordStoreState) => state.resetTenantLookup
  );
  const startRequest = useForgotPasswordStore(
    (state: ForgotPasswordStoreState) => state.startRequest
  );
  const setRequestSuccess = useForgotPasswordStore(
    (state: ForgotPasswordStoreState) => state.setRequestSuccess
  );
  const setRequestError = useForgotPasswordStore(
    (state: ForgotPasswordStoreState) => state.setRequestError
  );
  const setRateLimited = useForgotPasswordStore(
    (state: ForgotPasswordStoreState) => state.setRateLimited
  );
  const clearRateLimit = useForgotPasswordStore(
    (state: ForgotPasswordStoreState) => state.clearRateLimit
  );

  const [now, setNow] = React.useState<number>(() => Date.now());
  const [resendSubmitting, setResendSubmitting] = React.useState(false);
  const [isOffline, setIsOffline] = React.useState(false);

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

  const canResend = Boolean(
    lastSubmittedEmail &&
      cooldownRemainingSeconds === 0 &&
      !resendSubmitting &&
      requestState !== "submitting" &&
      !isOffline
  );

  const loginHref = tenant ? `/login?org=${encodeURIComponent(tenant.slug)}` : "/login";
  const allowOrgSwitch = !orgSlugFromHost;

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
    if (typeof navigator === "undefined") return;
    const updateStatus = () => setIsOffline(!navigator.onLine);
    updateStatus();
    window.addEventListener("online", updateStatus);
    window.addEventListener("offline", updateStatus);
    return () => {
      window.removeEventListener("online", updateStatus);
      window.removeEventListener("offline", updateStatus);
    };
  }, []);

  React.useEffect(() => {
    if (!rateLimitUntil) return;
    const timerId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timerId);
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

  const themeStyle = React.useMemo(() => {
    const primary = tenant?.theme?.primaryColor || "#0f766e";
    const accent = tenant?.theme?.accentColor || "#0f172a";
    return {
      "--tenant-primary": primary,
      "--tenant-accent": accent,
    } as React.CSSProperties;
  }, [tenant?.theme?.accentColor, tenant?.theme?.primaryColor]);

  const submitForgotPasswordRequest = React.useCallback(
    async (email: string, source: "initial" | "resend") => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const offlineMessage = "You appear to be offline. Reconnect and try again.";
        setRequestError(offlineMessage);
        toast.error(offlineMessage);
        return;
      }

      if (source === "initial") {
        startRequest();
      } else {
        setResendSubmitting(true);
      }

      try {
        const payload = await requestPasswordReset(email);
        const normalized = (payload ?? {}) as RequestPasswordResetResponse;

        setRequestSuccess({
          email,
          expiryMinutes: resolveExpiryMinutes(normalized),
          cooldownSeconds: resolveCooldownSeconds(normalized),
        });
        toast.success(GENERIC_SUCCESS_MESSAGE);
      } catch (error) {
        const parsedError = parseForgotPasswordError(error);
        if (parsedError.type === "RATE_LIMITED") {
          setRateLimited(parsedError.message, parsedError.retryAfterSeconds ?? 60);
        } else {
          setRequestError(parsedError.message);
        }
        toast.error(parsedError.message);
      } finally {
        if (source === "resend") {
          setResendSubmitting(false);
        }
      }
    },
    [setRateLimited, setRequestError, setRequestSuccess, startRequest]
  );

  const handleTenantResolve = React.useCallback(
    async (identifier: string) => {
      startTenantLoading();
      try {
        const bundle = await resolveTenant(identifier);
        setCachedTenantBundle(bundle);
        setTenantResolved(bundle);
      } catch {
        setTenantError(
          "Organization not found. Verify the organization code, domain, or work email and try again."
        );
      }
    },
    [setTenantError, setTenantResolved, startTenantLoading]
  );

  const handleForgotPasswordSubmit = React.useCallback(
    async (values: { email: string }) => {
      const email = values.email.trim().toLowerCase();
      await submitForgotPasswordRequest(email, "initial");
    },
    [submitForgotPasswordRequest]
  );

  const handleResend = React.useCallback(async () => {
    if (!lastSubmittedEmail || !canResend) return;
    await submitForgotPasswordRequest(lastSubmittedEmail, "resend");
  }, [canResend, lastSubmittedEmail, submitForgotPasswordRequest]);

  const renderTenantHeader = () => {
    if (tenantState === "loading" && !tenant) {
      return (
        <div className="space-y-3">
          <Skeleton className="h-10 w-10 rounded-md" />
          <Skeleton className="h-5 w-52" />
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
      className="relative min-h-svh overflow-hidden bg-[radial-gradient(circle_at_10%_10%,rgba(15,118,110,0.11),transparent_40%),radial-gradient(circle_at_92%_88%,rgba(15,23,42,0.11),transparent_44%),linear-gradient(180deg,#f8fafc,#eff3f8)]"
    >
      <div className="mx-auto grid min-h-svh max-w-6xl grid-cols-1 items-stretch px-4 py-8 md:px-8 lg:grid-cols-12 lg:py-12">
        <aside className="hidden rounded-l-2xl border border-r-0 border-slate-200/70 bg-slate-950 p-10 text-slate-100 lg:col-span-5 lg:flex lg:flex-col lg:justify-between">
          <div>
            <p className="mb-3 text-xs uppercase tracking-[0.14em] text-slate-400">
              MyCoPilot Org Dashboard
            </p>
            <h1 className="text-3xl font-semibold leading-tight">
              Secure password recovery for organization accounts.
            </h1>
            <p className="mt-5 text-sm leading-relaxed text-slate-300">
              Verify your tenant, request a reset link, and regain access with enterprise-grade
              account protection.
            </p>
          </div>
          <div className="space-y-3 text-sm text-slate-300">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-emerald-400" />
              Enumeration-safe reset requests.
            </div>
            <div className="flex items-center gap-2">
              <KeyRound className="size-4 text-cyan-400" />
              Time-bound links with controlled resend.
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
                  <AlertDescription>
                    You appear to be offline. Reconnect to continue.
                  </AlertDescription>
                </Alert>
              ) : null}

              {rateLimitMessage && cooldownRemainingSeconds > 0 ? (
                <Alert>
                  <Clock3 className="size-4" />
                  <AlertTitle>Request limit reached</AlertTitle>
                  <AlertDescription>
                    {rateLimitMessage} Try again in {formatTimer(cooldownRemainingSeconds)}.
                  </AlertDescription>
                </Alert>
              ) : null}

              {requestError ? (
                <Alert variant="destructive">
                  <MailCheck className="size-4" />
                  <AlertTitle>Request could not be completed</AlertTitle>
                  <AlertDescription>{requestError}</AlertDescription>
                </Alert>
              ) : null}

              {tenantState === "unresolved" || (tenantState === "error" && !tenant) ? (
                <div className="space-y-4">
                  <div className="space-y-1">
                    <h2 className="text-xl font-semibold text-foreground">Find your organization</h2>
                    <p className="text-sm text-muted-foreground">
                      Enter your organization code, domain, or work email to continue.
                    </p>
                  </div>
                  <TenantResolveForm
                    loading={isTenantLoading}
                    onResolve={handleTenantResolve}
                  />
                  <AppButton asChild variant="ghost" className="w-full">
                    <Link href="/login">Back to sign in</Link>
                  </AppButton>
                </div>
              ) : null}

              {tenant && requestState !== "submitted" ? (
                <div className="space-y-5">
                  <div className="space-y-1">
                    <h2 className="text-xl font-semibold text-foreground">
                      Reset your organization dashboard password
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      We will send a one-time reset link if this account exists.
                    </p>
                  </div>
                  <TenantForgotPasswordForm
                    loading={requestState === "submitting"}
                    disabled={cooldownRemainingSeconds > 0 || isOffline}
                    onSubmit={handleForgotPasswordSubmit}
                  />

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <Link
                      href={loginHref}
                      className="text-sm font-medium text-[var(--tenant-primary)] hover:underline"
                    >
                      Back to sign in
                    </Link>
                    {allowOrgSwitch ? (
                      <button
                        type="button"
                        onClick={resetTenantLookup}
                        className="text-left text-sm text-muted-foreground hover:text-foreground"
                      >
                        Not your organization?
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {tenant && requestState === "submitted" ? (
                <div className="space-y-5">
                  <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-4">
                    <div className="mb-2 flex items-center gap-2 text-emerald-800">
                      <CheckCircle2 className="size-4" />
                      <p className="text-sm font-semibold">Check your email</p>
                    </div>
                    <p className="text-sm text-emerald-900">{GENERIC_SUCCESS_MESSAGE}</p>
                    <p className="mt-3 text-xs text-emerald-900/90">
                      Reset links expire in {linkExpiryMinutes} minutes.
                    </p>
                  </div>

                  <div className="space-y-3">
                    <AppButton
                      type="button"
                      variant="outline"
                      className="w-full"
                      disabled={!canResend}
                      loading={resendSubmitting}
                      onClick={handleResend}
                    >
                      {cooldownRemainingSeconds > 0
                        ? `Resend available in ${formatTimer(cooldownRemainingSeconds)}`
                        : "Resend email"}
                    </AppButton>

                    <AppButton asChild className="w-full">
                      <Link href={loginHref}>Back to sign in</Link>
                    </AppButton>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  );
}
