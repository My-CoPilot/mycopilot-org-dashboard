"use client";

import { useFormik } from "formik";
import * as Yup from "yup";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { AppButton } from "@/components/shared/app-button";
import { FormFieldWrapper } from "@/components/shared/form-field-wrapper";

interface TenantResolveFormProps {
  loading?: boolean;
  onResolve: (identifier: string) => Promise<void> | void;
  restrictToCodeOrDomain?: boolean;
  label?: string;
  placeholder?: string;
  hint?: string;
}

function createTenantResolveSchema(restrictToCodeOrDomain: boolean) {
  const base = Yup.string().trim().required(
    restrictToCodeOrDomain
      ? "Organization code or domain is required."
      : "Organization code, domain, or work email is required."
  );

  if (!restrictToCodeOrDomain) {
    return Yup.object({
      identifier: base,
    });
  }

  return Yup.object({
    identifier: base.test(
      "code-or-domain",
      "Enter a valid organization code or domain.",
      (value?: string) => {
        const input = (value || "").toLowerCase();
        if (!input) return false;
        const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
        const domainPattern = /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/;
        return slugPattern.test(input) || domainPattern.test(input);
      }
    ),
  });
}

export function TenantResolveForm({
  loading = false,
  onResolve,
  restrictToCodeOrDomain = false,
  label,
  placeholder,
  hint,
}: TenantResolveFormProps) {
  const formik = useFormik({
    initialValues: {
      identifier: "",
    },
    validationSchema: createTenantResolveSchema(restrictToCodeOrDomain),
    onSubmit: async (values: { identifier: string }) => {
      await onResolve(values.identifier.trim());
    },
  });

  const showError = Boolean(formik.touched.identifier && formik.errors.identifier);

  return (
    <form onSubmit={formik.handleSubmit} className="space-y-5">
      <FormFieldWrapper
        id="tenant-identifier"
        label={label || "Organization code, domain, or work email"}
        required
        error={showError ? formik.errors.identifier : undefined}
        hint={hint || "Examples: acme, acme.com, admin@acme.com"}
      >
        <Input
          id="tenant-identifier"
          name="identifier"
          placeholder={placeholder || "Enter organization code, domain, or work email"}
          autoComplete="off"
          value={formik.values.identifier}
          onChange={(event) =>
            formik.setFieldValue(
              "identifier",
              event.target.value.toLowerCase().trimStart()
            )
          }
          onBlur={formik.handleBlur}
          aria-invalid={showError}
          aria-describedby={showError ? "tenant-identifier-error" : "tenant-identifier-hint"}
        />
      </FormFieldWrapper>

      <AppButton
        type="submit"
        className="w-full"
        loading={loading || formik.isSubmitting}
        icon={<Search className="size-4" />}
      >
        Continue
      </AppButton>
    </form>
  );
}
