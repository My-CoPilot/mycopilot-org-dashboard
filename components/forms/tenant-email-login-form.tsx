"use client";

import Link from "next/link";
import { useFormik } from "formik";
import * as Yup from "yup";
import { LogIn } from "lucide-react";

import { Input } from "@/components/ui/input";
import { AppButton } from "@/components/shared/app-button";
import { PasswordInput } from "@/components/shared/password-input";
import { FormFieldWrapper } from "@/components/shared/form-field-wrapper";

interface LoginFormValues {
  email: string;
  password: string;
}

interface TenantEmailLoginFormProps {
  orgSlug: string;
  loading?: boolean;
  onSubmit: (values: LoginFormValues) => Promise<void> | void;
}

const loginSchema = Yup.object({
  email: Yup.string()
    .trim()
    .email("Enter a valid work email.")
    .required("Email is required."),
  password: Yup.string().required("Password is required."),
});

export function TenantEmailLoginForm({
  orgSlug,
  loading = false,
  onSubmit,
}: TenantEmailLoginFormProps) {
  const formik = useFormik<LoginFormValues>({
    initialValues: { email: "", password: "" },
    validationSchema: loginSchema,
    onSubmit,
  });

  const emailError = formik.touched.email ? formik.errors.email : undefined;
  const passwordError = formik.touched.password ? formik.errors.password : undefined;

  return (
    <form onSubmit={formik.handleSubmit} className="space-y-5">
      <FormFieldWrapper
        id="login-email"
        label="Work email"
        required
        error={emailError}
      >
        <Input
          id="login-email"
          name="email"
          type="email"
          placeholder="name@company.com"
          autoComplete="email"
          value={formik.values.email}
          onBlur={formik.handleBlur}
          onChange={(event) => formik.setFieldValue("email", event.target.value.trimStart())}
          aria-invalid={Boolean(emailError)}
          aria-describedby={emailError ? "login-email-error" : undefined}
        />
      </FormFieldWrapper>

      <FormFieldWrapper
        id="login-password"
        label="Password"
        required
        error={passwordError}
      >
        <PasswordInput
          id="login-password"
          name="password"
          placeholder="Enter your password"
          autoComplete="current-password"
          value={formik.values.password}
          onBlur={formik.handleBlur}
          onChange={formik.handleChange}
          aria-invalid={Boolean(passwordError)}
          aria-describedby={passwordError ? "login-password-error" : undefined}
        />
      </FormFieldWrapper>

      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">Sign in to your organization workspace.</span>
        <Link
          href={`/forgot-password?org=${encodeURIComponent(orgSlug)}`}
          className="font-medium text-[var(--tenant-primary)] hover:underline"
        >
          Forgot password?
        </Link>
      </div>

      <AppButton
        type="submit"
        className="w-full"
        loading={loading || formik.isSubmitting}
        icon={<LogIn className="size-4" />}
      >
        Sign In
      </AppButton>
    </form>
  );
}
