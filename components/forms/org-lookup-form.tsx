"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { cn } from "@/lib/utils";
import { AppButton } from "@/components/shared/app-button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "org.mycopilot.ca";

const orgLookupSchema = z.object({
  orgCode: z
    .string()
    .min(1, "Organization code is required")
    .regex(
      /^[a-z0-9][a-z0-9-]*[a-z0-9]$/,
      "Only lowercase letters, numbers, and hyphens allowed"
    ),
});

type OrgLookupValues = z.infer<typeof orgLookupSchema>;

export function OrgLookupForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const [isRedirecting, setIsRedirecting] = useState(false);

  const form = useForm<OrgLookupValues>({
    resolver: zodResolver(orgLookupSchema),
    defaultValues: { orgCode: "" },
  });

  function onSubmit(values: OrgLookupValues) {
    setIsRedirecting(true);
    const protocol = window.location.protocol;
    const port = window.location.port ? `:${window.location.port}` : "";
    window.location.href = `${protocol}//${values.orgCode}.${ROOT_DOMAIN}${port}/login`;
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle>Find your organization</CardTitle>
          <CardDescription>
            Enter your organization code to continue to the login page
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="orgCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Organization code</FormLabel>
                    <FormControl>
                      <div className="flex items-center gap-0">
                        <Input
                          placeholder="your-org"
                          autoComplete="off"
                          autoFocus
                          className="rounded-r-none border-r-0"
                          {...field}
                          onChange={(e) =>
                            field.onChange(
                              e.target.value.toLowerCase().replace(/\s/g, "")
                            )
                          }
                        />
                        <span className="inline-flex h-9 items-center rounded-r-md border border-input bg-muted px-3 text-sm text-muted-foreground">
                          .{ROOT_DOMAIN}
                        </span>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <AppButton
                type="submit"
                className="w-full"
                loading={isRedirecting}
              >
                Continue
              </AppButton>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
