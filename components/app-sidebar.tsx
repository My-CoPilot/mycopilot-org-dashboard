"use client";

import * as React from "react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "./ui/sidebar";
import { NavMain } from "./nav-main";
import { sidebarNavdata } from "@/lib/data/navItems.data";
import { NavUser } from "./nav-user";
import { useAuth } from "@/lib/auth/auth-context";
import { OrgSwitcher } from "./org-switcher";
import { ThemeToggle } from "./theme-toggle";
import { useOrg } from "@/providers/org-provider";

export function AppSidebar({
  ...props
}: React.ComponentProps<typeof Sidebar>) {
  const { user } = useAuth();
  const { orgRole } = useOrg();

  const hasRoleAccess = React.useCallback(
    (allowedRoles?: string[]) => {
      if (!allowedRoles || allowedRoles.length === 0) return true;
      if (!orgRole) return true;
      return allowedRoles.includes(orgRole);
    },
    [orgRole]
  );

  const navMainItems = React.useMemo(
    () => sidebarNavdata.navMain.filter((item) => hasRoleAccess(item.allowedRoles)),
    [hasRoleAccess]
  );
  const navSecondaryItems = React.useMemo(
    () => sidebarNavdata.navSecondary.filter((item) => hasRoleAccess(item.allowedRoles)),
    [hasRoleAccess]
  );

  const userName = user?.name || user?.phone || "User";
  const userEmail = user?.email || user?.phone || "";

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <OrgSwitcher />
        <div className="flex items-center justify-end px-2">
          <ThemeToggle />
        </div>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navMainItems} />
        <NavMain items={navSecondaryItems} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser
          user={{
            name: userName,
            email: userEmail,
            avatar: "",
          }}
        />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
