"use client";

import { useFormik } from "formik";
import * as Yup from "yup";
import { Mail } from "lucide-react";

import { Input } from "@/components/ui/input";
import { AppButton } from "@/components/shared/app-button";
import { FormFieldWrapper } from "@/components/shared/form-field-wrapper";

interface ForgotPasswordFormValues {
  email: string;
}

interface TenantForgotPasswordFormProps {
  loading?: boolean;
  disabled?: boolean;
  onSubmit: (values: ForgotPasswordFormValues) => Promise<void> | void;
}

const forgotPasswordSchema = Yup.object({
  email: Yup.string()
    .trim()
    .email("Enter a valid work email address.")
    .required("Work email is required."),
});

export function TenantForgotPasswordForm({
  loading = false,
  disabled = false,
  onSubmit,
}: TenantForgotPasswordFormProps) {
  const formik = useFormik<ForgotPasswordFormValues>({
    initialValues: { email: "" },
    validationSchema: forgotPasswordSchema,
    onSubmit,
  });

  const emailError = formik.touched.email ? formik.errors.email : undefined;

  return (
    <form onSubmit={formik.handleSubmit} className="space-y-5">
      <FormFieldWrapper
        id="forgot-password-email"
        label="Work email"
        required
        error={emailError}
        hint="Use the email linked to your organization dashboard account."
      >
        <Input
          id="forgot-password-email"
          name="email"
          type="email"
          placeholder="name@organization.com"
          autoComplete="email"
          disabled={disabled}
          value={formik.values.email}
          onBlur={formik.handleBlur}
          onChange={(event) => formik.setFieldValue("email", event.target.value.trimStart())}
          aria-invalid={Boolean(emailError)}
          aria-describedby={emailError ? "forgot-password-email-error" : "forgot-password-email-hint"}
        />
      </FormFieldWrapper>

      <p className="text-sm text-muted-foreground">
        If an account exists for this email and organization, a reset link will be sent.
      </p>

      <AppButton
        type="submit"
        className="w-full"
        loading={loading || formik.isSubmitting}
        disabled={disabled}
        icon={<Mail className="size-4" />}
      >
        Send reset link
      </AppButton>
    </form>
  );
}

