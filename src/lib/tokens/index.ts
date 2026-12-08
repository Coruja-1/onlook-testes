/**
 * Typed mirror of the design tokens defined in `src/app/globals.css`.
 *
 * The CSS variables are the source of truth. This map exists for code that
 * needs a raw token value (canvas, shaders, inline styles).
 */
export const tokens = {
  color: {
    background: "hsl(var(--background))",
    foreground: "hsl(var(--foreground))",
    card: "hsl(var(--card))",
    cardForeground: "hsl(var(--card-foreground))",
    popover: "hsl(var(--popover))",
    popoverForeground: "hsl(var(--popover-foreground))",
    primary: "hsl(var(--primary))",
    primaryForeground: "hsl(var(--primary-foreground))",
    secondary: "hsl(var(--secondary))",
    secondaryForeground: "hsl(var(--secondary-foreground))",
    muted: "hsl(var(--muted))",
    mutedForeground: "hsl(var(--muted-foreground))",
    accent: "hsl(var(--accent))",
    accentForeground: "hsl(var(--accent-foreground))",
    destructive: "hsl(var(--destructive))",
    destructiveForeground: "hsl(var(--destructive-foreground))",
    border: "hsl(var(--border))",
    input: "hsl(var(--input))",
    ring: "hsl(var(--ring))",
  },
  radius: "var(--radius)",
  glass: {
    background: "rgb(var(--glass-bg))",
    border: "rgb(var(--glass-border))",
    blur: "var(--glass-blur)",
    shadow: "var(--shadow-glass)",
  },
} as const;
