"use client";

import * as React from "react";

import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { cn } from "@/lib/utils";

type BeamParticlesProps = {
  /** Extra emission while the beam splits a card. */
  active?: boolean;
  /** Stops the loop; one static frame stays on screen. */
  paused?: boolean;
  className?: string;
  /** Ambient particles at rest. The beam adds up to `activeBudget` on top. */
  budget?: number;
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  decay: number;
  phase: number;
  twinkle: number;
  beam: boolean;
};

const AMBIENT_BUDGET = 56;
const ACTIVE_BUDGET = 120;
const PARTICLE_FPS = 30;

function makeSprite() {
  const size = 32;
  const sprite = document.createElement("canvas");
  sprite.width = size;
  sprite.height = size;
  const ctx = sprite.getContext("2d");
  if (!ctx) return sprite;

  const half = size / 2;
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
  gradient.addColorStop(0.3, "rgba(196, 181, 253, 0.8)");
  gradient.addColorStop(0.7, "rgba(139, 92, 246, 0.4)");
  gradient.addColorStop(1, "rgba(139, 92, 246, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  return sprite;
}

export function BeamParticles({
  active = false,
  paused = false,
  className,
  budget = AMBIENT_BUDGET,
}: BeamParticlesProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const activeRef = React.useRef(active);
  const pausedRef = React.useRef(paused);
  const reduced = usePrefersReducedMotion();
  const reducedRef = React.useRef(reduced);

  React.useEffect(() => {
    activeRef.current = active;
  }, [active]);

  React.useEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);

  const budgets = React.useMemo(
    () => ({
      ambient: Math.max(1, Math.round(budget)),
      active: Math.max(1, Math.round(budget + ACTIVE_BUDGET)),
    }),
    [budget],
  );

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    const sprite = makeSprite();
    const particles: Particle[] = [];
    let width = 0;
    let height = 0;
    let dpr = 1;
    let raf = 0;
    let last = 0;
    let lastDraw = 0;
    let emit = 0;

    const random = (min: number, max: number) =>
      min + Math.random() * (max - min);

    const spawnAmbient = (initial = false) => {
      particles.push({
        x: random(0, width),
        y: random(0, height),
        vx: random(4, 18),
        vy: random(-4, 4),
        radius: random(0.5, 1.5),
        alpha: random(0.12, 0.5),
        decay: 0,
        phase: random(0, Math.PI * 2),
        twinkle: random(0.4, 1.2),
        beam: false,
      });
      if (!initial) {
        const ambient = particles.filter((particle) => !particle.beam);
        if (ambient.length > budgets.ambient) {
          const index = particles.indexOf(ambient[0]);
          if (index >= 0) particles.splice(index, 1);
        }
      }
    };

    const spawnBeam = () => {
      particles.push({
        x: width / 2 + random(-2, 2),
        y: random(0, height),
        vx: random(40, 170),
        vy: random(-18, 18),
        radius: random(0.6, 2),
        alpha: random(0.5, 1),
        decay: random(0.35, 0.9),
        phase: random(0, Math.PI * 2),
        twinkle: random(2, 5),
        beam: true,
      });

      if (particles.filter((particle) => particle.beam).length > budgets.active) {
        const index = particles.findIndex((particle) => particle.beam);
        if (index >= 0) particles.splice(index, 1);
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      particles.length = 0;
      for (let index = 0; index < budgets.ambient; index += 1) {
        spawnAmbient(true);
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";

      for (const particle of particles) {
        if (particle.alpha <= 0.01) continue;
        ctx.globalAlpha = Math.max(0, Math.min(1, particle.alpha));
        ctx.drawImage(
          sprite,
          particle.x - particle.radius,
          particle.y - particle.radius,
          particle.radius * 2,
          particle.radius * 2,
        );
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    };

    const step = (dt: number) => {
      const boosted = activeRef.current;

      for (const particle of particles) {
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.phase += particle.twinkle * dt * 4;

        if (particle.beam) {
          particle.alpha -= particle.decay * dt;
        } else {
          particle.alpha =
            0.22 +
            0.18 * Math.sin(particle.phase) +
            (boosted ? 0.16 : 0);
        }

        if (
          particle.x > width + 8 ||
          particle.y < -8 ||
          particle.y > height + 8 ||
          particle.alpha <= 0
        ) {
          if (particle.beam) {
            particle.x = width / 2 + random(-2, 2);
            particle.y = random(0, height);
            particle.vx = random(40, 170);
            particle.vy = random(-18, 18);
            particle.radius = random(0.6, 2);
            particle.alpha = random(0.5, 1);
            particle.decay = random(0.35, 0.9);
          } else {
            particle.x = -8;
            particle.y = random(0, height);
            particle.vx = random(4, 18);
            particle.vy = random(-4, 4);
            particle.alpha = random(0.12, 0.5);
          }
        }
      }

      if (activeRef.current) {
        emit += dt * (reducedRef.current ? 0 : 150);
        while (emit >= 1) {
          spawnBeam();
          emit -= 1;
        }
      } else {
        emit = 0;
      }
    };

    const frame = (now: number) => {
      raf = 0;
      if (pausedRef.current || reducedRef.current || document.hidden) {
        draw();
        return;
      }

      if (now - lastDraw >= 1000 / PARTICLE_FPS) {
        const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / PARTICLE_FPS;
        last = now;
        lastDraw = now;
        step(dt);
        draw();
      }

      raf = window.requestAnimationFrame(frame);
    };

    const start = () => {
      if (raf) return;
      last = 0;
      raf = window.requestAnimationFrame(frame);
    };

    const stop = () => {
      if (!raf) return;
      window.cancelAnimationFrame(raf);
      raf = 0;
      draw();
    };

    const onReducedChange = () => {
      reducedRef.current = reducedMotion.matches;
      if (reducedMotion.matches) stop();
      else if (!pausedRef.current) start();
    };

    const onVisibility = () => {
      if (document.hidden) stop();
      else if (!pausedRef.current && !reducedMotion.matches) start();
    };

    pausedRef.current = paused;

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    draw();

    if (!paused && !reducedMotion.matches) start();

    reducedMotion.addEventListener("change", onReducedChange);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.cancelAnimationFrame(raf);
      observer.disconnect();
      reducedMotion.removeEventListener("change", onReducedChange);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [budgets, paused]);

  React.useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={cn("pointer-events-none size-full", className)}
      data-beam-particles={active ? "active" : "ambient"}
    />
  );
}
