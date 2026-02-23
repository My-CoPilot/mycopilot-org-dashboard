"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AuthContext,
  type AuthUser,
  type AuthOrg,
} from "@/lib/auth/auth-context";
import {
  getAuthToken,
  setAuthToken,
  removeAuthToken,
  decodeJwtPayload,
} from "@/lib/auth/token";
import { switchContext } from "@/lib/api/auth";

function extractUserFromJwt(
  payload: Record<string, unknown>
): AuthUser | null {
  if (!payload) return null;
  return {
    id: (payload.sub as string) ?? (payload.id as string) ?? "",
    phone: payload.phone as string | undefined,
    email: payload.email as string | undefined,
    name: payload.name as string | undefined,
  };
}

function extractOrgFromJwt(
  payload: Record<string, unknown>
): AuthOrg | null {
  const org = payload.org as Record<string, unknown> | undefined;
  if (!org || !org.id) return null;
  return {
    id: org.id as string,
    name: (org.name as string) ?? "",
    slug: (org.slug as string) ?? "",
    role: (org.role as string) ?? "",
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [org, setOrg] = useState<AuthOrg | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Hydrate from cookie on mount
  useEffect(() => {
    const stored = getAuthToken();
    if (stored) {
      const payload = decodeJwtPayload(stored);
      if (payload) {
        setToken(stored);
        setUser(extractUserFromJwt(payload));
        setOrg(extractOrgFromJwt(payload));
      } else {
        // Malformed token – clear it
        removeAuthToken();
      }
    }
    setIsLoading(false);
  }, []);

  const login = useCallback((newToken: string) => {
    setAuthToken(newToken);
    setToken(newToken);
    const payload = decodeJwtPayload(newToken);
    if (payload) {
      setUser(extractUserFromJwt(payload));
      setOrg(extractOrgFromJwt(payload));
    }
  }, []);

  const logout = useCallback(() => {
    removeAuthToken();
    setToken(null);
    setUser(null);
    setOrg(null);
    router.push("/login");
  }, [router]);

  const switchOrg = useCallback(
    async (orgId: string, orgSlug?: string) => {
      const result = await switchContext({
        type: "ORG",
        orgId,
        orgSlug,
      });
      if (result.token) {
        login(result.token);
      }
    },
    [login]
  );

  const value = useMemo(
    () => ({
      user,
      token,
      org,
      isAuthenticated: !!token,
      isLoading,
      login,
      logout,
      switchOrg,
    }),
    [user, token, org, isLoading, login, logout, switchOrg]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
