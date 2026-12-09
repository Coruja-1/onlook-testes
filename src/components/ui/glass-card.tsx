import * as React from "react";

import { cn } from "@/lib/utils";

type GlassCardProps = React.ComponentProps<"div"> & {
  /** Dark surface for the glass to refract against a dark stage. */
  tone?: "light" | "dark";
  /** Gradient rim ring around the card edge. */
  rim?: boolean;
};

export function GlassCard({
  className,
  tone = "light",
  rim = true,
  children,
  ...props
}: GlassCardProps) {
  return (
    <div
      className={cn(
        "glass relative overflow-hidden rounded-card",
        tone === "dark" && "glass-dark",
        className,
      )}
      {...props}
    >
      {rim ? (
        <div
          aria-hidden
          className="glass-rim pointer-events-none absolute inset-0 rounded-[inherit]"
        />
      ) : null}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0 rounded-[inherit] bg-gradient-to-br to-transparent mix-blend-soft-light",
          tone === "dark" ? "from-white/10" : "from-white/40",
        )}
      />
      {children}
    </div>
  );
}
