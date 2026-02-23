"use client";

import { createContext, useContext } from "react";

export interface AuthUser {
  id: string;
  phone?: string;
  email?: string;
  name?: string;
}

export interface AuthOrg {
  id: string;
  name: string;
  slug: string;
  role: string;
}

export interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  org: AuthOrg | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (token: string) => void;
  logout: () => void;
  switchOrg: (orgId: string, orgSlug?: string) => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  token: null,
  org: null,
  isAuthenticated: false,
  isLoading: true,
  login: () => {},
  logout: () => {},
  switchOrg: async () => {},
});

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
