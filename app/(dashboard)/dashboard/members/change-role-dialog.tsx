"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { changeMemberRole, type Member } from "@/lib/api/orgs";
import { Button } from "@/components/ui/button";
import { AppButton } from "@/components/shared/app-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";

interface ChangeRoleDialogProps {
  orgId: string;
  member: Member | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ChangeRoleDialog({
  orgId,
  member,
  open,
  onOpenChange,
}: ChangeRoleDialogProps) {
  const [role, setRole] = useState(member?.role ?? "ORG_MEMBER");
  const queryClient = useQueryClient();

  const currentRole = member?.role ?? "ORG_MEMBER";

  // Sync role when member changes or dialog opens
  useEffect(() => {
    if (open && member) {
      setRole(member.role);
    }
  }, [open, member]);

  const mutation = useMutation({
    mutationFn: () => changeMemberRole(orgId, member?.userId ?? "", role),
    onSuccess: () => {
      toast.success("Role updated successfully");
      queryClient.invalidateQueries({ queryKey: ["members", orgId] });
      onOpenChange(false);
    },
    onError: (error: Error & { response?: { data?: { message?: string } } }) => {
      const message =
        error.response?.data?.message ?? error.message ?? "Failed to change role";
      toast.error(message);
    },
  });

  const displayName =
    (member as Record<string, unknown> | null)?.firstName ||
    (member as Record<string, unknown> | null)?.lastName
      ? `${((member as Record<string, unknown>)?.firstName as string) ?? ""} ${((member as Record<string, unknown>)?.lastName as string) ?? ""}`.trim()
      : member?.name || "this member";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change member role</DialogTitle>
          <DialogDescription>
            Update the role for {displayName}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <Label>New role</Label>
          <Select value={role} onValueChange={setRole}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select a role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ORG_MEMBER">Member</SelectItem>
              <SelectItem value="ORG_ADMIN">Admin</SelectItem>
              <SelectItem value="ORG_OWNER">Owner</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <AppButton
            onClick={() => mutation.mutate()}
            loading={mutation.isPending}
            disabled={role === currentRole}
          >
            Update Role
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
