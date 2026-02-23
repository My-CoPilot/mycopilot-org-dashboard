"use client";

import { Building2, Check, ChevronsUpDown } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { getMyOrgs, type Org } from "@/lib/api/orgs";
import { useOrg } from "@/providers/org-provider";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "org.mycopilot.ca";

function formatRole(role: string): string {
  return role.replace("ORG_", "").charAt(0) + role.replace("ORG_", "").slice(1).toLowerCase();
}

export function OrgSwitcher() {
  const { isMobile } = useSidebar();
  const { orgSlug, orgName } = useOrg();

  const { data: orgsData } = useQuery({
    queryKey: ["my-orgs"],
    queryFn: () => getMyOrgs(),
  });

  const orgs: Org[] = orgsData?.data ?? [];

  function handleOrgSelect(org: Org) {
    if (org.slug === orgSlug) return;
    const protocol = window.location.protocol;
    const port = window.location.port ? `:${window.location.port}` : "";
    window.location.href = `${protocol}//${org.slug}.${ROOT_DOMAIN}${port}/dashboard`;
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Building2 className="size-5!" />
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">
                  {orgName || "My Organization"}
                </span>
              </div>
              <ChevronsUpDown className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="start"
            sideOffset={4}
          >
            <DropdownMenuLabel>Organizations</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {orgs.map((org) => (
              <DropdownMenuItem
                key={org.id}
                onClick={() => handleOrgSelect(org)}
                className="flex items-center gap-2"
              >
                <Building2 className="size-4 shrink-0" />
                <span className="flex-1 truncate">{org.name}</span>
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                  {formatRole(org.role)}
                </Badge>
                {org.slug === orgSlug && (
                  <Check className="size-4 shrink-0" />
                )}
              </DropdownMenuItem>
            ))}
            {orgs.length === 0 && (
              <DropdownMenuItem disabled>No organizations</DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
