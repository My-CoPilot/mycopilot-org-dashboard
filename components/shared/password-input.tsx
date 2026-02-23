"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  evaluatePassword,
  type PasswordPolicyContext,
} from "@/lib/password-policy";

type PasswordInputProps = Omit<React.ComponentProps<typeof Input>, "type"> & {
  showStrength?: boolean;
  strengthContext?: PasswordPolicyContext;
  onCapsLockChange?: (capsLockOn: boolean) => void;
};

export function PasswordInput({
  className,
  id,
  showStrength = false,
  strengthContext,
  onCapsLockChange,
  onKeyDown,
  onKeyUp,
  value,
  ...props
}: PasswordInputProps) {
  const [showPassword, setShowPassword] = React.useState(false);
  const normalizedValue = typeof value === "string" ? value : "";
  const strength = React.useMemo(
    () => evaluatePassword(normalizedValue, strengthContext),
    [normalizedValue, strengthContext]
  );

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    onCapsLockChange?.(event.getModifierState("CapsLock"));
    onKeyDown?.(event);
  };

  const handleKeyUp = (event: React.KeyboardEvent<HTMLInputElement>) => {
    onCapsLockChange?.(event.getModifierState("CapsLock"));
    onKeyUp?.(event);
  };

  const strengthColorClass =
    strength.score <= 1
      ? "bg-red-500"
      : strength.score === 2
        ? "bg-amber-500"
        : strength.score === 3
          ? "bg-lime-500"
          : "bg-emerald-500";

  return (
    <div className="space-y-2">
      <div className="relative">
        <Input
          id={id}
          type={showPassword ? "text" : "password"}
          className={cn("pr-10", className)}
          value={value}
          onKeyDown={handleKeyDown}
          onKeyUp={handleKeyUp}
          {...props}
        />
        <button
          type="button"
          className="absolute inset-y-0 right-0 inline-flex items-center px-3 text-muted-foreground hover:text-foreground"
          onClick={() => setShowPassword((value) => !value)}
          aria-label={showPassword ? "Hide password" : "Show password"}
        >
          {showPassword ? (
            <EyeOff className="size-4" aria-hidden="true" />
          ) : (
            <Eye className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {showStrength ? (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Password strength</span>
            <span className="font-medium text-foreground">{strength.strengthLabel}</span>
          </div>
          <div className="grid grid-cols-4 gap-1" aria-hidden="true">
            {[0, 1, 2, 3].map((index) => (
              <span
                key={index}
                className={cn(
                  "h-1.5 rounded-full bg-slate-200",
                  index < strength.score && strengthColorClass
                )}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
