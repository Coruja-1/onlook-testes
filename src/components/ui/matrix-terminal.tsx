"use client";

import * as React from "react";

import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { cn } from "@/lib/utils";

/**
 * Self-typing phosphor terminal on canvas.
 * Rebuild of CodePen "Old School Script Relay" (tmrDevelops): the canvas
 * types out its own source, char by char, with glow, fade trail, block
 * cursor and follow-tail scrolling.
 *
 * Deviations from the reference (same pixels, less waste):
 * - canvas fills its container, not `window`;
 * - the rAF loop stops on the last char (reference kept repainting);
 * - static full render under `prefers-reduced-motion`;
 * - loop pauses offscreen (IntersectionObserver) and resumes on return;
 * - DPR fixed at 1: `shadowBlur` glow cost scales with backing store.
 */
const FONT = "15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
const LINE_H = 18;
const PAD = 24;
const FADE = "hsla(0,0%,0%,0.4)";
const DIM = "hsla(120,100%,20%,1)";
const BRIGHT = "hsla(120,100%,50%,1)";
const GLOW = "hsla(120,100%,50%,0.5)";

const DEFAULT_RELAY_CODE = String.raw`//BEGIN SCRIPT RELAY TO CODEPEN.IO...
_s = db.querySelectorAll("script")[1].innerHTML.split("\n");
x = 0;
y = 1;
c.width = w = window.innerWidth;
c.height = h = _s.length*20;
db.style.margin = 0;
db.style.background = "hsla(0,0%,0%,1)";
db.style.overflow = "hidden";
$.textBaseline = "top";
$.font = "1.1em monospace";
//PAUSE RELAY: DRAW INSPECTOR GADGET...
/*
                ___
         _..--"\  §|§""--.._
      .-'       \  |        §'-.
     /           \_|___...----'§\
    |__,,..--""§§(_)--..__      |
    '\     _.--'§.I._     ''--..'
      §''"§,#TMR/_|_\###,---'§
        ,#'  _.:§___§:-._ '#,
       #'  ,~'-;(oIo);-'~, '#
       #   §~-(  |    )=~§  #
       #       | |_  |      #
       #       ; ._. ;      #
       #  _..-;|\ - /|;-._  #
       #-'   /_ \\_// _\  '-#
     /§#    ; /__\-'__\;    #§\
    ;  #\.--|  |O  O   |'-./#  ;
    |__#/   \ _;O__O___/   \#__|
     | #\    [I_[_]__I]    /# |
     \_(#   /  |O  O   \   #)_/
           /   |        \
          /    |         \
         /    /\          \
        /     | §\         ;
       ;      \   '.       |
        \-._.__\     \_..-'/
         '.\  \-.._.-/  /'§
            \_.\    /._/
             \_.;  ;._/
           .-'-./  \.-'-.
          (___.'    '.___)
*/
//RESUME SCRIPT RELAY...
resume = function(){
  $.globalCompositeOperation = "source-over";
  $.shadowBlur = 0; $.fillStyle = "hsla(0,0%,0%,0.4)";
  $.fillRect(0,0,w,h);
  $.shadowColor = "hsla(120,100%,50%,0.5)";
  $.shadowBlur = 9; $.fillStyle = "hsla(120,100%,20%,1)";
  $.globalCompositeOperation = "lighter";
  _s.forEach(function(t, i) {
    if (i <= y) {
      if (i == y) { t = t.substr(0, x); }
      $.fillText(t, 100, 100+i*16);
    }
  });
  $.fillStyle = "hsla(120,100%,50%,1)";
  $.fillRect(100+$.measureText(_s[y].substr(0, x)).width, 102+y*16, 10, 14);
  x++;
  if (x >= _s[y].length) { y++; x = 0; }
  if (y*16 > innerHeight-200) { $.translate(0, -0.5); }
  if (y >= _s.length-1) { window.clearInterval(); }
}
relay();
//END SCRIPT RELAY _`.replaceAll("§", "`");

export type MatrixTerminalProps = React.ComponentProps<"div"> & {
  /** Lines typed by the relay. Defaults to the original pen's own script. */
  code?: string;
  /** Chars revealed per frame. Reference uses 1. */
  charsPerTick?: number;
  /** Accessible name for the canvas figure. */
  label?: string;
};

export function MatrixTerminal({
  className,
  code = DEFAULT_RELAY_CODE,
  charsPerTick = 1,
  label = "Terminal fosforescente digitando código sozinho",
  ...props
}: MatrixTerminalProps) {
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const reduceMotion = usePrefersReducedMotion();
  const lines = React.useMemo(() => code.split("\n"), [code]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const state = { x: 0, y: 0, offset: 0, raf: 0, visible: true, settle: -1 };
    let w = 0;
    let h = 0;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      w = Math.max(1, Math.floor(rect.width));
      h = Math.max(1, Math.floor(rect.height));
      canvas.width = w;
      canvas.height = h;
      paint(true);
    };

    const paint = (staticFrame = false) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      if (staticFrame) {
        ctx.fillStyle = "hsla(0,0%,0%,1)";
        ctx.fillRect(0, 0, w, h);
      } else {
        // Rastro fósforo: fade parcial em vez de clear (como o original).
        ctx.fillStyle = FADE;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.save();
      ctx.translate(0, -state.offset);
      ctx.font = FONT;
      ctx.textBaseline = "top";
      ctx.shadowColor = GLOW;
      ctx.shadowBlur = 9;
      ctx.fillStyle = DIM;
      ctx.globalCompositeOperation = "lighter";
      const last = staticFrame ? lines.length - 1 : state.y;
      for (let i = 0; i <= last; i += 1) {
        const text = i === state.y && !staticFrame ? lines[i].slice(0, state.x) : lines[i];
        ctx.fillText(text ?? "", PAD, PAD + i * LINE_H);
      }
      const cursorLine = staticFrame ? lines[lines.length - 1] : lines[state.y].slice(0, state.x);
      const cursorX = PAD + ctx.measureText(cursorLine ?? "").width;
      const cursorY = PAD + (staticFrame ? lines.length - 1 : state.y) * LINE_H + 2;
      ctx.shadowBlur = 0;
      ctx.fillStyle = BRIGHT;
      ctx.fillRect(cursorX, cursorY, 10, 14);
      ctx.restore();
    };

    const tick = () => {
      state.raf = window.requestAnimationFrame(tick);
      if (!state.visible || document.hidden) return;
      if (state.settle >= 0) {
        // Assentamento: o fade lava os fantasmas do rastro e o scroll
        // termina de convergir antes do frame final nítido.
        paint();
        state.settle += 1;
        if (state.settle > 24) {
          state.y = lines.length - 1;
          state.x = (lines[state.y] ?? "").length;
          state.offset = Math.max(0, PAD + state.y * LINE_H - (h - 64));
          paint(true);
          window.cancelAnimationFrame(state.raf);
          return;
        }
      } else {
        paint();
        const line = lines[state.y] ?? "";
        state.x += charsPerTick;
        if (state.x >= line.length) {
          state.x = 0;
          state.y += 1;
          if (state.y >= lines.length) {
            state.y = lines.length - 1;
            state.x = (lines[state.y] ?? "").length;
            state.settle = 0;
          }
        }
      }
      const target = Math.max(0, PAD + state.y * LINE_H - (h - 64));
      state.offset += (target - state.offset) * 0.12;
    };

    if (reduceMotion) {
      resize();
      state.y = lines.length - 1;
      state.x = (lines[state.y] ?? "").length;
      state.offset = Math.max(0, PAD + state.y * LINE_H - (h - 64));
      paint(true);
      return () => {};
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        state.visible = entry?.isIntersecting ?? true;
      },
      { threshold: 0 },
    );
    io.observe(wrap);
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();
    state.raf = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(state.raf);
      io.disconnect();
      ro.disconnect();
    };
  }, [lines, charsPerTick, reduceMotion]);

  return (
    <div
      ref={wrapRef}
      role="img"
      aria-label={label}
      className={cn(
        "relative isolate h-[420px] w-full overflow-hidden rounded-2xl border bg-black",
        "[content-visibility:auto] [contain-intrinsic-size:auto_none_auto_420px]",
        className,
      )}
      {...props}
    >
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />
      {/* Fallback AT: canvas-html é volátil (guia Modern Web Guidance com gate),
          então o texto vai em <pre> oculto em vez de API experimental. */}
      <pre className="sr-only">{code}</pre>
    </div>
  );
}
