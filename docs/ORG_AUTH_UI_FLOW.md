# Org Auth UI Flow (Login, Forgot Password, Reset Password, Member Auth)

Last updated: 2026-02-23

This is the current UI and API contract for org dashboard authentication flows.

## Scope

Applies to:

- `app/(auth)/login`
- `app/(auth)/forgot-password`
- `app/(auth)/reset-password`
- `app/(dashboard)/dashboard/settings` member auth section

State management for these auth screens uses Zustand:

- `stores/login-store.ts`
- `stores/forgot-password-store.ts`
- `stores/reset-password-store.ts`

## Tenancy Entry Points

Supported entry points:

1. Tenant entry:
   - `https://{orgSlug}.org.mycopilot.ca/login`
2. Generic entry:
   - `https://org.mycopilot.ca/login` (or local equivalent)

Generic entry behavior:

- Prompts for organization code or domain only.
- Calls `POST /api/v1/orgs/resolve`.
- Redirects to tenant login URL for resolved slug.

Tenant login URL generation:

- Prefer `NEXT_PUBLIC_TENANT_LOGIN_URL_TEMPLATE` when defined.
- Fallback to host-based construction using `NEXT_PUBLIC_ROOT_DOMAIN`.

## Login Flow

Primary component: `components/auth/tenant-login-shell.tsx`

1. Resolve tenant (from subdomain or resolve form).
2. Fetch branding/auth config:
   - `GET /api/v1/orgs/by-slug/:slug`
   - `GET /api/v1/orgs/config/:slug`
3. Render auth method options based on `tenant.auth`:
   - `passwordEnabled`
   - `ssoEnabled`
   - `ssoProviders[]`
4. For email login:
   - `POST /api/v1/auth/org-login`
5. Persist JWT (`setAuthToken`) and redirect to callback URL.

If resolve endpoint is unavailable (example: `404`), frontend falls back to local slug heuristics and still attempts `getTenantBySlug`.

## Login Error Mapping

UI maps backend messages into explicit UX states:

- `INVALID_CREDENTIALS`
- `WRONG_ORG`
- `USER_NOT_IN_ORG`
- `SSO_REQUIRED`
- `EMAIL_NOT_VERIFIED`
- `PASSWORD_RESET_REQUIRED`
- `ACCOUNT_DISABLED`
- `ACCOUNT_LOCKED`
- `ROLE_RESTRICTED`
- `UNKNOWN`

This mapping is implemented in `parseAuthError` in `tenant-login-shell.tsx`.

## Forgot Password Flow

Primary component: `components/auth/tenant-forgot-password-shell.tsx`

Flow:

1. Resolve tenant (subdomain or first-step resolve).
2. Submit email to:
   - `POST /api/v1/auth/request-password-reset`
3. Always show non-enumerating success message:
   - "If an account exists..."
4. Show resend controls with cooldown timer.
5. Handle rate limits and offline/email-failure states.

State machine (`stores/forgot-password-store.ts`):

- Tenant state: `unresolved | loading | resolved | error`
- Request state: `idle | submitting | submitted | error`
- Cooldown/rate limit persisted in store during session

Supported response metadata:

- `retryAfterSeconds`
- `expiresInMinutes`
- `resendCooldownSeconds`

Configurable client defaults:

- `NEXT_PUBLIC_PASSWORD_RESET_EXPIRY_MINUTES`
- `NEXT_PUBLIC_FORGOT_PASSWORD_RESEND_COOLDOWN_SECONDS`

## Reset Password Flow

Primary component: `components/auth/tenant-reset-password-shell.tsx`

Flow:

1. Read `token` from query string.
2. Verify token:
   - `POST /api/v1/auth/reset-password/verify`
3. Show policy-aware form (`ResetPasswordPolicyForm`) only when token is valid.
4. Submit new password:
   - `POST /api/v1/auth/reset-password`
5. Show success state and sign-in CTA.

State machine (`stores/reset-password-store.ts`):

- Token state: `idle | verifying | valid | invalid | rate_limited | error`
- Reset state: `idle | submitting | success | error`

Server-provided password context is used in UI:

- `passwordPolicy` (`minLength`, `categoriesRequired`)
- `personalTerms` (for client-side disallow checks)
- `org` branding payload

## Member Auth (Password/SSO) in Settings

Frontend API layer:

- `lib/api/orgs.ts`

Endpoints:

- `GET /api/v1/orgs/:id/member-auth`
- `POST /api/v1/orgs/:id/member-auth/idp`
- `PATCH /api/v1/orgs/:id/member-auth/idp/:providerId`
- `POST /api/v1/orgs/:id/member-auth/idp/:providerId/validate`
- `POST /api/v1/orgs/:id/member-auth/mode`

Supported modes:

- `PASSWORD_ONLY`
- `SSO_OPTIONAL`
- `SSO_REQUIRED`

Important:

- Client secret is never returned by backend.
- UI uses:
  - `hasClientSecret`
  - `clientSecretLastRotatedAt`
  - `isValidated`

## Security and UX Guarantees

- No tenant theme flash: skeleton is shown while tenant bundle loads.
- Generic login does not expose organization internals.
- Forgot-password success remains uniform to prevent account enumeration.
- Reset token verification happens before form submit.
- Role-restricted/non-member/wrong-org cases are surfaced with targeted messages.

## Required Environment Variables (Dashboard)

```env
NEXT_PUBLIC_API_URL=https://api.mycopilot.ca
NEXT_PUBLIC_ROOT_DOMAIN=org.mycopilot.ca
NEXT_PUBLIC_TENANT_LOGIN_URL_TEMPLATE=https://{slug}.org.mycopilot.ca/login
NEXT_PUBLIC_PASSWORD_RESET_EXPIRY_MINUTES=60
NEXT_PUBLIC_FORGOT_PASSWORD_RESEND_COOLDOWN_SECONDS=45
```

## Backend Dependencies

This UI contract depends on:

- `my-copilot-backend/docs/org-auth-member-invitation.md`

That document is the canonical backend reference for:

- org resolve/invitation APIs
- IdP validation rules
- invitation OneLink template and email sender configuration
- CORS wildcard behavior for tenant subdomains
