"use client";

import { useState, useMemo, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Users, Loader2 } from "lucide-react";

import { useOrg } from "@/providers/org-provider";
import { getMembers, removeMember, type Member } from "@/lib/api/orgs";
import { DataTable } from "@/components/shared/data-table";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { getColumns } from "./columns";
import { InviteMemberDialog } from "./invite-member-dialog";
import { ChangeRoleDialog } from "./change-role-dialog";

export default function MembersPage() {
  const { orgId, orgRole } = useOrg();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const limit = 20;

  // Change role dialog state
  const [changeRoleMember, setChangeRoleMember] = useState<Member | null>(null);
  const [changeRoleOpen, setChangeRoleOpen] = useState(false);

  // Remove member dialog state
  const [removeMemberTarget, setRemoveMemberTarget] = useState<Member | null>(
    null
  );
  const [removeDialogOpen, setRemoveDialogOpen] = useState(false);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["members", orgId, page, limit],
    queryFn: () => getMembers(orgId!, page, limit),
    enabled: !!orgId,
  });

  const removeMutation = useMutation({
    mutationFn: () =>
      removeMember(orgId!, removeMemberTarget?.userId ?? ""),
    onSuccess: () => {
      toast.success("Member removed successfully");
      queryClient.invalidateQueries({ queryKey: ["members", orgId] });
      setRemoveDialogOpen(false);
      setRemoveMemberTarget(null);
    },
    onError: (err: Error & { response?: { data?: { message?: string } } }) => {
      const message =
        err.response?.data?.message ?? err.message ?? "Failed to remove member";
      toast.error(message);
    },
  });

  const handleChangeRole = useCallback((member: Member) => {
    setChangeRoleMember(member);
    setChangeRoleOpen(true);
  }, []);

  const handleRemove = useCallback((member: Member) => {
    setRemoveMemberTarget(member);
    setRemoveDialogOpen(true);
  }, []);

  const columns = useMemo(
    () =>
      getColumns({
        currentUserRole: orgRole,
        onChangeRole: handleChangeRole,
        onRemove: handleRemove,
      }),
    [orgRole, handleChangeRole, handleRemove]
  );

  const members = data?.data ?? [];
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

  const removeTargetName =
    (removeMemberTarget as Record<string, unknown> | null)?.firstName ||
    (removeMemberTarget as Record<string, unknown> | null)?.lastName
      ? `${((removeMemberTarget as Record<string, unknown>)?.firstName as string) ?? ""} ${((removeMemberTarget as Record<string, unknown>)?.lastName as string) ?? ""}`.trim()
      : removeMemberTarget?.name || "this member";

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Users className="size-6" />
            Members
          </h1>
          <p className="text-muted-foreground">
            Manage your organization members and their roles.
            {meta && (
              <span className="ml-1">
                ({meta.total} total member{meta.total !== 1 ? "s" : ""})
              </span>
            )}
          </p>
        </div>
        {(orgRole === "ORG_OWNER" || orgRole === "ORG_ADMIN") && (
          <InviteMemberDialog orgId={orgId} />
        )}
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
            Failed to load members
            {error instanceof Error ? `: ${error.message}` : ""}
          </p>
          <Button
            variant="outline"
            onClick={() =>
              queryClient.invalidateQueries({
                queryKey: ["members", orgId],
              })
            }
          >
            Retry
          </Button>
        </div>
      )}

      {/* Table */}
      {!isLoading && !isError && (
        <>
          <DataTable
            columns={columns}
            data={members}
            searchKey="name"
            searchPlaceholder="Search by name..."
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
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Change Role Dialog */}
      {orgId && (
        <ChangeRoleDialog
          orgId={orgId}
          member={changeRoleMember}
          open={changeRoleOpen}
          onOpenChange={(open) => {
            setChangeRoleOpen(open);
            if (!open) setChangeRoleMember(null);
          }}
        />
      )}

      {/* Remove Member Confirmation Dialog */}
      <Dialog open={removeDialogOpen} onOpenChange={setRemoveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove member</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove{" "}
              <strong>{removeTargetName}</strong> from the
              organization? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRemoveDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => removeMutation.mutate()}
              disabled={removeMutation.isPending}
            >
              {removeMutation.isPending ? "Removing..." : "Remove"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
