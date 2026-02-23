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

const appearanceSchema = z.object({
  primaryColor: z.string().optional(),
  secondaryColor: z.string().optional(),
  accentColor: z.string().optional(),
  logoUrl: z.string().url("Invalid URL").optional().or(z.literal("")),
  faviconUrl: z.string().url("Invalid URL").optional().or(z.literal("")),
  splashImageUrl: z.string().url("Invalid URL").optional().or(z.literal("")),
});

type AppearanceFormValues = z.infer<typeof appearanceSchema>;

interface AppearanceFormProps {
  orgId: string;
  orgData: OrgDetail | null | undefined;
}

export function AppearanceForm({ orgId, orgData }: AppearanceFormProps) {
  const queryClient = useQueryClient();

  const form = useForm<AppearanceFormValues>({
    resolver: zodResolver(appearanceSchema),
    defaultValues: {
      primaryColor: "#000000",
      secondaryColor: "#000000",
      accentColor: "#000000",
      logoUrl: "",
      faviconUrl: "",
      splashImageUrl: "",
    },
  });

  useEffect(() => {
    if (orgData) {
      const theme = (orgData.theme as Record<string, unknown>) ?? {};
      form.reset({
        primaryColor: (theme.primaryColor as string) ?? "#000000",
        secondaryColor: (theme.secondaryColor as string) ?? "#000000",
        accentColor: (theme.accentColor as string) ?? "#000000",
        logoUrl: (orgData.logoUrl as string) ?? "",
        faviconUrl: (orgData.faviconUrl as string) ?? "",
        splashImageUrl: (orgData.splashImageUrl as string) ?? "",
      });
    }
  }, [orgData, form]);

  const mutation = useMutation({
    mutationFn: (values: AppearanceFormValues) => {
      const payload: Record<string, unknown> = {};
      const theme: Record<string, unknown> = {};

      if (values.primaryColor) theme.primaryColor = values.primaryColor;
      if (values.secondaryColor) theme.secondaryColor = values.secondaryColor;
      if (values.accentColor) theme.accentColor = values.accentColor;

      if (Object.keys(theme).length > 0) payload.theme = theme;
      if (values.logoUrl !== ((orgData?.logoUrl as string) ?? ""))
        payload.logoUrl = values.logoUrl || undefined;
      if (values.faviconUrl !== ((orgData?.faviconUrl as string) ?? ""))
        payload.faviconUrl = values.faviconUrl || undefined;
      if (values.splashImageUrl !== ((orgData?.splashImageUrl as string) ?? ""))
        payload.splashImageUrl = values.splashImageUrl || undefined;

      return updateOrg(orgId, payload);
    },
    onSuccess: () => {
      toast.success("Appearance settings saved");
      queryClient.invalidateQueries({ queryKey: ["org", orgId] });
    },
    onError: (error: Error & { response?: { data?: { message?: string } } }) => {
      const message =
        error.response?.data?.message ?? error.message ?? "Failed to save";
      toast.error(message);
    },
  });

  function onSubmit(values: AppearanceFormValues) {
    mutation.mutate(values);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid gap-6 sm:grid-cols-3">
          <FormField
            control={form.control}
            name="primaryColor"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Primary color</FormLabel>
                <FormControl>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={field.value ?? "#000000"}
                      onChange={field.onChange}
                      className="h-9 w-12 cursor-pointer rounded border p-1"
                    />
                    <Input
                      placeholder="#000000"
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      className="flex-1"
                    />
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="secondaryColor"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Secondary color</FormLabel>
                <FormControl>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={field.value ?? "#000000"}
                      onChange={field.onChange}
                      className="h-9 w-12 cursor-pointer rounded border p-1"
                    />
                    <Input
                      placeholder="#000000"
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      className="flex-1"
                    />
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="accentColor"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Accent color</FormLabel>
                <FormControl>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={field.value ?? "#000000"}
                      onChange={field.onChange}
                      className="h-9 w-12 cursor-pointer rounded border p-1"
                    />
                    <Input
                      placeholder="#000000"
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      className="flex-1"
                    />
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="logoUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Logo URL</FormLabel>
              <FormControl>
                <Input
                  placeholder="https://example.com/logo.png"
                  {...field}
                />
              </FormControl>
              <FormDescription>
                URL to your organization logo image.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="faviconUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Favicon URL</FormLabel>
              <FormControl>
                <Input
                  placeholder="https://example.com/favicon.ico"
                  {...field}
                />
              </FormControl>
              <FormDescription>URL to your favicon image.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="splashImageUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Splash image URL</FormLabel>
              <FormControl>
                <Input
                  placeholder="https://example.com/splash.png"
                  {...field}
                />
              </FormControl>
              <FormDescription>
                URL to your splash/loading screen image.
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
