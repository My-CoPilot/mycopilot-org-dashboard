const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "org.mycopilot.ca";
const RESERVED_SUBDOMAINS = (
  process.env.NEXT_PUBLIC_RESERVED_SUBDOMAINS || "www,dashboard,app,admin"
)
  .split(",")
  .map((entry) => entry.trim().toLowerCase())
  .filter(Boolean);

/**
 * Extract the org slug from a hostname like `{orgSlug}.<root-domain>`
 * or `{orgSlug}.localhost` for dev. Returns null for generic/reserved subdomains.
 */
export function getOrgSlugFromHost(host: string): string | null {
  // Strip port if present
  const hostname = host.split(":")[0];

  // Dev: handle {slug}.localhost
  if (hostname.endsWith(".localhost")) {
    const slug = hostname.replace(".localhost", "");
    if (slug && !RESERVED_SUBDOMAINS.includes(slug)) return slug;
    return null;
  }

  // Production: handle {slug}.mycopilotorg.ca
  if (hostname.endsWith(`.${ROOT_DOMAIN}`)) {
    const slug = hostname.replace(`.${ROOT_DOMAIN}`, "");
    if (slug && !RESERVED_SUBDOMAINS.includes(slug)) return slug;
    return null;
  }

  return null;
}
