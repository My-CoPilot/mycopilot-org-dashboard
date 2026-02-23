"use client";

import { create, type StateCreator } from "zustand";
import type { TenantAuthMethod, TenantBundle } from "@/lib/api/tenant";

type TenantState = "unresolved" | "loading" | "resolved" | "error";

export interface LoginUiError {
  code:
    | "INVALID_CREDENTIALS"
    | "WRONG_ORG"
    | "USER_NOT_IN_ORG"
    | "SSO_REQUIRED"
    | "EMAIL_NOT_VERIFIED"
    | "PASSWORD_RESET_REQUIRED"
    | "ACCOUNT_DISABLED"
    | "ACCOUNT_LOCKED"
    | "ROLE_RESTRICTED"
    | "UNKNOWN";
  message: string;
}

export interface LoginStoreState {
  tenantState: TenantState;
  tenant: TenantBundle | null;
  tenantError: string | null;
  selectedAuthMethod: TenantAuthMethod;
  callbackUrl: string;
  authError: LoginUiError | null;
  authSubmitting: boolean;
  setCallbackUrl: (callbackUrl: string) => void;
  startTenantLoading: () => void;
  setTenantResolved: (tenant: TenantBundle) => void;
  setTenantError: (message: string) => void;
  resetTenantLookup: () => void;
  setSelectedAuthMethod: (method: TenantAuthMethod) => void;
  setAuthError: (error: LoginUiError | null) => void;
  setAuthSubmitting: (submitting: boolean) => void;
}

function resolveDefaultAuthMethod(tenant: TenantBundle): TenantAuthMethod {
  if (tenant.auth.ssoEnabled && !tenant.auth.passwordEnabled) return "SSO";
  return "PASSWORD";
}

const createLoginStore: StateCreator<LoginStoreState> = (set) => ({
  tenantState: "unresolved",
  tenant: null,
  tenantError: null,
  selectedAuthMethod: "PASSWORD",
  callbackUrl: "/dashboard",
  authError: null,
  authSubmitting: false,
  setCallbackUrl: (callbackUrl: string) =>
    set({ callbackUrl: callbackUrl || "/dashboard" }),
  startTenantLoading: () =>
    set({
      tenantState: "loading",
      tenantError: null,
      authError: null,
      authSubmitting: false,
    }),
  setTenantResolved: (tenant: TenantBundle) =>
    set((state: LoginStoreState) => {
      const selectedAuthMethod = resolveDefaultAuthMethod(tenant);
      const keepExistingMethod =
        state.tenant?.slug === tenant.slug &&
        ((state.selectedAuthMethod === "PASSWORD" && tenant.auth.passwordEnabled) ||
          (state.selectedAuthMethod === "SSO" && tenant.auth.ssoEnabled));

      return {
        tenantState: "resolved",
        tenant,
        tenantError: null,
        authError: null,
        authSubmitting: false,
        selectedAuthMethod: keepExistingMethod
          ? state.selectedAuthMethod
          : selectedAuthMethod,
      };
    }),
  setTenantError: (message: string) =>
    set({
      tenantState: "error",
      tenant: null,
      tenantError: message,
      authError: null,
      authSubmitting: false,
      selectedAuthMethod: "PASSWORD",
    }),
  resetTenantLookup: () =>
    set({
      tenantState: "unresolved",
      tenant: null,
      tenantError: null,
      authError: null,
      authSubmitting: false,
      selectedAuthMethod: "PASSWORD",
    }),
  setSelectedAuthMethod: (method: TenantAuthMethod) =>
    set({ selectedAuthMethod: method }),
  setAuthError: (authError: LoginUiError | null) => set({ authError }),
  setAuthSubmitting: (authSubmitting: boolean) => set({ authSubmitting }),
});

export const useLoginStore = create<LoginStoreState>()(createLoginStore);
