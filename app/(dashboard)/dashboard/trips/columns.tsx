"use client";

import { type ColumnDef } from "@tanstack/react-table";
import { format } from "date-fns";
import { ArrowUpDown } from "lucide-react";
import { type Trip } from "@/lib/api/trips";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function getStatusBadge(status: string) {
  const normalized = status?.toLowerCase() ?? "";
  switch (normalized) {
    case "completed":
      return (
        <Badge className="bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800">
          Completed
        </Badge>
      );
    case "in_progress":
    case "active":
      return (
        <Badge className="bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800">
          {status}
        </Badge>
      );
    case "cancelled":
    case "canceled":
      return <Badge variant="destructive">Cancelled</Badge>;
    case "pending":
      return (
        <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-300 dark:border-yellow-800">
          Pending
        </Badge>
      );
    default:
      return <Badge variant="outline">{status || "Unknown"}</Badge>;
  }
}

export const columns: ColumnDef<Trip>[] = [
  {
    accessorKey: "id",
    header: "Trip ID",
    cell: ({ row }) => {
      const id = row.getValue("id") as string;
      return (
        <span className="font-mono text-xs text-muted-foreground">
          {id ? `${id.slice(0, 8)}...` : "-"}
        </span>
      );
    },
  },
  {
    id: "route",
    header: "Route",
    cell: ({ row }) => {
      const origin = row.original.origin?.address ?? "Unknown origin";
      const destination =
        row.original.destination?.address ?? "Unknown destination";
      return (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-medium truncate max-w-[200px]">
            {origin}
          </span>
          <span className="text-xs text-muted-foreground truncate max-w-[200px]">
            to {destination}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: "createdAt",
    header: ({ column }) => (
      <Button
        variant="ghost"
        size="sm"
        className="-ml-3 h-8"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        Date
        <ArrowUpDown className="ml-2 size-4" />
      </Button>
    ),
    cell: ({ row }) => {
      const date = row.getValue("createdAt") as string | undefined;
      if (!date) return <span className="text-muted-foreground">-</span>;
      try {
        return (
          <span className="text-muted-foreground">
            {format(new Date(date), "MMM d, yyyy HH:mm")}
          </span>
        );
      } catch {
        return <span className="text-muted-foreground">-</span>;
      }
    },
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => getStatusBadge(row.getValue("status") as string),
    filterFn: (row, id, value) => value.includes(row.getValue(id)),
  },
  {
    accessorKey: "passengersCount",
    header: "Passengers",
    cell: ({ row }) => {
      const count = row.getValue("passengersCount") as number | undefined;
      return (
        <span className="text-muted-foreground">{count ?? "-"}</span>
      );
    },
  },
  {
    accessorKey: "price",
    header: ({ column }) => (
      <Button
        variant="ghost"
        size="sm"
        className="-ml-3 h-8"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        Price
        <ArrowUpDown className="ml-2 size-4" />
      </Button>
    ),
    cell: ({ row }) => {
      const price = row.getValue("price") as number | undefined;
      const currency = row.original.currency ?? "USD";
      if (price == null) {
        return <span className="text-muted-foreground">-</span>;
      }
      try {
        const formatted = new Intl.NumberFormat("en-US", {
          style: "currency",
          currency,
        }).format(price);
        return <span className="font-medium">{formatted}</span>;
      } catch {
        return <span className="font-medium">{price}</span>;
      }
    },
  },
];
