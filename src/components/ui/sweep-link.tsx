import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Link whose highlight sweeps in from the left and inverts against the text.
 * From the reference pen: `a::after` grows to 100% width and the anchor blends
 * with `difference`, so the label reads as a cut-out.
 *
 * Concept: sweep-highlight -> motion (width transition) + visual-effects (blend).
 * Different from the pen: keyboard focus runs the same sweep, and reduced motion
 * drops the transition.
 */
export function SweepLink({
  className,
  children,
  ...props
}: React.ComponentProps<"a">) {
  return (
    <a
      className={cn(
        "group relative isolate inline-block font-bold no-underline",
        "text-[color:var(--stage-fg,currentColor)] transition-colors duration-300",
        "hover:mix-blend-difference hover:text-[color:var(--stage-bg,black)]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-2",
        "motion-reduce:transition-none",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden
        className={cn(
          "absolute inset-0 -z-10 w-0 bg-[color:var(--stage-fg,currentColor)]",
          "transition-[width] duration-300 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)]",
          "group-hover:w-full group-focus-visible:w-full motion-reduce:transition-none",
        )}
      />
      {children}
    </a>
  );
}
