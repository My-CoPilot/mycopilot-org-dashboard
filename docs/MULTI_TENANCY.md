# Multi-Tenancy Architecture

Comprehensive documentation of the organization multi-tenancy system implemented across MyCopilot's four repositories.

> Note: For the latest auth, invitation, reset-password, and member-SSO behavior, use:
> - `mycopilot-org-dashboard/docs/ORG_AUTH_UI_FLOW.md`
> - `my-copilot-backend/docs/org-auth-member-invitation.md`
> - `my_co_pilot_mobile/docs/ORG_INVITATION_DEEPLINKS.md`

---

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Data Model](#data-model)
- [Authentication & Context Switching](#authentication--context-switching)
- [Backend (my-copilot-backend)](#backend-my-copilot-backend)
- [Website (mycopilot-website-ca)](#website-mycopilot-website-ca)
- [Org Dashboard (mycopilot-org-dashboard)](#org-dashboard-mycopilot-org-dashboard)
- [Mobile App (my_co_pilot_mobile)](#mobile-app-my_co_pilot_mobile)
- [Theming & Branding](#theming--branding)
- [Feature Restrictions](#feature-restrictions)
- [API Reference](#api-reference)
- [File Inventory](#file-inventory)
- [QA Scenarios](#qa-scenarios)

---

## Overview

MyCopilot supports **organization multi-tenancy** where users can belong to one or more organizations and switch between them at runtime. Organizations can customize branding (colors, logos), enforce policies (MFA, KYC, member limits), and restrict features for their members.

### Key Concepts

| Concept | Description |
|---------|-------------|
| **Organization** | A tenant entity with its own name, slug, region, theme, and policy |
| **OrganizationUser** | A membership record linking a user to an org with a specific role |
| **OrgRole** | Permission level: `ORG_OWNER`, `ORG_ADMIN`, or `ORG_MEMBER` |
| **Org Context** | JWT-embedded org claims (`id`, `slug`, `role`) that scope all API calls |
| **Public Mode** | Default context when no org is selected; user operates as an individual |

### Design Decisions

- **Shared database, shared schema** — all tenants share the same CockroachDB instance with `organizationId` foreign keys for scoping
- **JWT-based context** — org identity is embedded in the JWT token itself via `/switch-context`, not passed as a header
- **Additive model** — org context layers on top of the existing user identity; users can always return to public mode

---

## Architecture

```
                        +-----------------------+
                        |   CockroachDB/Prisma  |
                        |  Organization         |
                        |  OrganizationUser     |
                        |  OrganizationIdP      |
                        |  OrganizationEmail    |
                        +-----------+-----------+
                                    |
                    +---------------+---------------+
                    |                               |
           +--------+--------+            +---------+---------+
           | application app |            |     trip app      |
           | (NestJS)        |            |     (NestJS)      |
           |                 |            |                   |
           | /api/v1/orgs/*  |            | /api/v1/trip/*    |
           | /api/v1/auth/*  |            | orgContext in JWT  |
           | /api/v1/admin/* |            +-------------------+
           +-+-----+------+-+
             |     |      |
    +--------+  +--+--+  ++----------+
    |Website |  |Dash |  |Mobile App |
    |        |  |board|  |           |
    +--------+  +-----+  +-----------+
```

### Request Flow

1. User authenticates (email+password for dashboard, phone+OTP for mobile)
2. Backend returns a JWT token
3. Client calls `POST /api/v1/auth/switch-context` with `{ type: "ORG", orgId, orgSlug }`
4. Backend validates membership, mints a new JWT with `org: { id, slug, role }` embedded
5. Client stores the new token and uses it for all subsequent API calls
6. Backend guards (`OrgGuard`, `OrgRolesGuard`) enforce org context and role requirements

---

## Data Model

### Prisma Schema (CockroachDB)

```prisma
model Organization {
  id                BigInt               @id @default(autoincrement())
  name              String
  slug              String               @unique
  region            String?
  status            String               @default("ACTIVE")
  contactEmail      String?
  contactPhoneNumber String?
  allowSelfJoin     Boolean              @default(false)
  defaultRole       OrgRole              @default(ORG_MEMBER)
  theme             Json?                // OrgTheme
  policy            Json?                // OrgPolicy
  memberships       OrganizationUser[]
  emailDomains      OrganizationEmailDomain[]
  identityProviders OrganizationIdentityProvider[]
  createdAt         DateTime             @default(now())
  updatedAt         DateTime             @updatedAt
}

model OrganizationUser {
  id              BigInt       @id @default(autoincrement())
  userId          BigInt
  organizationId  BigInt
  role            OrgRole      @default(ORG_MEMBER)
  status          String       @default("ACTIVE")   // ACTIVE | REVOKED
  joinedVia       String       @default("CODE")     // CODE | INVITE
  verifiedAt      DateTime?
  user            User         @relation(...)
  organization    Organization @relation(...)
  createdAt       DateTime     @default(now())
}

enum OrgRole {
  ORG_OWNER
  ORG_ADMIN
  ORG_MEMBER
}
```

### TypeScript Types

```typescript
// libs/common/src/types/OrgConfig.ts
interface OrgTheme {
  logoUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  faviconUrl?: string;
  splashImageUrl?: string;
}

interface OrgPolicy {
  mfaRequired?: boolean;
  kyc?: { requireSelfie?: boolean; requireIdDocument?: boolean };
  disabledFeatures?: string[];
  maxMembersCount?: number;
}
```

---

## Authentication & Context Switching

### Flow Diagram

```
User Login
    |
    v
[JWT without org context]
    |
    v
GET /api/v1/orgs/me  -->  List user's org memberships
    |
    v
POST /api/v1/auth/switch-context
  body: { type: "ORG", orgId: "123", orgSlug: "acme" }
    |
    v
[New JWT with org: { id: "123", slug: "acme", role: "ORG_OWNER" }]
    |
    v
All subsequent API calls carry org context in the token
```

### JWT Payload Structure

```json
{
  "sub": "user-id",
  "phoneNumber": "+1234567890",
  "org": {
    "id": "123",
    "slug": "acme",
    "role": "ORG_OWNER"
  },
  "iat": 1708000000,
  "exp": 1708086400
}
```

When in **public mode**, the `org` claim is absent from the JWT.

### Clearing Context

```
POST /api/v1/auth/switch-context
  body: { type: "PUBLIC" }
    |
    v
[New JWT without org claim]
```

---

## Backend (my-copilot-backend)

### Guards

| Guard | Purpose | Usage |
|-------|---------|-------|
| `OrgGuard` | Ensures `req.user.org.id` exists in the JWT | `@UseGuards(JwtAuthGuard, OrgGuard)` |
| `OrgRolesGuard` | Checks `req.user.org.role` against `@OrgRoles(...)` decorator | `@UseGuards(JwtAuthGuard, OrgGuard, OrgRolesGuard)` |

### Decorator

```typescript
// Usage on a controller method
@UseGuards(JwtAuthGuard, OrgGuard, OrgRolesGuard)
@OrgRoles(OrgRole.ORG_OWNER, OrgRole.ORG_ADMIN)
@Patch('/:id')
async updateOrg(...) { ... }
```

### Organization Service Methods

| Method | Description |
|--------|-------------|
| `createOrg(userId, dto)` | Creates org + makes user the OWNER |
| `getOrg(orgId)` | Get org by ID with member count |
| `getOrgBySlug(slug)` | Get org by slug (public lookup) |
| `updateOrg(orgId, userId, dto)` | Update name, contact, theme, policy (OWNER/ADMIN) |
| `getMyOrgs(userId)` | List all orgs the user belongs to |
| `getOrgConfig(slug)` | Public config endpoint (theme + policy, no auth required) |
| `getMembers(orgId, page, limit)` | Paginated member list with user details |
| `inviteMember(orgId, inviterId, dto)` | Invite by phone or email (checks member limit) |
| `removeMember(orgId, targetUserId, actorId)` | Revoke membership (prevents removing last owner) |
| `changeMemberRole(orgId, targetUserId, actorId, dto)` | Change role (prevents demoting last owner) |
| `joinOrg(orgId, userId)` | Self-join if `allowSelfJoin` is enabled |

### Trip Org Scoping

When a user creates a trip while in org context, the trip controller auto-sets `organizationId` from the JWT:

```typescript
// apps/trip/src/app/trip.controller.ts
@Post()
createTrip(@Body() request: CreateTripDto, @Request() req) {
  if (req.user.org?.id && !request.organizationId) {
    request.organizationId = req.user.org.id;
  }
  return this.tripService.createTrip(request, req.user.phoneNumber, req.user.org);
}
```

The service validates that `request.organizationId` matches the JWT org context to prevent spoofing.

### Org-Scoped Trip Queries

The dashboard fetches trips filtered by org via a dedicated endpoint:

```typescript
// GET /api/v1/trip/org — requires JwtAuthGuard + OrgGuard
// Extracts req.user.org.id and queries trips WHERE organizationId = orgId
```

This avoids exposing the admin `/trip/all` endpoint to org dashboard users.

---

## Website (mycopilot-website-ca)

### Organization Registration

Organizations are onboarded via a public registration form at `/partner-with-us`.

**Flow:**
1. Visitor fills out: org name, slug (auto-generated from name), admin contact details, region
2. Form validates via Yup schema
3. Submits to `POST /api/v1/orgs/register` via API call
4. Backend creates/updates admin user, creates org + OWNER membership
5. Backend sends onboarding email with login email, temporary/default credentials (when provisioned), and password setup link
6. On success, website shows confirmation

**i18n:** All form labels and messages are translated across 4 locales (`en`, `en-ca`, `en-ng`, `fr-ca`).

**Files:**
- `src/components/forms/OrgRegistrationForm/index.tsx` — Formik form component
- `src/components/forms/OrgRegistrationForm/schema.ts` — Yup validation
- `src/services/org.service.ts` — Client API helper for registration call
- `src/app/[locale]/partner-with-us/page.tsx` — Route page

---

## Org Dashboard (mycopilot-org-dashboard)

### Tech Stack

- Next.js 16 (App Router, Turbopack)
- shadcn/ui + Tailwind CSS
- React Hook Form + Zod
- TanStack React Query + React Table
- Sonner toasts
- Axios API client

### Tenant-Resolved Subdomain Architecture

The dashboard uses **subdomain-based tenant resolution**: each organization is accessed at `{orgSlug}.org.mycopilot.ca` (production) or `{orgSlug}.localhost:3011` (dev).

- `lib/subdomain.ts` — `getOrgSlugFromHost(host)` parses the orgSlug from the hostname
- `hooks/use-org-slug.ts` — `useOrgSlug()` client-side hook wrapping the above
- Root domain is configured via `NEXT_PUBLIC_ROOT_DOMAIN` env var (default: `org.mycopilot.ca`)

### Authentication Flow

```
User visits {orgSlug}.org.mycopilot.ca/login
    |
    v
useOrgSlug() detects orgSlug from subdomain
    |
    v
POST /api/v1/auth/org-login  { email, password, orgSlug }
    |
    v
Backend validates credentials + org membership (ORG_OWNER/ORG_ADMIN)
    |
    v
Returns org-scoped JWT directly (no separate switch-context step)
    |
    v
Store token in cookie → redirect to /dashboard

---

User visits bare domain (no subdomain) /login
    |
    v
useOrgSlug() returns null → shows OrgLookupForm
    |
    v
User enters org code → redirected to {orgCode}.org.mycopilot.ca/login
```

### Password Reset Flow

```
/forgot-password → enter email → POST /api/v1/auth/request-password-reset
    |
    v
Backend emails reset link: {DASHBOARD_URL}/reset-password?token={token}
    |
    v
/reset-password?token=... → new password + confirm → POST /api/v1/auth/reset-password
    |
    v
Success → redirect to /login
```

### Route Structure

| Route | Access | Description |
|-------|--------|-------------|
| `/login` | Public | Org lookup (no subdomain) or email+password login (with subdomain) |
| `/forgot-password` | Public | Password reset request |
| `/reset-password` | Public | Password reset form (requires `?token=` param) |
| `/dashboard` | Auth + Org | Overview with stats and quick actions |
| `/dashboard/members` | Auth + Org | Member list, invite, remove, role management |
| `/dashboard/trips` | Auth + Org | Organization trips table |
| `/dashboard/settings` | Auth + Org (OWNER/ADMIN) | General, appearance, policy settings |

### Proxy (Auth Middleware)

`proxy.ts` intercepts all requests:
- Unauthenticated users accessing `/dashboard/*` are redirected to `/login`
- Authenticated users visiting `/login` are redirected to `/dashboard`
- `/login`, `/forgot-password`, `/reset-password`, and `/api` are public paths

### Reusable Components

**`AppButton`** (`components/shared/app-button.tsx`):
```tsx
<AppButton loading={isPending} icon={<Plus />} variant="outline" size="sm">
  Add Member
</AppButton>
```
- `loading` — auto-shows spinner, disables button
- `icon` — left icon slot
- All shadcn Button variants/sizes supported

**`AppSelect`** (`components/shared/app-select.tsx`):
```tsx
<AppSelect
  options={[
    { value: "ORG_MEMBER", label: "Member" },
    { value: "ORG_ADMIN", label: "Admin" },
  ]}
  value={role}
  onValueChange={setRole}
  placeholder="Select a role"
/>
```

**`DataTable`** (`components/shared/data-table.tsx`):
Generic TanStack React Table wrapper with sorting, search, and pagination.

### Provider Hierarchy

```
ThemeProvider (next-themes)
  └─ QueryProvider (React Query)
       └─ AuthProvider (JWT decode, login/logout/switchOrg)
            └─ OrgProvider (orgId, orgName, orgSlug, orgRole)
                 └─ App content
```

---

## Mobile App (my_co_pilot_mobile)

### Provider Hierarchy

```
Provider (Redux store)
  └─ BackendClientProvider
       └─ OrgContextProvider
            └─ OrgThemeProvider
                 └─ ThemeColorProvider
                      └─ PaperProvider
                           └─ App content
```

### OrgContextProvider

Located at `providers/OrgContextProvider.tsx`. Manages org state for the mobile app:

- **On mount**: Fetches org memberships via `client.getMyOrgs()`
- **Auto-restore**: Reads persisted `mcp_currentOrgId` from AsyncStorage and re-switches context
- **switchOrg(orgId)**: Calls backend, swaps JWT token, updates Redux, persists selection, clears cache
- **clearOrgContext()**: Switches to PUBLIC mode, clears persisted selection

### OrgThemeProvider

Located at `providers/OrgThemeProvider.tsx`. Provides org-specific branding and policy:

```typescript
const { primaryColor, secondaryColor, accentColor, logoUrl, policy, isFeatureDisabled } = useOrgTheme();
```

- Falls back to default `customTheme` values (`#3FA9F5`) when not in org mode
- Fetches full config via `getOrgConfig(slug)` for theme + policy
- Dual source: tries config endpoint first, falls back to membership theme data

### ThemeColorProvider & Semantic Palette

Located at `providers/ThemeColorProvider.tsx`. Bridges `OrgThemeProvider` colors into a full semantic color palette used by all components:

```typescript
const colors = useThemeColors();
// colors.primary, colors.textSecondary, colors.statusError, etc.
```

The palette is defined in `styles/colors.ts` as the `AppColorPalette` interface (~37 semantic tokens). `buildPalette(overrides?)` auto-derives opacity variants from the org's primary/secondary/accent colors via `hexToRgba()`.

**Cold-start caching**: To avoid a flash of default colors on app restart, the provider caches the last-known palette overrides in AsyncStorage (`mcp_cachedThemeOverrides`) and applies them immediately while the live org context restores asynchronously.

**Migration note**: All components and screens now use `useThemeColors()` for colors instead of importing `customTheme` directly. Static styles in `StyleSheet.create()` handle structural properties only (padding, flex, border-radius); all color values are applied as inline/memoized styles driven by the hook.

### OrgSwitcher

Located at `components/OrgSwitcher.tsx`. A `@gorhom/bottom-sheet` component that:
- Shows "Public Profile" option with checkmark when active
- Lists all org memberships with name and role badge
- Triggers `switchOrg()` or `clearOrgContext()` on selection
- Entry point: "Organization" row in Account screen (hidden when user has no orgs)

### FeatureGate

Located at `components/FeatureGate.tsx`. Declarative feature restriction:

```tsx
<FeatureGate feature="wallet" fallback={null}>
  <WalletScreen />
</FeatureGate>
```

Currently gated features:

| Feature Key | Where Applied | Effect When Disabled |
|-------------|---------------|----------------------|
| `wallet` | Account screen | Wallet option hidden |
| `referrals` | Account screen | Referral option hidden |
| `package_delivery` | BookTripScreen | Delivery mode hidden, only trip booking shown |

### Screens Modified for Org Theming

All components and screens now use semantic color tokens via `useThemeColors()`. Key org-visible surfaces:

| Screen | Changes |
|--------|---------|
| Home screen | Org logo in header (beside location state), region picker, notification bell use themed colors |
| Account screen | Org logo as Organization row icon, Edit button, list item borders, wallet/referral gated; driver mode toggle hidden in org mode |
| InstantRideLocationScreen | "Request Ride" and "Got it" buttons use `primaryColor` |
| BookTripScreen | "Book Trip" button uses `primaryColor`; delivery toggle gated |
| Main navigator | Splash screen shows org `logoUrl` when in org mode |
| All other screens/components | Migrated from static `customTheme` to `useThemeColors()` (~150 files) |

### Token Security

`utils/storeUtils.ts` stores JWT tokens in `expo-secure-store` on both iOS and Android. Previously iOS used AsyncStorage (insecure) — this was fixed as part of M5.

On explicit logout, `clearPersistedOrgData()` clears `mcp_currentOrgId` and `mcp_cachedThemeOverrides` from AsyncStorage. This is intentionally separate from `deleteToken()` (which is called from 16+ places including token refresh and auth error handlers) to avoid wiping org theme during non-logout token operations.

---

## Theming & Branding

### Theme Properties

| Property | Type | Default | Usage |
|----------|------|---------|-------|
| `primaryColor` | hex string | `#3FA9F5` | CTA buttons, active states, borders |
| `secondaryColor` | hex string | — | Secondary UI elements |
| `accentColor` | hex string | — | Highlights, badges |
| `logoUrl` | URL string | — | Splash screen, sidebar header |
| `faviconUrl` | URL string | — | Browser tab icon (dashboard) |
| `splashImageUrl` | URL string | — | App splash/loading screen |

### How Theme Flows

```
Backend: Organization.theme (JSON column)
    |
    +---> GET /api/v1/orgs/config/:slug (public, no auth)
    |         Used by: mobile OrgThemeProvider, dashboard pre-login branding
    |
    +---> Embedded in JWT org context after switch-context
    |         Used by: dashboard OrgProvider
    |
    +---> PATCH /api/v1/orgs/:id { theme: {...} }
    |         Used by: dashboard settings/appearance form
    |
    +---> Mobile cold-start cache (AsyncStorage)
              mcp_cachedThemeOverrides → ThemeColorProvider reads on mount
              Avoids flash of default colors while OrgContextProvider
              restores org context asynchronously
```

---

## Feature Restrictions

Organizations can disable features for their members via the `policy.disabledFeatures` array.

### Setting Restrictions (Dashboard)

Settings > Policy tab > "Disabled features" textarea. Enter comma-separated feature keys:

```
wallet, referrals, package_delivery
```

### Enforcing Restrictions (Mobile)

The `OrgThemeProvider` exposes `isFeatureDisabled(featureName)`:

```typescript
// Declarative (JSX)
<FeatureGate feature="wallet">
  <WalletOption />
</FeatureGate>

// Imperative (array filtering)
const options = [
  ...(!isFeatureDisabled('wallet') ? [walletItem] : []),
  ...(!isFeatureDisabled('referrals') ? [referralItem] : []),
];
```

### Available Policy Controls

| Policy | Type | Description |
|--------|------|-------------|
| `mfaRequired` | boolean | Require MFA for all org members |
| `kyc.requireSelfie` | boolean | Require selfie during KYC |
| `kyc.requireIdDocument` | boolean | Require government ID during KYC |
| `maxMembersCount` | number | Cap on active members (0 = unlimited) |
| `disabledFeatures` | string[] | Feature keys to disable for members |

---

## API Reference

### Organization Endpoints

| Method | Path | Auth | Roles | Description |
|--------|------|------|-------|-------------|
| `POST` | `/api/v1/orgs/register` | None | — | Public website registration (creates org + OWNER membership from admin contact) |
| `POST` | `/api/v1/orgs` | JWT | Any | Create organization (authenticated creator becomes OWNER) |
| `GET` | `/api/v1/orgs/me` | JWT | Any | List user's org memberships |
| `GET` | `/api/v1/orgs/config/:slug` | None | — | Public org config (theme + policy) |
| `GET` | `/api/v1/orgs/by-slug/:slug` | None | — | Public org lookup by slug |
| `GET` | `/api/v1/orgs/:id` | JWT + Org | Any | Get org details |
| `PATCH` | `/api/v1/orgs/:id` | JWT + Org | OWNER, ADMIN | Update org |
| `POST` | `/api/v1/orgs/:id/join` | JWT | Any | Self-join (if enabled) |
| `GET` | `/api/v1/orgs/:id/members?page=1&limit=20` | JWT + Org | Any | List members (paginated) |
| `POST` | `/api/v1/orgs/:id/members/invite` | JWT + Org | OWNER, ADMIN | Invite member |
| `DELETE` | `/api/v1/orgs/:id/members/:userId` | JWT + Org | OWNER, ADMIN | Remove member |
| `PATCH` | `/api/v1/orgs/:id/members/:userId/role` | JWT + Org | OWNER | Change member role |

### Auth Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/v1/auth/org-login` | None | Dashboard login (email + password + optional orgSlug) |
| `POST` | `/api/v1/auth/request-password-reset` | None | Request password reset email |
| `POST` | `/api/v1/auth/reset-password` | None | Reset password with token |
| `POST` | `/api/v1/auth/switch-context` | JWT | Switch between ORG and PUBLIC context |

### Registration Email Link Configuration

Use environment variables (backend) so onboarding email links are configurable per environment:

- `ORG_DASHBOARD_LOGIN_URL_TEMPLATE` — Supports `{slug}` (example: `https://{slug}.org.mycopilot.ca/login`)
- `ORG_PASSWORD_SETUP_URL_TEMPLATE` — Supports `{token}` and `{slug}` (example: `https://org.mycopilot.ca/reset-password?token={token}`)
- `DASHBOARD_URL` — Fallback base URL when templates are not provided
- Optional branding/sender fields:
  - `ORG_EMAIL_BRAND_NAME`
  - `ORG_EMAIL_SENDER_NAME`
  - `ORG_EMAIL_SENDER_EMAIL`
  - `ORG_EMAIL_LOGO_URL`
  - `ORG_SUPPORT_URL`
  - `ORG_SUPPORT_EMAIL`

### Trip Endpoints (Org-Scoped)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/v1/trip/org` | JWT + Org | List trips for the current org (paginated) |

### Request/Response Examples

**Switch to org context:**
```http
POST /api/v1/auth/switch-context
Authorization: Bearer <token>
Content-Type: application/json

{ "type": "ORG", "orgId": "123", "orgSlug": "acme" }
```
```json
{ "status": true, "message": "Context switched", "token": "<new-jwt-with-org>" }
```

**Invite member:**
```http
POST /api/v1/orgs/123/members/invite
Authorization: Bearer <token-with-org-context>
Content-Type: application/json

{ "email": "jane@example.com", "role": "ORG_ADMIN" }
```
```json
{ "status": true, "message": "Member invited successfully", "data": { "id": "456", "userId": "789", "role": "ORG_ADMIN" } }
```

**Update org theme:**
```http
PATCH /api/v1/orgs/123
Authorization: Bearer <token-with-org-context>
Content-Type: application/json

{
  "theme": {
    "primaryColor": "#FF6B35",
    "logoUrl": "https://cdn.example.com/acme-logo.png"
  },
  "policy": {
    "disabledFeatures": ["wallet", "referrals"],
    "maxMembersCount": 50
  }
}
```

---

## File Inventory

### Backend (my-copilot-backend)

| File | Purpose |
|------|---------|
| `apps/application/src/modules/Global/organization/organization.controller.ts` | 13 REST endpoints for org CRUD + member management |
| `apps/application/src/modules/Global/organization/organization.service.ts` | Business logic: create, update, invite, remove, join, role changes |
| `apps/application/src/modules/Global/organization/organization.module.ts` | NestJS module wiring controller, service, and PrismaModule |
| `apps/application/src/modules/Global/organization/organization.interface.ts` | IOrganizationService interface + ORG_SERVICE token |
| `apps/application/src/modules/Global/organization/dtos/createOrg.dto.ts` | Validation: name, slug, region |
| `apps/application/src/modules/Global/organization/dtos/registerOrg.dto.ts` | Validation: public signup payload (org + admin contact fields) |
| `apps/application/src/modules/Global/organization/dtos/updateOrg.dto.ts` | Validation: name, contact, theme, policy |
| `apps/application/src/modules/Global/organization/dtos/inviteMember.dto.ts` | Validation: phone/email, role |
| `apps/application/src/modules/Global/organization/dtos/changeMemberRole.dto.ts` | Validation: role enum |
| `apps/application/src/modules/Global/authentication/authentication.controller.ts` | Exposes `/org-login`, `/request-password-reset`, `/reset-password`, `/switch-context` |
| `apps/application/src/modules/Global/authentication/authentication.service.ts` | orgLogin(), requestPasswordReset(), resetPassword(), switchCtx() |
| `apps/application/src/modules/Global/authentication/dtos/switchContext.dto.ts` | Validation: type, orgId, orgSlug |
| `apps/application/src/modules/Global/authentication/dtos/orgLogin.dto.ts` | Validation: email, password, orgSlug |
| `apps/application/src/modules/Global/authentication/dtos/requestPasswordReset.dto.ts` | Validation: email |
| `apps/application/src/modules/Global/authentication/dtos/resetPassword.dto.ts` | Validation: token, newPassword |
| `libs/common/src/guards/org.guard.ts` | Ensures JWT has org context |
| `libs/common/src/guards/orgRoles.guard.ts` | Enforces org role requirements |
| `libs/common/src/decorators/roles.decorator.ts` | @OrgRoles() decorator |
| `libs/common/src/types/OrgConfig.ts` | OrgTheme, OrgPolicy, OrgConfigResponse interfaces |
| `libs/common/src/strategies/jwt.strategy.ts` | JWT validation (ignoreExpiration fixed to false) |
| `libs/common/src/guards/ws-jwt.guard.ts` | WebSocket org context propagation |
| `apps/trip/src/app/trip.controller.ts` | Auto-sets organizationId from JWT on trip creation; `GET /trip/org` for org-scoped queries |
| `apps/trip/src/app/trip.service.ts` | Validates org context matches trip organizationId; getOrgTrips() |
| `apps/trip/src/app/trip.inteface.ts` | ITripService interface including getOrgTrips() |

### Website (mycopilot-website-ca)

| File | Purpose |
|------|---------|
| `src/services/org.service.ts` | Client API helper for org registration |
| `src/components/forms/OrgRegistrationForm/index.tsx` | Formik form: org name, slug, admin details |
| `src/components/forms/OrgRegistrationForm/schema.ts` | Yup validation schema |
| `src/app/[locale]/partner-with-us/page.tsx` | Registration route page |
| `messages/{en,en-ca,en-ng,fr-ca}.json` | i18n strings for orgRegistration |

### Dashboard (mycopilot-org-dashboard)

| File | Purpose |
|------|---------|
| `proxy.ts` | Auth middleware: redirect unauthenticated to /login |
| `lib/api/client.ts` | Axios instance with token interceptor |
| `lib/api/auth.ts` | login(), resetPassword(), requestPasswordReset(), switchContext() |
| `lib/api/orgs.ts` | getMyOrgs(), getOrg(), updateOrg(), getMembers(), inviteMember(), removeMember(), changeMemberRole() |
| `lib/api/trips.ts` | getOrgTrips() — calls `/api/v1/trip/org` |
| `lib/auth/auth-context.tsx` | AuthUser, AuthOrg types + useAuth() hook |
| `lib/auth/token.ts` | Cookie helpers + JWT decode |
| `lib/subdomain.ts` | getOrgSlugFromHost() — parses orgSlug from subdomain |
| `hooks/use-org-slug.ts` | useOrgSlug() — client-side hook for subdomain parsing |
| `providers/auth-provider.tsx` | Auth state hydration, login/logout/switchOrg |
| `providers/org-provider.tsx` | OrgProvider with orgId, orgName, orgSlug, orgRole |
| `providers/query-provider.tsx` | React Query provider |
| `providers/theme-provider.tsx` | next-themes wrapper |
| `components/shared/app-button.tsx` | Reusable button with loading/icon props |
| `components/shared/app-select.tsx` | Reusable select with options array prop |
| `components/shared/data-table.tsx` | Generic TanStack table with sort/search/pagination |
| `components/org-switcher.tsx` | Sidebar org switcher with subdomain redirect |
| `components/forms/login-form.tsx` | Email + password login form (requires orgSlug) |
| `components/forms/org-lookup-form.tsx` | Org code entry form for bare-domain visitors |
| `components/forms/forgot-password-form.tsx` | Password reset request form |
| `components/forms/reset-password-form.tsx` | Password reset form (token-based) |
| `app/(auth)/login/page.tsx` | Login page: org lookup or login form based on subdomain |
| `app/(auth)/forgot-password/page.tsx` | Forgot password page with logo |
| `app/(auth)/reset-password/page.tsx` | Reset password page with token validation |
| `app/(dashboard)/dashboard/page.tsx` | Overview: stats cards, quick actions, recent members |
| `app/(dashboard)/dashboard/members/page.tsx` | Member list with invite/remove/role actions |
| `app/(dashboard)/dashboard/members/columns.tsx` | Member table column definitions |
| `app/(dashboard)/dashboard/members/invite-member-dialog.tsx` | Invite dialog with phone/email/role |
| `app/(dashboard)/dashboard/members/change-role-dialog.tsx` | Role change dialog |
| `app/(dashboard)/dashboard/trips/page.tsx` | Org trips table |
| `app/(dashboard)/dashboard/trips/columns.tsx` | Trip table column definitions |
| `app/(dashboard)/dashboard/settings/page.tsx` | Settings tabs: general, appearance, policy |
| `app/(dashboard)/dashboard/settings/general-form.tsx` | Org name, contact info form |
| `app/(dashboard)/dashboard/settings/appearance-form.tsx` | Theme colors, logo URLs form |
| `app/(dashboard)/dashboard/settings/policy-form.tsx` | MFA, KYC, member limit, disabled features form |

### Mobile (my_co_pilot_mobile)

| File | Purpose |
|------|---------|
| `providers/OrgContextProvider.tsx` | Org membership state, switchOrg(), clearOrgContext() |
| `providers/OrgThemeProvider.tsx` | Org branding, policy, isFeatureDisabled(), raw color values |
| `providers/ThemeColorProvider.tsx` | Semantic palette context, cold-start cache, useThemeColors() hook |
| `styles/colors.ts` | AppColorPalette interface, buildPalette(), defaultColors, hexToRgba() |
| `styles/useGlobalStyles.ts` | Hook replacement for static global.ts with themed colors |
| `components/OrgSwitcher.tsx` | BottomSheet org picker |
| `components/FeatureGate.tsx` | Declarative feature restriction component |
| `redux/slices/authSlice.ts` | setOrgContext, setOrgMemberships, clearOrgContext reducers |
| `services/BackendClient/types/Organization.ts` | OrgMembership, OrgTheme, OrgPolicy, OrgConfigResponse |
| `services/BackendClient/clients/backendClient.ts` | getMyOrgs(), switchOrgContext(), getOrgConfig() |
| `services/BackendClient/interfaces/backendClient.interface.ts` | Interface for org methods |
| `services/BackendClient/clients/masterService.ts` | MasterService delegation for org methods |
| `utils/storeUtils.ts` | SecureStore token storage + clearPersistedOrgData() for logout |
| `screens_new/account/account.screen.tsx` | Org switcher entry point, org logo, feature gating |
| `screens_new/home/home.screen.tsx` | Org logo in header, themed colors |
| `screens_new/main/instant/InstantRideLocationScreen.tsx` | Org primary color on CTA buttons |
| `screens_new/main/bookTrip.screen.tsx` | Org primary color + package_delivery gate |
| `navigators/Main.tsx` | Org logo on splash screen |

---

## QA Scenarios

### Backend

1. **Public org signup** — `POST /api/v1/orgs/register` with org/admin fields, verify org is created and admin is OWNER
2. **Create org (authenticated)** — `POST /api/v1/orgs` with name + slug, verify caller becomes OWNER
3. **Duplicate slug** — Attempt creating org with existing slug, expect 409
4. **Switch context** — Switch to ORG, verify new JWT has org claims
5. **Switch to PUBLIC** — Clear org context, verify JWT lacks org claims
6. **Invite member** — Invite by email, verify membership created with correct role
7. **Member limit** — Set `maxMembersCount`, invite beyond limit, expect 400
8. **Remove last owner** — Attempt removing only OWNER, expect 400
9. **Self-join** — Enable `allowSelfJoin`, join as new user, verify membership
10. **Trip org scoping** — Create trip in org context, verify `organizationId` is set
11. **Org mismatch** — Create trip with wrong `organizationId`, expect 400

### Dashboard

1. **Bare domain login** — Visit `/login` without subdomain → see "Find your organization" form → enter org code → redirected to `{code}.org.mycopilot.ca/login`
2. **Subdomain login** — Visit `{slug}.org.mycopilot.ca/login` → see email+password form → login → redirected to `/dashboard`
3. **Auth redirect** — Access `/dashboard` without token → redirected to `/login`
4. **Password reset** — `/forgot-password` → submit email → receive email → `/reset-password?token=...` → set new password → redirected to `/login`
5. **Members CRUD** — Invite, change role, remove member; verify toast feedback
6. **Settings save** — Update org name, theme colors, policy toggles; verify persistence
7. **Role-based UI** — ORG_MEMBER cannot see Settings tab; OWNER can change roles
8. **Org switcher** — Sidebar dropdown shows all orgs with role badges → click different org → redirected to new subdomain
9. **Org trips** — `/dashboard/trips` shows only trips scoped to current org

### Mobile

1. **Org switcher** — Account > Organization > select org > verify all screen colors change (semantic tokens)
2. **Public mode** — Tap "Public Profile" > verify default blue theme restores across all screens
3. **Feature gates** — Disable `wallet` in policy > verify wallet option hidden; disable `referrals` > verify referral hidden
4. **Cold-start persistence** — Switch org > kill app > reopen > verify org theme restores instantly (no flash of blue)
5. **Logout cleanup** — Log out > log in as non-org user > verify default theme (no stale org colors)
6. **Token refresh preserves theme** — While in org mode, trigger token refresh > verify org theme persists (clearPersistedOrgData is NOT called)
7. **No orgs** — User with 0 memberships > Organization row hidden in Account screen
8. **Org logo** — Switch to org with logo > verify logo in home screen header and account Organization row
9. **Driver toggle hidden in org mode** — Switch to org > Account screen > verify driver mode toggle hidden

---

## Pending / Future Work

- **Email domain verification** — `OrganizationEmailDomain` model exists but auto-join by email domain is not yet wired
- **SSO/Identity Providers** — `OrganizationIdentityProvider` model exists but SAML/OIDC integration is not implemented
- **Org branding on login page** — A public endpoint `GET /api/v1/orgs/config/:slug` exists; the login page could fetch and display the org logo/name when on an org subdomain
- **Audit log** — Track member invites, removals, role changes, and settings updates per org
