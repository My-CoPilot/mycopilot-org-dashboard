import { Suspense } from "react";
import { TenantForgotPasswordShell } from "@/components/auth/tenant-forgot-password-shell";

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={null}>
      <TenantForgotPasswordShell />
    </Suspense>
  );
}
