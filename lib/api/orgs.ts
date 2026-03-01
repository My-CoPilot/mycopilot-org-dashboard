import apiClient from "./client";

export interface Org {
  id: string;
  name: string;
  slug: string;
  role: string;
}

export interface OrgDetail {
  id: string;
  name: string;
  slug: string;
  description?: string;
  logoUrl?: string;
  [key: string]: unknown;
}

export interface Member {
  id: string;
  userId: string;
  name: string;
  email?: string;
  phone?: string;
  role: string;
  joinedAt: string;
  [key: string]: unknown;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface InviteMemberPayload {
  phoneNumber?: string;
  email?: string;
  role?: string;
}

export interface UpdateOrgPayload {
  name?: string;
  description?: string;
  logoUrl?: string;
  [key: string]: unknown;
}

export type MemberAuthMode =
  | "PASSWORD_ONLY"
  | "SSO_OPTIONAL"
  | "SSO_REQUIRED";

export type IdentityProviderType = "OIDC" | "SAML";

export interface MemberIdentityProvider {
  id: string;
  type: IdentityProviderType;
  name?: string;
  isValidated?: boolean;
  lastValidatedAt?: string | null;
  hasClientSecret?: boolean;
  clientSecretLastRotatedAt?: string | null;
  oidcIssuer?: string | null;
  oidcJwksUri?: string | null;
  oidcClientId?: string | null;
  oidcAuthUrl?: string | null;
  oidcTokenUrl?: string | null;
  oidcScopes?: string[];
  oidcGroupClaim?: string | null;
  oidcNonceRequired?: boolean | null;
  samlIdpEntityId?: string | null;
  samlIdpMetadataUrl?: string | null;
  samlIdpSsoUrl?: string | null;
  samlIdpSloUrl?: string | null;
  samlSpEntityId?: string | null;
  samlAcsUrl?: string | null;
  samlSpSignRequests?: boolean | null;
  samlEncryptAssertions?: boolean | null;
  samlNameIdFormat?: string | null;
  samlAuthnContext?: string[];
  samlAttrEmail?: string | null;
  samlAttrGivenName?: string | null;
  samlAttrFamilyName?: string | null;
  samlAttrGroups?: string | null;
  samlClockSkewSec?: number | null;
  metadata?: Record<string, unknown> | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface MemberAuthSettings {
  mode: MemberAuthMode;
  activeIdpId: string | null;
  providers: MemberIdentityProvider[];
  hasValidatedProvider: boolean;
}

export interface UpsertMemberIdentityProviderPayload {
  type: IdentityProviderType;
  name?: string;
  oidcIssuer?: string;
  oidcJwksUri?: string;
  oidcClientId?: string;
  oidcClientSecret?: string;
  oidcAuthUrl?: string;
  oidcTokenUrl?: string;
  oidcScopes?: string[];
  oidcGroupClaim?: string;
  oidcNonceRequired?: boolean;
  samlIdpEntityId?: string;
  samlIdpMetadataUrl?: string;
  samlIdpSsoUrl?: string;
  samlIdpSloUrl?: string;
  samlIdpCertPem?: string;
  samlIdpCertPem2?: string;
  samlSpEntityId?: string;
  samlAcsUrl?: string;
  samlSpSignRequests?: boolean;
  samlEncryptAssertions?: boolean;
  samlNameIdFormat?: string;
  samlAuthnContext?: string[];
  samlAttrEmail?: string;
  samlAttrGivenName?: string;
  samlAttrFamilyName?: string;
  samlAttrGroups?: string;
  samlClockSkewSec?: number;
  metadata?: Record<string, unknown>;
}

export interface SetMemberAuthModePayload {
  mode: MemberAuthMode;
  providerId?: string;
}

function toNumber(value: unknown, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeMember(raw: unknown): Member {
  const source = (raw ?? {}) as Record<string, unknown>;
  const firstName = String(source.firstName ?? source.firstname ?? "").trim();
  const lastName = String(source.lastName ?? source.lastname ?? "").trim();
  const fallbackName = String(source.name ?? "").trim();
  const name = (firstName || lastName
    ? `${firstName} ${lastName}`.trim()
    : fallbackName) || "Unknown";

  return {
    id: String(source.id ?? ""),
    userId: String(source.userId ?? source.userID ?? ""),
    name,
    email: source.email ? String(source.email) : undefined,
    phone:
      source.phone !== undefined && source.phone !== null
        ? String(source.phone)
        : source.phoneNumber !== undefined && source.phoneNumber !== null
          ? String(source.phoneNumber)
          : undefined,
    role: String(source.role ?? "ORG_STAFF"),
    joinedAt: String(source.joinedAt ?? source.createdAt ?? ""),
    firstName: firstName || undefined,
    lastName: lastName || undefined,
    status:
      source.status !== undefined && source.status !== null
        ? String(source.status).toLowerCase()
        : undefined,
  };
}

function normalizeMembersResponse(
  payload: unknown,
  fallbackPage: number,
  fallbackLimit: number
): PaginatedResponse<Member> {
  const envelope = (payload ?? {}) as Record<string, unknown>;
  const rootData = envelope.data;

  let rawMembers: unknown[] = [];
  let page = fallbackPage;
  let limit = fallbackLimit;
  let total = 0;
  let totalPages: number | undefined;

  if (Array.isArray(rootData)) {
    rawMembers = rootData;
    const meta = (envelope.meta ?? {}) as Record<string, unknown>;
    page = toNumber(meta.page, fallbackPage);
    limit = toNumber(meta.limit, fallbackLimit);
    total = toNumber(meta.total, rawMembers.length);
    totalPages = toNumber(meta.totalPages, 0) || undefined;
  } else {
    const scoped = (rootData ?? envelope) as Record<string, unknown>;
    if (Array.isArray(scoped.members)) {
      rawMembers = scoped.members;
    } else if (Array.isArray(scoped.data)) {
      rawMembers = scoped.data;
    }
    page = toNumber(scoped.page, fallbackPage);
    limit = toNumber(scoped.limit, fallbackLimit);
    total = toNumber(scoped.total, rawMembers.length);
  }

  const members = rawMembers.map(normalizeMember);
  const safeLimit = limit > 0 ? limit : fallbackLimit;
  const computedTotalPages =
    totalPages ?? Math.max(1, Math.ceil(total / Math.max(1, safeLimit)));

  return {
    data: members,
    meta: {
      page,
      limit: safeLimit,
      total,
      totalPages: computedTotalPages,
    },
  };
}

/**
 * List all orgs the current user belongs to.
 */
export async function getMyOrgs() {
  const { data } = await apiClient.get<{ data: Org[] }>("/api/v1/orgs/me");
  return data;
}

/**
 * Get a single org by ID.
 */
export async function getOrg(id: string) {
  const { data } = await apiClient.get<{ status: boolean; message: string; data: OrgDetail }>(`/api/v1/orgs/${id}`);
  return data.data;
}

/**
 * Update org details.
 */
export async function updateOrg(id: string, payload: UpdateOrgPayload) {
  const { data } = await apiClient.patch<{ status: boolean; message: string; data: OrgDetail }>(
    `/api/v1/orgs/${id}`,
    payload
  );
  return data.data;
}

/**
 * List members of an org (paginated).
 */
export async function getMembers(
  orgId: string,
  page = 1,
  limit = 20
) {
  const { data } = await apiClient.get<unknown>(
    `/api/v1/orgs/${orgId}/members`,
    { params: { page, limit } }
  );
  return normalizeMembersResponse(data, page, limit);
}

function extractEnvelopeData<T>(payload: unknown): T {
  const envelope = (payload ?? {}) as Record<string, unknown>;
  return (envelope.data ?? payload) as T;
}

/**
 * Get organization member authentication settings.
 */
export async function getMemberAuthSettings(orgId: string) {
  const { data } = await apiClient.get<unknown>(`/api/v1/orgs/${orgId}/member-auth`);
  return extractEnvelopeData<MemberAuthSettings>(data);
}

/**
 * Create a member identity provider.
 */
export async function createMemberIdentityProvider(
  orgId: string,
  payload: UpsertMemberIdentityProviderPayload
) {
  const { data } = await apiClient.post<unknown>(
    `/api/v1/orgs/${orgId}/member-auth/idp`,
    payload
  );
  return extractEnvelopeData<MemberIdentityProvider>(data);
}

/**
 * Update a member identity provider.
 */
export async function updateMemberIdentityProvider(
  orgId: string,
  providerId: string,
  payload: Partial<UpsertMemberIdentityProviderPayload>
) {
  const { data } = await apiClient.patch<unknown>(
    `/api/v1/orgs/${orgId}/member-auth/idp/${providerId}`,
    payload
  );
  return extractEnvelopeData<MemberIdentityProvider>(data);
}

/**
 * Validate a member identity provider configuration.
 */
export async function validateMemberIdentityProvider(
  orgId: string,
  providerId: string
) {
  const { data } = await apiClient.post<unknown>(
    `/api/v1/orgs/${orgId}/member-auth/idp/${providerId}/validate`
  );
  return extractEnvelopeData<MemberIdentityProvider>(data);
}

/**
 * Set member authentication mode.
 */
export async function setMemberAuthMode(
  orgId: string,
  payload: SetMemberAuthModePayload
) {
  const { data } = await apiClient.post<unknown>(
    `/api/v1/orgs/${orgId}/member-auth/mode`,
    payload
  );
  return extractEnvelopeData<{ mode: MemberAuthMode; activeIdpId: string | null }>(data);
}

/**
 * Invite a new member to the org.
 */
export async function inviteMember(
  orgId: string,
  payload: InviteMemberPayload
) {
  const { data } = await apiClient.post(
    `/api/v1/orgs/${orgId}/members/invite`,
    payload
  );
  return data;
}

/**
 * Remove a member from the org.
 */
export async function removeMember(orgId: string, userId: string) {
  const { data } = await apiClient.delete(
    `/api/v1/orgs/${orgId}/members/${userId}`
  );
  return data;
}

/**
 * Change a member's role.
 */
export async function changeMemberRole(
  orgId: string,
  userId: string,
  role: string
) {
  const { data } = await apiClient.patch(
    `/api/v1/orgs/${orgId}/members/${userId}/role`,
    { role }
  );
  return data;
}
