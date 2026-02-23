"use client";

import { useState, useEffect } from "react";
import { getOrgSlugFromHost } from "@/lib/subdomain";

export function useOrgSlug(): string | null {
  const [orgSlug, setOrgSlug] = useState<string | null>(null);

  useEffect(() => {
    const slug = getOrgSlugFromHost(window.location.host);
    setOrgSlug(slug);
  }, []);

  return orgSlug;
}
