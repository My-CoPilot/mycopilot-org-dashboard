"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Users,
  Bus,
  Settings,
  UserPlus,
  Shield,
  ShieldAlert,
  User,
  ArrowRight,
  Loader2,
} from "lucide-react";

import { useAuth } from "@/lib/auth/auth-context";
import { useOrg } from "@/providers/org-provider";
import { getMembers } from "@/lib/api/orgs";
import { getOrgTrips } from "@/lib/api/trips";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function getRoleIcon(role: string) {
  switch (role) {
    case "ORG_OWNER":
      return <ShieldAlert className="size-4 text-purple-600" />;
    case "ORG_ADMIN":
      return <Shield className="size-4 text-blue-600" />;
    default:
      return <User className="size-4 text-gray-500" />;
  }
}

function getRoleLabel(role: string) {
  switch (role) {
    case "ORG_OWNER":
      return "Owner";
    case "ORG_ADMIN":
      return "Admin";
    default:
      return "Member";
  }
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { orgId, orgName, orgRole } = useOrg();

  const { data: membersData, isLoading: membersLoading } = useQuery({
    queryKey: ["members", orgId, 1, 5],
    queryFn: () => getMembers(orgId!, 1, 5),
    enabled: !!orgId,
  });

  const { data: tripsData, isLoading: tripsLoading } = useQuery({
    queryKey: ["trips-overview", orgId],
    queryFn: () => getOrgTrips(1, 1),
    enabled: !!orgId,
  });

  const totalMembers = membersData?.meta?.total ?? 0;
  const totalTrips = tripsData?.meta?.total ?? 0;
  const recentMembers = membersData?.data ?? [];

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
    <div className="space-y-8 p-6">
      {/* Welcome */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Welcome{user?.name ? `, ${user.name}` : ""}
        </h1>
        <p className="text-muted-foreground mt-1">
          Here is an overview of{" "}
          <span className="font-medium text-foreground">{orgName}</span>.
        </p>
      </div>

      {/* Stats cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Members
            </CardTitle>
            <Users className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {membersLoading ? (
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            ) : (
              <div className="text-2xl font-bold">{totalMembers}</div>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              Organization members
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Trips</CardTitle>
            <Bus className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {tripsLoading ? (
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            ) : (
              <div className="text-2xl font-bold">{totalTrips}</div>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              All-time trips
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Your Role</CardTitle>
            {getRoleIcon(orgRole)}
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{getRoleLabel(orgRole)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Current role in {orgName}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Quick actions */}
      <div>
        <h2 className="text-lg font-semibold mb-3">Quick Actions</h2>
        <div className="flex flex-wrap gap-3">
          {(orgRole === "ORG_OWNER" || orgRole === "ORG_ADMIN") && (
            <Button asChild>
              <Link href="/dashboard/members">
                <UserPlus className="mr-2 size-4" />
                Invite Member
              </Link>
            </Button>
          )}
          <Button variant="outline" asChild>
            <Link href="/dashboard/trips">
              <Bus className="mr-2 size-4" />
              View Trips
            </Link>
          </Button>
          {(orgRole === "ORG_OWNER" || orgRole === "ORG_ADMIN") && (
            <Button variant="outline" asChild>
              <Link href="/dashboard/settings">
                <Settings className="mr-2 size-4" />
                Settings
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Recent members */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Members</CardTitle>
            <CardDescription>
              The latest members in your organization.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard/members">
              View all
              <ArrowRight className="ml-2 size-4" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {membersLoading ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
          ) : recentMembers.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              No members yet.
            </p>
          ) : (
            <div className="space-y-3">
              {recentMembers.map((member) => {
                const firstName = (member as Record<string, unknown>)
                  .firstName as string | undefined;
                const lastName = (member as Record<string, unknown>)
                  .lastName as string | undefined;
                const displayName =
                  firstName || lastName
                    ? `${firstName ?? ""} ${lastName ?? ""}`.trim()
                    : member.name || "Unknown";

                return (
                  <div
                    key={member.id}
                    className="flex items-center justify-between rounded-lg border p-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-muted text-sm font-medium">
                        {displayName.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-medium">{displayName}</p>
                        <p className="text-xs text-muted-foreground">
                          {member.email ?? member.phone ?? "No contact info"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className="text-xs">
                        {getRoleLabel(member.role)}
                      </Badge>
                      {member.joinedAt && (
                        <span className="text-xs text-muted-foreground hidden sm:inline">
                          {(() => {
                            try {
                              return format(
                                new Date(member.joinedAt),
                                "MMM d, yyyy"
                              );
                            } catch {
                              return "";
                            }
                          })()}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
