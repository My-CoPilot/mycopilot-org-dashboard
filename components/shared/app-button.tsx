"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";

interface AppButtonProps
  extends React.ComponentProps<"button">,
    VariantProps<typeof buttonVariants> {
  /** Shows a spinner and disables the button */
  loading?: boolean;
  /** Icon element rendered before children */
  icon?: React.ReactNode;
  /** Render as child slot (e.g. wrapping a Link) */
  asChild?: boolean;
}

const AppButton = React.forwardRef<HTMLButtonElement, AppButtonProps>(
  (
    {
      children,
      loading = false,
      icon,
      disabled,
      className,
      variant,
      size,
      asChild = false,
      ...props
    },
    ref
  ) => {
    // When asChild, Radix Slot expects a single child — skip icon/loading injection
    if (asChild) {
      return (
        <Button
          ref={ref}
          variant={variant}
          size={size}
          disabled={disabled || loading}
          asChild
          className={className}
          {...props}
        >
          {children}
        </Button>
      );
    }

    return (
      <Button
        ref={ref}
        variant={variant}
        size={size}
        disabled={disabled || loading}
        className={cn(loading && "cursor-not-allowed", className)}
        {...props}
      >
        {loading ? (
          <Loader2 className="animate-spin" />
        ) : icon ? (
          icon
        ) : null}
        {children}
      </Button>
    );
  }
);

AppButton.displayName = "AppButton";

export { AppButton };
