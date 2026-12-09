import * as React from "react";

import { cn } from "@/lib/utils";

const sizes = {
  sm: "text-sm",
  default: "text-base",
  lg: "text-lg",
} as const;

type GlassButtonProps = React.ComponentProps<"button"> & {
  size?: keyof typeof sizes;
};

export function GlassButton({
  className,
  size = "default",
  type = "button",
  children,
  ...props
}: GlassButtonProps) {
  return (
    <button
      type={type}
      className={cn("glass-button", sizes[size], className)}
      {...props}
    >
      <span className="glass-button__label">{children}</span>
    </button>
  );
}
