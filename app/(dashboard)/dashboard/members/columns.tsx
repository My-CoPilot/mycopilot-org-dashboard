"use client";

import { type ColumnDef } from "@tanstack/react-table";
import { format } from "date-fns";
import { ArrowUpDown, MoreHorizontal, Shield, ShieldAlert, User } from "lucide-react";
import { type Member } from "@/lib/api/orgs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function getRoleBadge(role: string) {
  switch (role) {
    case "ORG_OWNER":
      return (
        <Badge className="bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-800">
          <ShieldAlert className="mr-1 size-3" />
          Owner
        </Badge>
      );
    case "ORG_ADMIN":
      return (
        <Badge className="bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800">
          <Shield className="mr-1 size-3" />
          Admin
        </Badge>
      );
    default:
      return (
        <Badge variant="secondary">
          <User className="mr-1 size-3" />
          Member
        </Badge>
      );
  }
}

interface ColumnsOptions {
  currentUserRole: string;
  onChangeRole: (member: Member) => void;
  onRemove: (member: Member) => void;
}

export function getColumns({
  currentUserRole,
  onChangeRole,
  onRemove,
}: ColumnsOptions): ColumnDef<Member>[] {
  const canManage =
    currentUserRole === "ORG_OWNER" || currentUserRole === "ORG_ADMIN";

  return [
    {
      accessorKey: "name",
      header: ({ column }) => (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3 h-8"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Name
          <ArrowUpDown className="ml-2 size-4" />
        </Button>
      ),
      cell: ({ row }) => {
        const name = row.getValue("name") as string;
        const firstName = (row.original as Record<string, unknown>).firstName as string | undefined;
        const lastName = (row.original as Record<string, unknown>).lastName as string | undefined;
        const displayName =
          firstName || lastName
            ? `${firstName ?? ""} ${lastName ?? ""}`.trim()
            : name || "Unknown";
        return <span className="font-medium">{displayName}</span>;
      },
    },
    {
      accessorKey: "phone",
      header: "Phone",
      cell: ({ row }) => {
        const phone = row.getValue("phone") as string | undefined;
        return <span className="text-muted-foreground">{phone ?? "-"}</span>;
      },
    },
    {
      accessorKey: "email",
      header: "Email",
      cell: ({ row }) => {
        const email = row.getValue("email") as string | undefined;
        return <span className="text-muted-foreground">{email ?? "-"}</span>;
      },
    },
    {
      accessorKey: "role",
      header: "Role",
      cell: ({ row }) => getRoleBadge(row.getValue("role") as string),
      filterFn: (row, id, value) => value.includes(row.getValue(id)),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const status = (row.original as Record<string, unknown>).status as string | undefined;
        if (!status) return <span className="text-muted-foreground">-</span>;
        return (
          <Badge variant={status === "active" ? "default" : "outline"}>
            {status}
          </Badge>
        );
      },
    },
    {
      accessorKey: "joinedAt",
      header: ({ column }) => (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3 h-8"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Joined
          <ArrowUpDown className="ml-2 size-4" />
        </Button>
      ),
      cell: ({ row }) => {
        const date = row.getValue("joinedAt") as string | undefined;
        if (!date) return <span className="text-muted-foreground">-</span>;
        try {
          return (
            <span className="text-muted-foreground">
              {format(new Date(date), "MMM d, yyyy")}
            </span>
          );
        } catch {
          return <span className="text-muted-foreground">-</span>;
        }
      },
    },
    ...(canManage
      ? [
          {
            id: "actions",
            header: () => <span className="sr-only">Actions</span>,
            cell: ({ row }: { row: { original: Member } }) => {
              const member = row.original;
              return (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon-xs">
                      <span className="sr-only">Open menu</span>
                      <MoreHorizontal className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Actions</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => onChangeRole(member)}>
                      Change role
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => onRemove(member)}
                    >
                      Remove member
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            },
          } as ColumnDef<Member>,
        ]
      : []),
  ];
}
