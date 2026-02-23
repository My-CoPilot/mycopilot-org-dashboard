import apiClient from "./client";

export interface LoginPayload {
  email: string;
  password: string;
  orgSlug?: string;
}

export interface LoginResponse {
  status: boolean;
  message: string;
  code?: string;
  token?: string;
  data?: {
    token?: string;
    orgs?: { id: string; name: string; slug: string; role: string }[];
  };
}

export interface SwitchContextPayload {
  type: "ORG" | "PUBLIC";
  orgId?: string;
  orgSlug?: string;
}

export interface AuthResponse {
  status: boolean;
  message: string;
  token: string;
}

export interface RequestPasswordResetResponse {
  status: boolean;
  message: string;
  code?: string;
  retryAfterSeconds?: number;
  expiresInMinutes?: number;
  resendCooldownSeconds?: number;
  data?: {
    retryAfterSeconds?: number;
    expiresInMinutes?: number;
    resendCooldownSeconds?: number;
  };
}

export interface VerifyResetTokenResponse {
  status: boolean;
  message: string;
  code?: string;
  retryAfterSeconds?: number;
  data?: {
    expiresInSeconds?: number;
    org?: {
      id: string;
      slug: string;
      name: string;
      theme?: Record<string, unknown> | null;
    } | null;
    passwordPolicy?: {
      minLength?: number;
      categoriesRequired?: number;
    };
    personalTerms?: string[];
  };
}

/**
 * Login with email + password, optionally scoped to an org slug.
 */
export async function login(payload: LoginPayload) {
  const { data } = await apiClient.post<LoginResponse>(
    "/api/v1/auth/org-login",
    payload
  );
  return data;
}

/**
 * Request a password reset email.
 */
export async function requestPasswordReset(email: string) {
  const { data } = await apiClient.post<RequestPasswordResetResponse>(
    "/api/v1/auth/request-password-reset",
    { email }
  );
  return data;
}

/**
 * Verify reset-password token before showing reset form.
 */
export async function verifyResetToken(token: string, orgSlug?: string) {
  const { data } = await apiClient.post<VerifyResetTokenResponse>(
    "/api/v1/auth/reset-password/verify",
    {
      token,
      ...(orgSlug ? { orgSlug } : {}),
    }
  );
  return data;
}

/**
 * Reset password using a token from the reset email.
 */
export async function resetPassword(token: string, newPassword: string) {
  const { data } = await apiClient.post<{ status: boolean; message: string }>(
    "/api/v1/auth/reset-password",
    { token, newPassword }
  );
  return data;
}

/**
 * Switch auth context (e.g. to a specific org).
 * Returns a new JWT scoped to that context.
 */
export async function switchContext(payload: SwitchContextPayload) {
  const { data } = await apiClient.post<AuthResponse>(
    "/api/v1/auth/switch-context",
    payload
  );
  return data;
}
