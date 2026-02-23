"use client";

import { create, type StateCreator } from "zustand";
import type { TenantBundle } from "@/lib/api/tenant";

type TenantState = "unresolved" | "loading" | "resolved" | "error";
type RequestState = "idle" | "submitting" | "submitted" | "error";

interface ForgotPasswordSuccessPayload {
  email: string;
  expiryMinutes: number;
  cooldownSeconds?: number;
}

export interface ForgotPasswordStoreState {
  tenantState: TenantState;
  tenant: TenantBundle | null;
  tenantError: string | null;
  requestState: RequestState;
  requestError: string | null;
  rateLimitUntil: number | null;
  rateLimitMessage: string | null;
  lastSubmittedEmail: string | null;
  linkExpiryMinutes: number;
  startTenantLoading: () => void;
  setTenantResolved: (tenant: TenantBundle) => void;
  setTenantError: (message: string) => void;
  resetTenantLookup: () => void;
  startRequest: () => void;
  setRequestSuccess: (payload: ForgotPasswordSuccessPayload) => void;
  setRequestError: (message: string) => void;
  setRateLimited: (message: string, retryAfterSeconds: number) => void;
  clearRateLimit: () => void;
  resetRequestFlow: () => void;
}

const DEFAULT_LINK_EXPIRY_MINUTES = 60;

const createForgotPasswordStore: StateCreator<ForgotPasswordStoreState> = (set) => ({
  tenantState: "unresolved",
  tenant: null,
  tenantError: null,
  requestState: "idle",
  requestError: null,
  rateLimitUntil: null,
  rateLimitMessage: null,
  lastSubmittedEmail: null,
  linkExpiryMinutes: DEFAULT_LINK_EXPIRY_MINUTES,
  startTenantLoading: () =>
    set({
      tenantState: "loading",
      tenantError: null,
      requestState: "idle",
      requestError: null,
    }),
  setTenantResolved: (tenant: TenantBundle) =>
    set({
      tenantState: "resolved",
      tenant,
      tenantError: null,
      requestState: "idle",
      requestError: null,
      rateLimitUntil: null,
      rateLimitMessage: null,
    }),
  setTenantError: (message: string) =>
    set({
      tenantState: "error",
      tenant: null,
      tenantError: message,
      requestState: "idle",
      requestError: null,
      rateLimitUntil: null,
      rateLimitMessage: null,
    }),
  resetTenantLookup: () =>
    set({
      tenantState: "unresolved",
      tenant: null,
      tenantError: null,
      requestState: "idle",
      requestError: null,
      rateLimitUntil: null,
      rateLimitMessage: null,
      lastSubmittedEmail: null,
      linkExpiryMinutes: DEFAULT_LINK_EXPIRY_MINUTES,
    }),
  startRequest: () =>
    set({
      requestState: "submitting",
      requestError: null,
    }),
  setRequestSuccess: ({
    email,
    expiryMinutes,
    cooldownSeconds,
  }: ForgotPasswordSuccessPayload) =>
    set({
      requestState: "submitted",
      requestError: null,
      lastSubmittedEmail: email,
      linkExpiryMinutes: expiryMinutes || DEFAULT_LINK_EXPIRY_MINUTES,
      rateLimitUntil:
        typeof cooldownSeconds === "number" && cooldownSeconds > 0
          ? Date.now() + cooldownSeconds * 1000
          : null,
      rateLimitMessage:
        typeof cooldownSeconds === "number" && cooldownSeconds > 0
          ? "Please wait before requesting another email."
          : null,
    }),
  setRequestError: (message: string) =>
    set((state: ForgotPasswordStoreState) => ({
      requestState: state.requestState === "submitted" ? "submitted" : "error",
      requestError: message,
    })),
  setRateLimited: (message: string, retryAfterSeconds: number) =>
    set((state: ForgotPasswordStoreState) => ({
      requestState: state.requestState === "submitted" ? "submitted" : "idle",
      requestError: null,
      rateLimitUntil: Date.now() + retryAfterSeconds * 1000,
      rateLimitMessage: message,
    })),
  clearRateLimit: () =>
    set({
      rateLimitUntil: null,
      rateLimitMessage: null,
    }),
  resetRequestFlow: () =>
    set({
      requestState: "idle",
      requestError: null,
      rateLimitUntil: null,
      rateLimitMessage: null,
      lastSubmittedEmail: null,
      linkExpiryMinutes: DEFAULT_LINK_EXPIRY_MINUTES,
    }),
});

export const useForgotPasswordStore =
  create<ForgotPasswordStoreState>()(createForgotPasswordStore);
