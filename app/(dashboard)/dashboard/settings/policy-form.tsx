"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { updateOrg, type OrgDetail } from "@/lib/api/orgs";
import { AppButton } from "@/components/shared/app-button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

const policySchema = z.object({
  mfaRequired: z.boolean(),
  kycSelfieRequired: z.boolean(),
  kycIdDocumentRequired: z.boolean(),
  maxMembers: z.number().min(0).optional(),
  disabledFeatures: z.string().optional(),
});

type PolicyFormValues = z.infer<typeof policySchema>;

interface PolicyFormProps {
  orgId: string;
  orgData: OrgDetail | null | undefined;
}

export function PolicyForm({ orgId, orgData }: PolicyFormProps) {
  const queryClient = useQueryClient();

  const form = useForm<PolicyFormValues>({
    resolver: zodResolver(policySchema),
    defaultValues: {
      mfaRequired: false,
      kycSelfieRequired: false,
      kycIdDocumentRequired: false,
      maxMembers: 0,
      disabledFeatures: "",
    },
  });

  useEffect(() => {
    if (orgData) {
      const policy = (orgData.policy as Record<string, unknown>) ?? {};
      const disabledArr = (policy.disabledFeatures as string[]) ?? [];
      form.reset({
        mfaRequired: (policy.mfaRequired as boolean) ?? false,
        kycSelfieRequired: (policy.kycSelfieRequired as boolean) ?? false,
        kycIdDocumentRequired:
          (policy.kycIdDocumentRequired as boolean) ?? false,
        maxMembers: (policy.maxMembers as number) ?? 0,
        disabledFeatures: disabledArr.join(", "),
      });
    }
  }, [orgData, form]);

  const mutation = useMutation({
    mutationFn: (values: PolicyFormValues) => {
      const policy: Record<string, unknown> = {
        mfaRequired: values.mfaRequired,
        kycSelfieRequired: values.kycSelfieRequired,
        kycIdDocumentRequired: values.kycIdDocumentRequired,
      };
      if (values.maxMembers && values.maxMembers > 0) {
        policy.maxMembers = values.maxMembers;
      }
      if (values.disabledFeatures) {
        policy.disabledFeatures = values.disabledFeatures
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      } else {
        policy.disabledFeatures = [];
      }
      return updateOrg(orgId, { policy });
    },
    onSuccess: () => {
      toast.success("Policy settings saved");
      queryClient.invalidateQueries({ queryKey: ["org", orgId] });
    },
    onError: (error: Error & { response?: { data?: { message?: string } } }) => {
      const message =
        error.response?.data?.message ?? error.message ?? "Failed to save";
      toast.error(message);
    },
  });

  function onSubmit(values: PolicyFormValues) {
    mutation.mutate(values);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="mfaRequired"
          render={({ field }) => (
            <FormItem className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <FormLabel className="text-base">MFA required</FormLabel>
                <FormDescription>
                  Require multi-factor authentication for all members.
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="kycSelfieRequired"
          render={({ field }) => (
            <FormItem className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <FormLabel className="text-base">KYC selfie</FormLabel>
                <FormDescription>
                  Require selfie verification during KYC.
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="kycIdDocumentRequired"
          render={({ field }) => (
            <FormItem className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <FormLabel className="text-base">KYC ID document</FormLabel>
                <FormDescription>
                  Require government ID document during KYC.
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="maxMembers"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Max members</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min={0}
                  placeholder="0 = unlimited"
                  value={field.value ?? ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    field.onChange(val === "" ? undefined : Number(val));
                  }}
                />
              </FormControl>
              <FormDescription>
                Maximum number of members allowed. Set to 0 for unlimited.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="disabledFeatures"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Disabled features</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="feature1, feature2, feature3"
                  {...field}
                />
              </FormControl>
              <FormDescription>
                Comma-separated list of feature flags to disable for this
                organization.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <AppButton type="submit" loading={mutation.isPending}>
          Save Changes
        </AppButton>
      </form>
    </Form>
  );
}
