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
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

const generalSchema = z.object({
  name: z.string().min(1, "Organization name is required"),
  contactEmail: z.string().email("Invalid email").optional().or(z.literal("")),
  contactPhone: z.string().optional(),
});

type GeneralFormValues = z.infer<typeof generalSchema>;

interface GeneralFormProps {
  orgId: string;
  orgData: OrgDetail | null | undefined;
}

export function GeneralForm({ orgId, orgData }: GeneralFormProps) {
  const queryClient = useQueryClient();

  const form = useForm<GeneralFormValues>({
    resolver: zodResolver(generalSchema),
    defaultValues: {
      name: "",
      contactEmail: "",
      contactPhone: "",
    },
  });

  // Populate form when orgData loads
  useEffect(() => {
    if (orgData) {
      form.reset({
        name: (orgData.name as string) ?? "",
        contactEmail: (orgData.contactEmail as string) ?? "",
        contactPhone: (orgData.contactPhone as string) ?? "",
      });
    }
  }, [orgData, form]);

  const mutation = useMutation({
    mutationFn: (values: GeneralFormValues) => {
      const payload: Record<string, unknown> = {};
      if (values.name !== orgData?.name) payload.name = values.name;
      if (values.contactEmail !== (orgData?.contactEmail ?? ""))
        payload.contactEmail = values.contactEmail || undefined;
      if (values.contactPhone !== (orgData?.contactPhone ?? ""))
        payload.contactPhone = values.contactPhone || undefined;
      return updateOrg(orgId, payload);
    },
    onSuccess: () => {
      toast.success("General settings saved");
      queryClient.invalidateQueries({ queryKey: ["org", orgId] });
    },
    onError: (error: Error & { response?: { data?: { message?: string } } }) => {
      const message =
        error.response?.data?.message ?? error.message ?? "Failed to save";
      toast.error(message);
    },
  });

  function onSubmit(values: GeneralFormValues) {
    mutation.mutate(values);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Organization name</FormLabel>
              <FormControl>
                <Input placeholder="My Organization" {...field} />
              </FormControl>
              <FormDescription>
                The display name for your organization.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="contactEmail"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Contact email</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  placeholder="contact@example.com"
                  {...field}
                />
              </FormControl>
              <FormDescription>
                Public contact email for your organization.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="contactPhone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Contact phone</FormLabel>
              <FormControl>
                <Input placeholder="+1234567890" {...field} />
              </FormControl>
              <FormDescription>
                Public contact phone number.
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
