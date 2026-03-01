"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ShieldCheck, ShieldAlert } from "lucide-react";

import {
  createMemberIdentityProvider,
  getMemberAuthSettings,
  setMemberAuthMode,
  updateMemberIdentityProvider,
  validateMemberIdentityProvider,
  type IdentityProviderType,
  type MemberAuthMode,
  type MemberIdentityProvider,
  type UpsertMemberIdentityProviderPayload,
} from "@/lib/api/orgs";
import { AppButton } from "@/components/shared/app-button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const NEW_PROVIDER_KEY = "__new__";
const TEXT_NO_AUTOFILL_PROPS = {
  autoComplete: "off",
  autoCorrect: "off" as const,
  autoCapitalize: "none" as const,
  spellCheck: false,
  "data-lpignore": "true",
  "data-1p-ignore": "true",
};
const SECRET_NO_AUTOFILL_PROPS = {
  autoComplete: "new-password",
  autoCorrect: "off" as const,
  autoCapitalize: "none" as const,
  spellCheck: false,
  "data-lpignore": "true",
  "data-1p-ignore": "true",
};

interface MemberAuthFormProps {
  orgId: string;
}

interface ProviderDraft {
  type: IdentityProviderType;
  name: string;
  oidcIssuer: string;
  oidcClientId: string;
  oidcClientSecret: string;
  oidcJwksUri: string;
  oidcAuthUrl: string;
  oidcTokenUrl: string;
  oidcScopesText: string;
  oidcGroupClaim: string;
  oidcNonceRequired: boolean;
  samlIdpEntityId: string;
  samlIdpMetadataUrl: string;
  samlIdpSsoUrl: string;
  samlIdpSloUrl: string;
  samlIdpCertPem: string;
  samlSpEntityId: string;
  samlAcsUrl: string;
  samlSpSignRequests: boolean;
  samlEncryptAssertions: boolean;
  samlNameIdFormat: string;
  samlAttrEmail: string;
  samlAttrGivenName: string;
  samlAttrFamilyName: string;
  samlAttrGroups: string;
  samlClockSkewSecText: string;
}

function buildInitialDraft(provider?: MemberIdentityProvider | null): ProviderDraft {
  const metadata = (provider?.metadata ?? {}) as Record<string, unknown>;
  return {
    type: (provider?.type as IdentityProviderType) ?? "OIDC",
    name:
      provider?.name ??
      (typeof metadata.name === "string" ? metadata.name : "") ??
      "",
    oidcIssuer: provider?.oidcIssuer ?? "",
    oidcClientId: provider?.oidcClientId ?? "",
    oidcClientSecret: "",
    oidcJwksUri: provider?.oidcJwksUri ?? "",
    oidcAuthUrl: provider?.oidcAuthUrl ?? "",
    oidcTokenUrl: provider?.oidcTokenUrl ?? "",
    oidcScopesText: Array.isArray(provider?.oidcScopes)
      ? provider.oidcScopes.join(", ")
      : "openid, profile, email",
    oidcGroupClaim: provider?.oidcGroupClaim ?? "",
    oidcNonceRequired: provider?.oidcNonceRequired ?? true,
    samlIdpEntityId: provider?.samlIdpEntityId ?? "",
    samlIdpMetadataUrl: provider?.samlIdpMetadataUrl ?? "",
    samlIdpSsoUrl: provider?.samlIdpSsoUrl ?? "",
    samlIdpSloUrl: provider?.samlIdpSloUrl ?? "",
    samlIdpCertPem: "",
    samlSpEntityId: provider?.samlSpEntityId ?? "",
    samlAcsUrl: provider?.samlAcsUrl ?? "",
    samlSpSignRequests: provider?.samlSpSignRequests ?? true,
    samlEncryptAssertions: provider?.samlEncryptAssertions ?? false,
    samlNameIdFormat: provider?.samlNameIdFormat ?? "",
    samlAttrEmail: provider?.samlAttrEmail ?? "",
    samlAttrGivenName: provider?.samlAttrGivenName ?? "",
    samlAttrFamilyName: provider?.samlAttrFamilyName ?? "",
    samlAttrGroups: provider?.samlAttrGroups ?? "",
    samlClockSkewSecText:
      provider?.samlClockSkewSec !== null &&
      provider?.samlClockSkewSec !== undefined
        ? String(provider.samlClockSkewSec)
        : "",
  };
}

function sanitizeProviderPayload(draft: ProviderDraft): UpsertMemberIdentityProviderPayload {
  const scopes = draft.oidcScopesText
    .split(",")
    .map((scope) => scope.trim())
    .filter(Boolean);

  // Ensure "openid" is always present for OIDC providers
  if (draft.type === "OIDC" && scopes.length > 0 && !scopes.includes("openid")) {
    scopes.unshift("openid");
  }

  const payload: UpsertMemberIdentityProviderPayload = {
    type: draft.type,
    ...(draft.name.trim() ? { name: draft.name.trim() } : {}),
    ...(draft.oidcIssuer.trim() ? { oidcIssuer: draft.oidcIssuer.trim() } : {}),
    ...(draft.oidcClientId.trim() ? { oidcClientId: draft.oidcClientId.trim() } : {}),
    ...(draft.oidcClientSecret.trim()
      ? { oidcClientSecret: draft.oidcClientSecret.trim() }
      : {}),
    ...(draft.oidcJwksUri.trim() ? { oidcJwksUri: draft.oidcJwksUri.trim() } : {}),
    ...(draft.oidcAuthUrl.trim() ? { oidcAuthUrl: draft.oidcAuthUrl.trim() } : {}),
    ...(draft.oidcTokenUrl.trim() ? { oidcTokenUrl: draft.oidcTokenUrl.trim() } : {}),
    ...(scopes.length ? { oidcScopes: scopes } : {}),
    ...(draft.oidcGroupClaim.trim()
      ? { oidcGroupClaim: draft.oidcGroupClaim.trim() }
      : {}),
    oidcNonceRequired: draft.oidcNonceRequired,
    ...(draft.samlIdpEntityId.trim()
      ? { samlIdpEntityId: draft.samlIdpEntityId.trim() }
      : {}),
    ...(draft.samlIdpMetadataUrl.trim()
      ? { samlIdpMetadataUrl: draft.samlIdpMetadataUrl.trim() }
      : {}),
    ...(draft.samlIdpSsoUrl.trim() ? { samlIdpSsoUrl: draft.samlIdpSsoUrl.trim() } : {}),
    ...(draft.samlIdpSloUrl.trim() ? { samlIdpSloUrl: draft.samlIdpSloUrl.trim() } : {}),
    ...(draft.samlIdpCertPem.trim()
      ? { samlIdpCertPem: draft.samlIdpCertPem.trim() }
      : {}),
    ...(draft.samlSpEntityId.trim()
      ? { samlSpEntityId: draft.samlSpEntityId.trim() }
      : {}),
    ...(draft.samlAcsUrl.trim() ? { samlAcsUrl: draft.samlAcsUrl.trim() } : {}),
    samlSpSignRequests: draft.samlSpSignRequests,
    samlEncryptAssertions: draft.samlEncryptAssertions,
    ...(draft.samlNameIdFormat.trim()
      ? { samlNameIdFormat: draft.samlNameIdFormat.trim() }
      : {}),
    ...(draft.samlAttrEmail.trim() ? { samlAttrEmail: draft.samlAttrEmail.trim() } : {}),
    ...(draft.samlAttrGivenName.trim()
      ? { samlAttrGivenName: draft.samlAttrGivenName.trim() }
      : {}),
    ...(draft.samlAttrFamilyName.trim()
      ? { samlAttrFamilyName: draft.samlAttrFamilyName.trim() }
      : {}),
    ...(draft.samlAttrGroups.trim() ? { samlAttrGroups: draft.samlAttrGroups.trim() } : {}),
    ...(draft.samlClockSkewSecText.trim()
      ? { samlClockSkewSec: Number(draft.samlClockSkewSecText.trim()) }
      : {}),
  };

  return payload;
}

function formatTimestamp(value?: string | null) {
  if (!value) return null;
  try {
    return new Date(value).toLocaleString();
  } catch {
    return null;
  }
}

export function MemberAuthForm({ orgId }: MemberAuthFormProps) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<MemberAuthMode | null>(null);
  const [activeProviderId, setActiveProviderId] = useState<string | null>(null);
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ProviderDraft | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["org-member-auth", orgId],
    queryFn: () => getMemberAuthSettings(orgId),
    enabled: !!orgId,
  });

  const providers = useMemo(() => data?.providers ?? [], [data?.providers]);

  const resolvedMode = mode ?? data?.mode ?? "PASSWORD_ONLY";
  const resolvedActiveProviderId =
    activeProviderId ?? data?.activeIdpId ?? "none";
  const resolvedSelectedProviderId =
    selectedProviderId &&
    (selectedProviderId === NEW_PROVIDER_KEY ||
      providers.some((provider) => provider.id === selectedProviderId))
      ? selectedProviderId
      : providers[0]?.id ?? NEW_PROVIDER_KEY;

  const selectedProvider = useMemo(
    () =>
      resolvedSelectedProviderId !== NEW_PROVIDER_KEY
        ? providers.find((provider) => provider.id === resolvedSelectedProviderId) ?? null
        : null,
    [providers, resolvedSelectedProviderId]
  );

  const resolvedDraft = draft ?? buildInitialDraft(selectedProvider);
  const clientSecretRotatedAtLabel = formatTimestamp(
    selectedProvider?.clientSecretLastRotatedAt
  );
  const updateDraft = (patch: Partial<ProviderDraft>) => {
    setDraft((current) => ({
      ...(current ?? buildInitialDraft(selectedProvider)),
      ...patch,
    }));
  };

  console.log("Resolved Draft:", resolvedDraft);

  const saveModeMutation = useMutation({
    mutationFn: () =>
      setMemberAuthMode(orgId, {
        mode: resolvedMode,
        providerId:
          resolvedActiveProviderId !== "none" ? resolvedActiveProviderId : undefined,
      }),
    onSuccess: () => {
      toast.success("Member authentication mode updated.");
      setMode(null);
      setActiveProviderId(null);
      queryClient.invalidateQueries({ queryKey: ["org-member-auth", orgId] });
      queryClient.invalidateQueries({ queryKey: ["org", orgId] });
    },
    onError: (error: Error & { response?: { data?: { message?: string } } }) => {
      toast.error(error.response?.data?.message ?? error.message ?? "Failed to save mode.");
    },
  });

  const saveProviderMutation = useMutation({
    mutationFn: async () => {
      if (resolvedDraft.type === "OIDC") {
        const scopesList = resolvedDraft.oidcScopesText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        if (scopesList.length === 0) {
          throw new Error("Scopes are required for OIDC providers. At minimum, include 'openid'.");
        }
        if (!scopesList.includes("openid")) {
          throw new Error("The 'openid' scope is required for OIDC providers.");
        }
      }
      const payload = sanitizeProviderPayload(resolvedDraft);
      if (resolvedSelectedProviderId === NEW_PROVIDER_KEY) {
        return createMemberIdentityProvider(orgId, payload);
      }
      return updateMemberIdentityProvider(orgId, resolvedSelectedProviderId, payload);
    },
    onSuccess: () => {
      toast.success(
        resolvedSelectedProviderId === NEW_PROVIDER_KEY
          ? "Identity provider created."
          : "Identity provider updated."
      );
      setSelectedProviderId(null);
      setDraft(null);
      queryClient.invalidateQueries({ queryKey: ["org-member-auth", orgId] });
    },
    onError: (error: Error & { response?: { data?: { message?: string } } }) => {
      toast.error(
        error.response?.data?.message ?? error.message ?? "Failed to save provider."
      );
    },
  });

  const validateProviderMutation = useMutation({
    mutationFn: () => {
      if (!selectedProvider || !selectedProvider.id) {
        throw new Error("Select an existing provider before validation.");
      }
      return validateMemberIdentityProvider(orgId, selectedProvider.id);
    },
    onSuccess: () => {
      toast.success("Identity provider validated.");
      queryClient.invalidateQueries({ queryKey: ["org-member-auth", orgId] });
    },
    onError: (error: Error & { response?: { data?: { message?: string } } }) => {
      toast.error(
        error.response?.data?.message ?? error.message ?? "Validation failed."
      );
    },
  });

  function handleProviderSelection(value: string) {
    setSelectedProviderId(value);
    if (value === NEW_PROVIDER_KEY) {
      setDraft(buildInitialDraft());
      return;
    }
    const provider = providers.find((item) => item.id === value);
    setDraft(buildInitialDraft(provider));
  }

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading member authentication settings...</p>;
  }

  return (
    <div className="space-y-8">
      {providers.length === 0 ? (
        <Alert>
          <ShieldAlert className="size-4" />
          <AlertTitle>Identity provider setup required</AlertTitle>
          <AlertDescription>
            Configure and validate at least one identity provider before enabling
            member SSO.
          </AlertDescription>
        </Alert>
      ) : (
        <Alert>
          <ShieldCheck className="size-4" />
          <AlertTitle>Member auth configuration</AlertTitle>
          <AlertDescription>
            Members can use local credentials or SSO based on the mode selected below.
          </AlertDescription>
        </Alert>
      )}

      <section className="space-y-4 rounded-lg border p-4">
        <div>
          <h3 className="text-base font-semibold">Member Authentication Mode</h3>
          <p className="text-sm text-muted-foreground">
            This controls authentication for members in the MyCopilot app.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label>Mode</Label>
            <Select
              value={resolvedMode}
              onValueChange={(value) => setMode(value as MemberAuthMode)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select mode" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PASSWORD_ONLY">Password only</SelectItem>
                <SelectItem value="SSO_OPTIONAL">SSO optional</SelectItem>
                <SelectItem value="SSO_REQUIRED">SSO required</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Active Identity Provider</Label>
            <Select
              value={resolvedActiveProviderId}
              onValueChange={setActiveProviderId}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select provider" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {providers.map((provider) => (
                  <SelectItem key={provider.id} value={provider.id}>
                    {provider.name || provider.type}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <AppButton
          type="button"
          loading={saveModeMutation.isPending}
          onClick={() => saveModeMutation.mutate()}
        >
          Save Member Auth Mode
        </AppButton>
      </section>

      <section className="space-y-4 rounded-lg border p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold">Identity Providers</h3>
            <p className="text-sm text-muted-foreground">
              Configure OIDC or SAML for member SSO.
            </p>
          </div>
          {selectedProvider ? (
            <Badge variant={selectedProvider.isValidated ? "default" : "outline"}>
              {selectedProvider.isValidated ? "Validated" : "Not validated"}
            </Badge>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label>Provider</Label>
          <Select
            value={resolvedSelectedProviderId}
            onValueChange={handleProviderSelection}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select provider" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NEW_PROVIDER_KEY}>Create new provider</SelectItem>
              {providers.map((provider) => (
                <SelectItem key={provider.id} value={provider.id}>
                  {provider.name || provider.type}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label>Provider Type</Label>
            <Select
              value={resolvedDraft.type}
              onValueChange={(value) =>
                updateDraft({ type: value as IdentityProviderType })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="OIDC">OIDC</SelectItem>
                <SelectItem value="SAML">SAML</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Display Name</Label>
            <Input
              placeholder="Example: Entra ID"
              value={resolvedDraft.name}
              onChange={(event) => updateDraft({ name: event.target.value })}
            />
          </div>
        </div>

        {resolvedDraft.type === "OIDC" ? (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Issuer URL</Label>
              <Input
                placeholder="https://login.microsoftonline.com/{tenant}/v2.0"
                value={resolvedDraft.oidcIssuer}
                onChange={(event) => updateDraft({ oidcIssuer: event.target.value })}
                {...TEXT_NO_AUTOFILL_PROPS}
              />
            </div>
            <div className="space-y-2">
              <Label>Client ID</Label>
              <Input
                value={resolvedDraft.oidcClientId}
                onChange={(event) => updateDraft({ oidcClientId: event.target.value })}
                name="oidc-client-id"
                {...TEXT_NO_AUTOFILL_PROPS}
              />
            </div>
            <div className="space-y-2">
              <Label>Client Secret (optional on update)</Label>
              <Input
                type="password"
                value={resolvedDraft.oidcClientSecret}
                onChange={(event) =>
                  updateDraft({ oidcClientSecret: event.target.value })
                }
                name="oidc-client-secret"
                {...SECRET_NO_AUTOFILL_PROPS}
              />
              <p className="text-xs text-muted-foreground">
                {resolvedSelectedProviderId === NEW_PROVIDER_KEY ? (
                  "Enter a client secret for this provider. The secret is write-only and will not be returned by the API."
                ) : selectedProvider?.hasClientSecret ? (
                  <>
                    Client secret is stored
                    {clientSecretRotatedAtLabel
                      ? ` (last rotated ${clientSecretRotatedAtLabel})`
                      : ""}
                    . Leave blank to keep it, or enter a new value to replace it.
                  </>
                ) : (
                  "No client secret is currently stored. Enter one to enable confidential OIDC token exchange."
                )}
              </p>
            </div>
            <div className="space-y-2">
              <Label>JWKS URI</Label>
              <Input
                placeholder="https://.../.well-known/jwks.json"
                value={resolvedDraft.oidcJwksUri}
                onChange={(event) => updateDraft({ oidcJwksUri: event.target.value })}
                {...TEXT_NO_AUTOFILL_PROPS}
              />
            </div>
            <div className="space-y-2">
              <Label>Authorization URL</Label>
              <Input
                value={resolvedDraft.oidcAuthUrl}
                onChange={(event) => updateDraft({ oidcAuthUrl: event.target.value })}
                {...TEXT_NO_AUTOFILL_PROPS}
              />
            </div>
            <div className="space-y-2">
              <Label>Token URL</Label>
              <Input
                value={resolvedDraft.oidcTokenUrl}
                onChange={(event) => updateDraft({ oidcTokenUrl: event.target.value })}
                {...TEXT_NO_AUTOFILL_PROPS}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>
                Scopes (comma-separated) <span className="text-destructive">*</span>
              </Label>
              <Input
                value={resolvedDraft.oidcScopesText}
                onChange={(event) =>
                  updateDraft({ oidcScopesText: event.target.value })
                }
                {...TEXT_NO_AUTOFILL_PROPS}
              />
              <p className="text-xs text-muted-foreground">
                Must include <code className="rounded bg-muted px-1">openid</code>.
                Add <code className="rounded bg-muted px-1">email</code> and{" "}
                <code className="rounded bg-muted px-1">profile</code> to retrieve
                user details. Ensure these scopes are enabled in your identity
                provider.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Group Claim</Label>
              <Input
                placeholder="groups"
                value={resolvedDraft.oidcGroupClaim}
                onChange={(event) => updateDraft({ oidcGroupClaim: event.target.value })}
                {...TEXT_NO_AUTOFILL_PROPS}
              />
            </div>
            <div className="flex items-center justify-between rounded-md border px-3 py-2">
              <Label htmlFor="oidc-nonce-required">Require nonce</Label>
              <Switch
                id="oidc-nonce-required"
                checked={resolvedDraft.oidcNonceRequired}
                onCheckedChange={(checked) => updateDraft({ oidcNonceRequired: checked })}
              />
            </div>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>IdP Entity ID</Label>
              <Input
                value={resolvedDraft.samlIdpEntityId}
                onChange={(event) =>
                  updateDraft({ samlIdpEntityId: event.target.value })
                }
                {...TEXT_NO_AUTOFILL_PROPS}
              />
            </div>
            <div className="space-y-2">
              <Label>Metadata URL</Label>
              <Input
                value={resolvedDraft.samlIdpMetadataUrl}
                onChange={(event) =>
                  updateDraft({ samlIdpMetadataUrl: event.target.value })
                }
                {...TEXT_NO_AUTOFILL_PROPS}
              />
            </div>
            <div className="space-y-2">
              <Label>SSO URL</Label>
              <Input
                value={resolvedDraft.samlIdpSsoUrl}
                onChange={(event) => updateDraft({ samlIdpSsoUrl: event.target.value })}
                {...TEXT_NO_AUTOFILL_PROPS}
              />
            </div>
            <div className="space-y-2">
              <Label>SLO URL</Label>
              <Input
                value={resolvedDraft.samlIdpSloUrl}
                onChange={(event) => updateDraft({ samlIdpSloUrl: event.target.value })}
                {...TEXT_NO_AUTOFILL_PROPS}
              />
            </div>
            <div className="space-y-2">
              <Label>SP Entity ID</Label>
              <Input
                value={resolvedDraft.samlSpEntityId}
                onChange={(event) => updateDraft({ samlSpEntityId: event.target.value })}
                {...TEXT_NO_AUTOFILL_PROPS}
              />
            </div>
            <div className="space-y-2">
              <Label>ACS URL</Label>
              <Input
                value={resolvedDraft.samlAcsUrl}
                onChange={(event) => updateDraft({ samlAcsUrl: event.target.value })}
                {...TEXT_NO_AUTOFILL_PROPS}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>IdP Certificate (PEM)</Label>
              <Textarea
                rows={5}
                value={resolvedDraft.samlIdpCertPem}
                onChange={(event) => updateDraft({ samlIdpCertPem: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Name ID Format</Label>
              <Input
                value={resolvedDraft.samlNameIdFormat}
                onChange={(event) =>
                  updateDraft({ samlNameIdFormat: event.target.value })
                }
                {...TEXT_NO_AUTOFILL_PROPS}
              />
            </div>
            <div className="space-y-2">
              <Label>Clock Skew (sec)</Label>
              <Input
                type="number"
                min={0}
                value={resolvedDraft.samlClockSkewSecText}
                onChange={(event) =>
                  updateDraft({ samlClockSkewSecText: event.target.value })
                }
                {...TEXT_NO_AUTOFILL_PROPS}
              />
            </div>
            <div className="space-y-2">
              <Label>Email Attribute</Label>
              <Input
                value={resolvedDraft.samlAttrEmail}
                onChange={(event) => updateDraft({ samlAttrEmail: event.target.value })}
                {...TEXT_NO_AUTOFILL_PROPS}
              />
            </div>
            <div className="space-y-2">
              <Label>Given Name Attribute</Label>
              <Input
                value={resolvedDraft.samlAttrGivenName}
                onChange={(event) =>
                  updateDraft({ samlAttrGivenName: event.target.value })
                }
                {...TEXT_NO_AUTOFILL_PROPS}
              />
            </div>
            <div className="space-y-2">
              <Label>Family Name Attribute</Label>
              <Input
                value={resolvedDraft.samlAttrFamilyName}
                onChange={(event) =>
                  updateDraft({ samlAttrFamilyName: event.target.value })
                }
                {...TEXT_NO_AUTOFILL_PROPS}
              />
            </div>
            <div className="space-y-2">
              <Label>Groups Attribute</Label>
              <Input
                value={resolvedDraft.samlAttrGroups}
                onChange={(event) => updateDraft({ samlAttrGroups: event.target.value })}
                {...TEXT_NO_AUTOFILL_PROPS}
              />
            </div>
            <div className="flex items-center justify-between rounded-md border px-3 py-2">
              <Label htmlFor="saml-sign-requests">Sign SAML requests</Label>
              <Switch
                id="saml-sign-requests"
                checked={resolvedDraft.samlSpSignRequests}
                onCheckedChange={(checked) =>
                  updateDraft({ samlSpSignRequests: checked })
                }
              />
            </div>
            <div className="flex items-center justify-between rounded-md border px-3 py-2">
              <Label htmlFor="saml-encrypt-assertions">Encrypt assertions</Label>
              <Switch
                id="saml-encrypt-assertions"
                checked={resolvedDraft.samlEncryptAssertions}
                onCheckedChange={(checked) =>
                  updateDraft({ samlEncryptAssertions: checked })
                }
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <AppButton
            type="button"
            loading={saveProviderMutation.isPending}
            onClick={() => saveProviderMutation.mutate()}
          >
            {resolvedSelectedProviderId === NEW_PROVIDER_KEY
              ? "Create Provider"
              : "Update Provider"}
          </AppButton>
          <AppButton
            type="button"
            variant="outline"
            loading={validateProviderMutation.isPending}
            disabled={resolvedSelectedProviderId === NEW_PROVIDER_KEY}
            onClick={() => validateProviderMutation.mutate()}
          >
            Validate Provider
          </AppButton>
        </div>
      </section>
    </div>
  );
}
