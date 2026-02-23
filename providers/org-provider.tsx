"use client";

import { createContext, useContext } from "react";
import { useAuth, type AuthOrg } from "@/lib/auth/auth-context";

interface OrgContextValue {
  org: AuthOrg | null;
  orgId: string | null;
  orgName: string;
  orgSlug: string;
  orgRole: string;
}

const OrgContext = createContext<OrgContextValue>({
  org: null,
  orgId: null,
  orgName: "",
  orgSlug: "",
  orgRole: "",
});

export function useOrg() {
  return useContext(OrgContext);
}

export function OrgProvider({ children }: { children: React.ReactNode }) {
  const { org } = useAuth();

  const value: OrgContextValue = {
    org,
    orgId: org?.id ?? null,
    orgName: org?.name ?? "",
    orgSlug: org?.slug ?? "",
    orgRole: org?.role ?? "",
  };

  return <OrgContext.Provider value={value}>{children}</OrgContext.Provider>;
}
