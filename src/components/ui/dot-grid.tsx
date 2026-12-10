import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Dotted backdrop from the reference pen: a 30px SVG pattern of 1px dots.
 * The dot colour comes from `--dot-grid`, so the stage theme drives it.
 */
export function DotGrid({
  className,
  size = 30,
  inset = 2,
  radius = 1,
  ...props
}: React.ComponentProps<"svg"> & {
  /** Cell size in px. */
  size?: number;
  /** Dot offset inside the cell, matching the pen. */
  inset?: number;
  radius?: number;
}) {
  const generated = React.useId();
  const patternId = `dot-grid-${generated.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <svg
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 size-full", className)}
      {...props}
    >
      <defs>
        <pattern
          id={patternId}
          width={size}
          height={size}
          patternUnits="userSpaceOnUse"
        >
          <circle cx={inset} cy={inset} r={radius} fill="var(--dot-grid)" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}
