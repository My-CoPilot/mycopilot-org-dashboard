import { Suspense } from "react";
import { TenantResetPasswordShell } from "@/components/auth/tenant-reset-password-shell";

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <TenantResetPasswordShell />
    </Suspense>
  );
}
