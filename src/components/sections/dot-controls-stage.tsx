"use client";

import * as React from "react";

import { DotGrid } from "@/components/ui/dot-grid";
import { DotSlider } from "@/components/ui/dot-slider";
import { SweepLink } from "@/components/ui/sweep-link";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { FONT_ICON, SUN_ICON, VOLUME_ICON } from "@/lib/dot-icons";

/**
 * Stage for the dot-slider rebuild (reference: filipz / YPPOKJN).
 *
 * Concepts: dot-matrix-slider, invert-on-fill (icon dots swap colour inside the
 * fill), value-driven-theme (brightness crosses 50% and the stage flips scheme),
 * staggered-ease-in (800ms easeOutCubic, 150ms stagger), sweep-highlight.
 *
 * Deviations from the pen:
 * - theme is scoped to this stage (`data-theme` + CSS vars here), not `html`,
 *   so the page keeps its own light/dark setting;
 * - third-party fonts and the autoplay mp3 are gone; text inherits the project
 *   font stack and audio only mounts when `audioSrc` is given;
 * - prefers-reduced-motion jumps straight to the target values.
 */

const TEXT_SIZES = [10, 12, 14, 16, 18, 20, 22] as const;
const TARGETS = { brightness: 68, volume: 45, text: 2 } as const;
const INTRO = { duration: 800, stagger: 150, delay: 300 } as const;

const easeOutCubic = (x: number) => 1 - (1 - x) ** 3;

type Variables = React.CSSProperties & Record<`--${string}`, string>;

export function DotControlsStage({
  audioSrc,
}: {
  /** Optional track; the volume slider drives it when present. */
  audioSrc?: string;
}) {
  const reduceMotion = usePrefersReducedMotion();
  const [brightness, setBrightness] = React.useState(0);
  const [volume, setVolume] = React.useState(0);
  const [textIndex, setTextIndex] = React.useState(0);
  const audioRef = React.useRef<HTMLAudioElement>(null);

  const light = brightness > 50;
  const lift = 95 - (1 - brightness / 100) * 20;

  React.useEffect(() => {
    let raf = 0;
    const timers: number[] = [];

    if (reduceMotion) {
      // Agendar em vez de escrever no corpo do efeito: o alvo entra no
      // próximo quadro, sem render em cascata.
      raf = window.requestAnimationFrame(() => {
        setBrightness(TARGETS.brightness);
        setVolume(TARGETS.volume);
        setTextIndex(TARGETS.text);
      });
      return () => window.cancelAnimationFrame(raf);
    }

    let start = 0;

    const frame = (now: number) => {
      if (!start) start = now;
      const elapsed = now - start;
      const step = (delay: number) =>
        easeOutCubic(Math.min(1, Math.max(0, (elapsed - delay) / INTRO.duration)));
      setBrightness(TARGETS.brightness * step(0));
      setVolume(TARGETS.volume * step(INTRO.stagger));
      setTextIndex(TARGETS.text * step(INTRO.stagger * 2));
      if (elapsed < INTRO.duration + INTRO.stagger * 2) {
        raf = window.requestAnimationFrame(frame);
      }
    };

    timers.push(window.setTimeout(() => (raf = window.requestAnimationFrame(frame)), INTRO.delay));
    // Fallback: um Frame sem compositor (Onlook parado, aba oculta) pode nunca
    // entregar rAF. Sem isto a intro fica presa em 0 e o stage aparece vazio.
    timers.push(
      window.setTimeout(() => {
        setBrightness(TARGETS.brightness);
        setVolume(TARGETS.volume);
        setTextIndex(TARGETS.text);
      }, INTRO.delay + INTRO.duration + INTRO.stagger * 2 + 400),
    );
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      window.cancelAnimationFrame(raf);
    };
  }, [reduceMotion]);

  React.useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume / 100;
  }, [volume, audioSrc]);

  const variables: Variables = {
    "--stage-bg": light ? `hsl(223 10% ${lift}%)` : "#000000",
    "--stage-fg": light ? "hsl(223 10% 15%)" : "#ffffff",
    "--dot-bg": light ? "#222222" : "#333333",
    "--dot-fg": "#ffffff",
    "--dot-grid": light ? "rgb(0 0 0 / 0.07)" : "rgb(255 255 255 / 0.15)",
    "--dot-accent": "hsl(0 80% 55%)",
    "--stage-text": `${TEXT_SIZES[Math.round(textIndex)] ?? TEXT_SIZES[0]}px`,
  };

  const textSize = "text-[length:var(--stage-text)]";

  return (
    <section id="dot-controls" className="relative isolate w-full px-6 py-24">
      <div className="mx-auto w-full max-w-5xl">
        <h2 className="text-2xl font-semibold tracking-tight">Dot controls</h2>
        <p className="mt-2 max-w-prose text-sm text-muted-foreground">
          Três sliders de matriz de pontos. O brilho troca o esquema de cor quando
          passa de 50%, o volume alimenta o áudio quando há faixa, e o tamanho do
          texto redimensiona só a tipografia. Arraste, ou use setas, Page e Home/End.
        </p>

        <div
          data-theme={light ? "light" : "dark"}
          style={variables}
          className="relative mt-8 h-[640px] overflow-hidden rounded-card border border-black/10 bg-[color:var(--stage-bg)] text-[color:var(--stage-fg)] motion-safe:transition-colors motion-safe:duration-300 dark:border-white/10"
        >
          <DotGrid className="z-0" />

          <div className="relative z-10 flex h-full flex-col justify-between p-8">
            <div className={`flex items-start justify-between gap-6 ${textSize}`}>
              <div className="tracking-[0.06em]">
                <p className="font-semibold">Sinal de áudio</p>
                <p className="mt-1 opacity-70">Matriz de pontos · canvas</p>
              </div>
              <div className="flex items-center gap-2 tracking-[0.06em]">
                <span
                  aria-hidden
                  className="inline-block size-[0.6em] rounded-full bg-[color:var(--stage-fg)] motion-safe:transition-colors motion-safe:duration-300"
                />
                <p aria-live="polite">{light ? "LIGHT MODE" : "DARK MODE"}</p>
              </div>
            </div>

            <div className={`flex flex-wrap items-start justify-center gap-10 ${textSize}`}>
              <DotSlider
                label="Brightness"
                value={brightness}
                onChange={setBrightness}
                icon={SUN_ICON}
                format={(v) => `${Math.round(v)}%`}
              />
              <DotSlider
                label="Volume"
                value={volume}
                onChange={setVolume}
                icon={VOLUME_ICON}
                format={(v) => `${Math.round(v)}%`}
              />
              <DotSlider
                label="Font size"
                value={textIndex}
                onChange={setTextIndex}
                min={0}
                max={TEXT_SIZES.length - 1}
                icon={FONT_ICON}
                format={(v) => `${TEXT_SIZES[Math.round(v)] ?? TEXT_SIZES[0]}px`}
              />
            </div>

            <div className={`flex flex-wrap items-end justify-between gap-6 ${textSize}`}>
              <p className="max-w-[34ch] tracking-[0.06em] opacity-70">
                Silêncio dá forma ao som como a escuridão dá forma à luz.
              </p>
              <p className="tracking-[0.06em] opacity-70">
                Componente <SweepLink href="#dot-controls">dot-slider</SweepLink>
              </p>
            </div>
          </div>

          {audioSrc ? (
            <audio ref={audioRef} src={audioSrc} loop preload="none" className="hidden" />
          ) : null}
        </div>
      </div>
    </section>
  );
}
