"use client";

import { create, type StateCreator } from "zustand";
import type { TenantBundle } from "@/lib/api/tenant";

type TenantState = "unresolved" | "loading" | "resolved" | "error";
type TokenState = "idle" | "verifying" | "valid" | "invalid" | "rate_limited" | "error";
type ResetState = "idle" | "submitting" | "success" | "error";

interface TokenValidationPayload {
  expiresInSeconds: number | null;
  personalTerms: string[];
}

export interface ResetPasswordStoreState {
  tenantState: TenantState;
  tenant: TenantBundle | null;
  tenantError: string | null;
  tokenState: TokenState;
  tokenMessage: string | null;
  tokenExpiresInSeconds: number | null;
  personalTerms: string[];
  rateLimitUntil: number | null;
  resetState: ResetState;
  resetError: string | null;
  startTenantLoading: () => void;
  setTenantResolved: (tenant: TenantBundle) => void;
  setTenantError: (message: string) => void;
  resetTenantLookup: () => void;
  startTokenVerification: () => void;
  setTokenValid: (payload: TokenValidationPayload) => void;
  setTokenInvalid: (message: string) => void;
  setTokenError: (message: string) => void;
  setRateLimited: (message: string, retryAfterSeconds: number) => void;
  clearRateLimit: () => void;
  startResetSubmit: () => void;
  setResetSuccess: () => void;
  setResetError: (message: string) => void;
  resetFlow: () => void;
}

const createResetPasswordStore: StateCreator<ResetPasswordStoreState> = (set) => ({
  tenantState: "unresolved",
  tenant: null,
  tenantError: null,
  tokenState: "idle",
  tokenMessage: null,
  tokenExpiresInSeconds: null,
  personalTerms: [],
  rateLimitUntil: null,
  resetState: "idle",
  resetError: null,
  startTenantLoading: () =>
    set({
      tenantState: "loading",
      tenantError: null,
    }),
  setTenantResolved: (tenant: TenantBundle) =>
    set({
      tenantState: "resolved",
      tenant,
      tenantError: null,
    }),
  setTenantError: (message: string) =>
    set({
      tenantState: "error",
      tenant: null,
      tenantError: message,
    }),
  resetTenantLookup: () =>
    set({
      tenantState: "unresolved",
      tenant: null,
      tenantError: null,
    }),
  startTokenVerification: () =>
    set({
      tokenState: "verifying",
      tokenMessage: null,
      resetError: null,
      resetState: "idle",
    }),
  setTokenValid: ({ expiresInSeconds, personalTerms }: TokenValidationPayload) =>
    set({
      tokenState: "valid",
      tokenMessage: null,
      tokenExpiresInSeconds: expiresInSeconds,
      personalTerms,
      resetError: null,
      resetState: "idle",
    }),
  setTokenInvalid: (message: string) =>
    set({
      tokenState: "invalid",
      tokenMessage: message,
      resetState: "idle",
      resetError: null,
    }),
  setTokenError: (message: string) =>
    set({
      tokenState: "error",
      tokenMessage: message,
      resetState: "idle",
      resetError: null,
    }),
  setRateLimited: (message: string, retryAfterSeconds: number) =>
    set((state: ResetPasswordStoreState) => ({
      tokenState: state.tokenState === "valid" ? "valid" : "rate_limited",
      tokenMessage: message,
      rateLimitUntil: Date.now() + retryAfterSeconds * 1000,
      resetError: null,
    })),
  clearRateLimit: () =>
    set((state: ResetPasswordStoreState) => ({
      rateLimitUntil: null,
      tokenMessage: state.tokenState === "rate_limited" ? null : state.tokenMessage,
    })),
  startResetSubmit: () =>
    set({
      resetState: "submitting",
      resetError: null,
    }),
  setResetSuccess: () =>
    set({
      resetState: "success",
      resetError: null,
    }),
  setResetError: (message: string) =>
    set({
      resetState: "error",
      resetError: message,
    }),
  resetFlow: () =>
    set({
      tokenState: "idle",
      tokenMessage: null,
      tokenExpiresInSeconds: null,
      personalTerms: [],
      rateLimitUntil: null,
      resetState: "idle",
      resetError: null,
    }),
});

export const useResetPasswordStore =
  create<ResetPasswordStoreState>()(createResetPasswordStore);
