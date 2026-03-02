import { Suspense } from "react";
import { TenantLoginShell } from "@/components/auth/tenant-login-shell";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <TenantLoginShell />
    </Suspense>
  );
}
