"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bus, Loader2, MapPin } from "lucide-react";

import { useOrg } from "@/providers/org-provider";
import { getOrgTrips } from "@/lib/api/trips";
import { DataTable } from "@/components/shared/data-table";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { columns } from "./columns";

export default function TripsPage() {
  const { orgId } = useOrg();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const limit = 20;

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["trips", orgId, page, limit],
    queryFn: () => getOrgTrips(page, limit),
    enabled: !!orgId,
  });

  const trips = data?.data ?? [];
  const meta = data?.meta;
  const totalPages = meta?.totalPages ?? 1;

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
    <div className="space-y-6 p-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Bus className="size-6" />
          Trips
        </h1>
        <p className="text-muted-foreground">
          View and monitor all organization trips.
          {meta && (
            <span className="ml-1">
              ({meta.total} total trip{meta.total !== 1 ? "s" : ""})
            </span>
          )}
        </p>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
        </div>
      )}

      {/* Error */}
      {isError && (
        <div className="flex flex-col items-center justify-center py-12 gap-3">
          <p className="text-destructive">
            Failed to load trips
            {error instanceof Error ? `: ${error.message}` : ""}
          </p>
          <Button
            variant="outline"
            onClick={() =>
              queryClient.invalidateQueries({
                queryKey: ["trips", orgId],
              })
            }
          >
            Retry
          </Button>
        </div>
      )}

      {/* Content */}
      {!isLoading && !isError && (
        <>
          {trips.length === 0 ? (
            /* Empty state */
            <Card className="max-w-md mx-auto text-center">
              <CardHeader className="flex flex-col items-center gap-2">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                  <MapPin className="h-8 w-8 text-muted-foreground" />
                </div>
                <CardTitle>No trips yet</CardTitle>
                <CardDescription>
                  When members of your organization take trips, they will appear
                  here. You will be able to view trip details, routes, and
                  statuses.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  variant="outline"
                  onClick={() =>
                    queryClient.invalidateQueries({
                      queryKey: ["trips", orgId],
                    })
                  }
                >
                  Refresh
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              <DataTable
                columns={columns}
                data={trips}
                searchKey="status"
                searchPlaceholder="Filter by status..."
              />

              {/* Server-side pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-2">
                  <p className="text-sm text-muted-foreground">
                    Page {page} of {totalPages}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page <= 1}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setPage((p) => Math.min(totalPages, p + 1))
                      }
                      disabled={page >= totalPages}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
