import { Suspense } from "react";
import { TenantForgotPasswordShell } from "@/components/auth/tenant-forgot-password-shell";

export default function ForgotPasswordPage() {

  {/** To trigger redeploy */}
  return (
    <Suspense fallback={null}>
      <TenantForgotPasswordShell />
    </Suspense>
  );
}
