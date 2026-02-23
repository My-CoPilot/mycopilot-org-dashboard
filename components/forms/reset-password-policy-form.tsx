"use client";

import * as React from "react";
import { useFormik } from "formik";
import * as Yup from "yup";
import { CheckCircle2, Circle } from "lucide-react";

import { AppButton } from "@/components/shared/app-button";
import { FormFieldWrapper } from "@/components/shared/form-field-wrapper";
import { PasswordInput } from "@/components/shared/password-input";
import {
  evaluatePassword,
  PASSWORD_MIN_LENGTH,
  type PasswordPolicyContext,
} from "@/lib/password-policy";

interface ResetPasswordFormValues {
  password: string;
  confirmPassword: string;
}

interface ResetPasswordPolicyFormProps {
  loading?: boolean;
  disabled?: boolean;
  policyContext: PasswordPolicyContext;
  onSubmit: (values: ResetPasswordFormValues) => Promise<void> | void;
}

function buildResetPasswordSchema(policyContext: PasswordPolicyContext) {
  return Yup.object({
    password: Yup.string()
      .required("New password is required.")
      .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
      .test(
        "categories",
        "Use at least 3 of these: uppercase, lowercase, number, and symbol.",
        (value) => evaluatePassword(value || "", policyContext).categories
      )
      .test(
        "common",
        "This password is too common. Choose a stronger password.",
        (value) => evaluatePassword(value || "", policyContext).common
      )
      .test(
        "personal",
        "Avoid organization or personal terms in your password.",
        (value) => evaluatePassword(value || "", policyContext).personalTerms
      ),
    confirmPassword: Yup.string()
      .required("Confirm your new password.")
      .oneOf([Yup.ref("password")], "Passwords do not match."),
  });
}

export function ResetPasswordPolicyForm({
  loading = false,
  disabled = false,
  policyContext,
  onSubmit,
}: ResetPasswordPolicyFormProps) {
  const [capsLockOn, setCapsLockOn] = React.useState(false);
  const validationSchema = React.useMemo(
    () => buildResetPasswordSchema(policyContext),
    [policyContext]
  );

  const formik = useFormik<ResetPasswordFormValues>({
    initialValues: {
      password: "",
      confirmPassword: "",
    },
    validationSchema,
    onSubmit,
  });

  const passwordError = formik.touched.password ? formik.errors.password : undefined;
  const confirmPasswordError = formik.touched.confirmPassword
    ? formik.errors.confirmPassword
    : undefined;

  const evaluation = React.useMemo(
    () => evaluatePassword(formik.values.password, policyContext),
    [formik.values.password, policyContext]
  );

  const requirements = [
    {
      key: "length",
      label: `At least ${PASSWORD_MIN_LENGTH} characters`,
      met: evaluation.length,
    },
    {
      key: "uppercase",
      label: "Includes uppercase letter",
      met: evaluation.uppercase,
    },
    {
      key: "lowercase",
      label: "Includes lowercase letter",
      met: evaluation.lowercase,
    },
    {
      key: "number",
      label: "Includes number",
      met: evaluation.number,
    },
    {
      key: "symbol",
      label: "Includes symbol",
      met: evaluation.symbol,
    },
    {
      key: "category-count",
      label: "Uses at least 3 of 4 character types",
      met: evaluation.categories,
    },
    {
      key: "common",
      label: "Not a common password",
      met: evaluation.common,
    },
    {
      key: "personal",
      label: "Does not include personal or organization terms",
      met: evaluation.personalTerms,
    },
  ];

  return (
    <form onSubmit={formik.handleSubmit} className="space-y-5">
      <FormFieldWrapper
        id="reset-password-new"
        label="New password"
        required
        error={passwordError}
        hint={`Use at least ${PASSWORD_MIN_LENGTH} characters and 3 of 4 character types.`}
      >
        <PasswordInput
          id="reset-password-new"
          name="password"
          placeholder="Create a secure password"
          autoComplete="new-password"
          value={formik.values.password}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          onCapsLockChange={setCapsLockOn}
          showStrength
          strengthContext={policyContext}
          disabled={disabled}
          aria-invalid={Boolean(passwordError)}
          aria-describedby={passwordError ? "reset-password-new-error" : "reset-password-new-hint"}
        />
      </FormFieldWrapper>

      <FormFieldWrapper
        id="reset-password-confirm"
        label="Confirm new password"
        required
        error={confirmPasswordError}
      >
        <PasswordInput
          id="reset-password-confirm"
          name="confirmPassword"
          placeholder="Re-enter your new password"
          autoComplete="new-password"
          value={formik.values.confirmPassword}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          onCapsLockChange={setCapsLockOn}
          disabled={disabled}
          aria-invalid={Boolean(confirmPasswordError)}
          aria-describedby={confirmPasswordError ? "reset-password-confirm-error" : undefined}
        />
      </FormFieldWrapper>

      {capsLockOn ? (
        <p className="text-xs text-amber-700" role="status">
          Caps Lock is on.
        </p>
      ) : null}

      <div className="rounded-lg border border-border bg-muted/20 p-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          Password requirements
        </p>
        <div className="space-y-1.5">
          {requirements.map((requirement) => (
            <div
              key={requirement.key}
              className="flex items-center gap-2 text-sm text-muted-foreground"
            >
              {requirement.met ? (
                <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
              ) : (
                <Circle className="size-4 text-slate-400" aria-hidden="true" />
              )}
              <span>{requirement.label}</span>
            </div>
          ))}
        </div>
      </div>

      <AppButton
        type="submit"
        className="w-full"
        loading={loading || formik.isSubmitting}
        disabled={disabled}
      >
        Update password
      </AppButton>
    </form>
  );
}

