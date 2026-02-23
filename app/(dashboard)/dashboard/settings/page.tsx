"use client";

import { useQuery } from "@tanstack/react-query";
import { Settings, Loader2, ShieldAlert } from "lucide-react";

import { useAuth } from "@/lib/auth/auth-context";
import { useOrg } from "@/providers/org-provider";
import { getOrg } from "@/lib/api/orgs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { GeneralForm } from "./general-form";
import { AppearanceForm } from "./appearance-form";
import { PolicyForm } from "./policy-form";
import { MemberAuthForm } from "./member-auth-form";

export default function SettingsPage() {
  const { org } = useAuth();
  const { orgId, orgRole } = useOrg();

  const { data: orgData, isLoading } = useQuery({
    queryKey: ["org", orgId],
    queryFn: () => getOrg(orgId!),
    enabled: !!orgId,
  });

  // Only OWNER and ADMIN can access settings
  if (orgRole === "ORG_MEMBER") {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 gap-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
          <ShieldAlert className="h-8 w-8 text-destructive" />
        </div>
        <h2 className="text-xl font-semibold">Access Denied</h2>
        <p className="text-muted-foreground text-center max-w-md">
          You do not have permission to view organization settings. Please
          contact an organization owner or admin for access.
        </p>
      </div>
    );
  }

  if (!orgId) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground">
          No organization selected. Please select an organization first.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Settings className="size-6" />
          Settings
        </h1>
        <p className="text-muted-foreground">
          Manage your organization settings and configuration.
          {org && <span className="ml-1">({org.name})</span>}
        </p>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
        </div>
      )}

      {!isLoading && (
        <Tabs defaultValue="general" className="space-y-6">
          <TabsList>
            <TabsTrigger value="general">General</TabsTrigger>
            <TabsTrigger value="appearance">Appearance</TabsTrigger>
            <TabsTrigger value="policy">Policy</TabsTrigger>
            <TabsTrigger value="member-auth">Member Auth</TabsTrigger>
          </TabsList>

          <TabsContent value="general">
            <Card>
              <CardHeader>
                <CardTitle>General Information</CardTitle>
                <CardDescription>
                  Basic organization details like name and contact info.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <GeneralForm orgId={orgId} orgData={orgData ?? null} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="appearance">
            <Card>
              <CardHeader>
                <CardTitle>Appearance</CardTitle>
                <CardDescription>
                  Customize the theme colors and branding assets for your
                  organization.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <AppearanceForm orgId={orgId} orgData={orgData ?? null} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="policy">
            <Card>
              <CardHeader>
                <CardTitle>Policy &amp; Compliance</CardTitle>
                <CardDescription>
                  Configure security policies, KYC requirements, and feature
                  toggles.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <PolicyForm orgId={orgId} orgData={orgData ?? null} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="member-auth">
            <Card>
              <CardHeader>
                <CardTitle>Member Authentication</CardTitle>
                <CardDescription>
                  Configure identity providers and SSO policy for member access in
                  the MyCopilot app.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <MemberAuthForm orgId={orgId} />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
