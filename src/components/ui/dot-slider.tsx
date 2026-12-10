"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Vertical dot-matrix slider.
 * Rebuild of the "Dot Controls" pen (filipz / YPPOKJN).
 *
 * Concepts: dot-matrix-slider -> large-scene-rendering (canvas), slot-de-conteudo
 * (icon rows as prop), token-mapping (dot colours come from CSS variables).
 *
 * Deviations from the reference:
 * - keyboard: role="slider" with arrows, Page, Home/End (the pen was pointer-only);
 * - redraw happens on value/geometry change, not in a free-running loop;
 * - DPR capped at 2, so a 3x display does not pay 9x the fill cost;
 * - colours read from computed style once per draw, so themes flow through tokens.
 */

const COLS = 15;
const ROWS = 30;
const ICON_ANCHOR = 0.6;

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

export type DotSliderProps = Omit<React.ComponentProps<"div">, "onChange"> & {
  value: number;
  onChange: (value: number) => void;
  label: string;
  min?: number;
  max?: number;
  step?: number;
  /** Rows of '#' and '.'; cropped to the grid exactly like the reference. */
  icon?: readonly string[];
  /** Display text under the slider. Defaults to the raw value. */
  format?: (value: number) => string;
  disabled?: boolean;
};

export function DotSlider({
  value,
  onChange,
  label,
  min = 0,
  max = 100,
  step = 1,
  icon,
  format,
  disabled = false,
  className,
  ...props
}: DotSliderProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = React.useState(false);

  const draw = React.useCallback(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = root.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const styles = getComputedStyle(root);
    const bgColor = styles.getPropertyValue("--dot-bg").trim() || "#222222";
    const fgColor = styles.getPropertyValue("--dot-fg").trim() || "#ffffff";

    const cellW = w / COLS;
    const cellH = h / ROWS;
    const radius = Math.min(cellW, cellH) * 0.3;
    const fillHeight = h * clamp((value - min) / (max - min || 1), 0, 1);

    const iconRows = icon?.length ?? 0;
    const iconCols = icon?.[0]?.length ?? 0;
    const iconStartRow = Math.floor(ROWS * ICON_ANCHOR) - Math.floor(iconRows / 2);
    const iconStartCol = Math.floor((COLS - iconCols) / 2);

    ctx.beginPath();
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        const x = col * cellW + cellW / 2;
        const y = row * cellH + cellH / 2;
        const filled = h - y <= fillHeight;

        const ir = row - iconStartRow;
        const ic = col - iconStartCol;
        const inIcon =
          icon !== undefined &&
          ir >= 0 &&
          ir < iconRows &&
          ic >= 0 &&
          ic < iconCols &&
          icon[ir][ic] === "#";

        // Icon dots invert against the fill and grow slightly, as in the pen.
        ctx.beginPath();
        ctx.arc(x, y, inIcon ? radius * 1.1 : radius, 0, Math.PI * 2);
        if (inIcon) {
          ctx.fillStyle = filled ? bgColor : fgColor;
        } else {
          ctx.fillStyle = filled ? fgColor : bgColor;
        }
        ctx.fill();
      }
    }
  }, [icon, max, min, value]);

  React.useEffect(() => {
    draw();
  }, [draw]);

  React.useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new ResizeObserver(draw);
    observer.observe(root);
    return () => observer.disconnect();
  }, [draw]);

  const setFromClientY = React.useCallback(
    (clientY: number) => {
      const root = rootRef.current;
      if (!root) return;
      const rect = root.getBoundingClientRect();
      const ratio = clamp((rect.bottom - clientY) / rect.height, 0, 1);
      const raw = min + ratio * (max - min);
      const snapped = Math.round(raw / step) * step;
      onChange(clamp(snapped, min, max));
    },
    [max, min, onChange, step],
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    setFromClientY(event.clientY);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || !dragging) return;
    setFromClientY(event.clientY);
  };

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setDragging(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const big = Math.max(step, (max - min) / 10);
    let next: number | null = null;
    switch (event.key) {
      case "ArrowUp":
      case "ArrowRight":
        next = value + step;
        break;
      case "ArrowDown":
      case "ArrowLeft":
        next = value - step;
        break;
      case "PageUp":
        next = value + big;
        break;
      case "PageDown":
        next = value - big;
        break;
      case "Home":
        next = min;
        break;
      case "End":
        next = max;
        break;
      default:
        return;
    }
    event.preventDefault();
    onChange(clamp(Math.round(next / step) * step, min, max));
  };

  const display = format ? format(value) : String(Math.round(value));

  return (
    // Base fixa de 12px: a geometria do controle é em e não pode seguir o
    // tamanho de texto do stage. Só rótulo e valor escalam.
    <div className={cn("flex flex-col items-center gap-2 text-[12px]", className)} {...props}>
      <div
        ref={rootRef}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={display}
        aria-disabled={disabled || undefined}
        aria-orientation="vertical"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={handleKeyDown}
        className={cn(
          "relative h-[22em] w-[10.5em] touch-none select-none rounded-sm outline-none",
          "focus-visible:ring-2 focus-visible:ring-[var(--dot-accent)] focus-visible:ring-offset-4 focus-visible:ring-offset-transparent",
          disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
        )}
      >
        <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />
      </div>
      <div className="mt-1 text-[length:var(--stage-text,0.92em)] uppercase tracking-[0.08em]">{label}</div>
      <div className="text-[length:var(--stage-text,1em)] tabular-nums text-[color:var(--dot-accent)]">
        {display}
      </div>
    </div>
  );
}
