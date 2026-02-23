import {
  LayoutDashboard,
  Users,
  Bus,
  Settings,
  HelpCircle,
} from "lucide-react";

export const sidebarNavdata = {
  user: {
    name: "User",
    email: "",
    avatar: "",
  },
  navMain: [
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: LayoutDashboard,
      allowedRoles: ["ORG_OWNER", "ORG_ADMIN", "ORG_MEMBER"],
    },
    {
      title: "Members",
      url: "/dashboard/members",
      icon: Users,
      allowedRoles: ["ORG_OWNER", "ORG_ADMIN"],
    },
    {
      title: "Trips",
      url: "/dashboard/trips",
      icon: Bus,
      allowedRoles: ["ORG_OWNER", "ORG_ADMIN", "ORG_MEMBER"],
    },
  ],
  navSecondary: [
    {
      title: "Settings",
      url: "/dashboard/settings",
      icon: Settings,
      allowedRoles: ["ORG_OWNER", "ORG_ADMIN"],
    },
    {
      title: "Get Help",
      url: "#",
      icon: HelpCircle,
      allowedRoles: ["ORG_OWNER", "ORG_ADMIN", "ORG_MEMBER"],
    },
  ],
};
