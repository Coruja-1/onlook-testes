"use client";

import * as React from "react";

import { BeamParticles } from "@/components/ui/beam-particles";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { generateCodeFragment } from "@/lib/code-fragment";
import { cn } from "@/lib/utils";

export type BeamSliderItem = {
  id?: string;
  /** Name read by assistive technology. */
  label?: string;
  /** Visible layer, right of the beam. */
  content: React.ReactNode;
  /** Revealed layer; defaults to a generated code fragment. */
  back?: React.ReactNode;
};

export type BeamSliderProps = {
  items?: BeamSliderItem[];
  className?: string;
  itemWidth?: number;
  itemHeight?: number;
  gap?: number;
  /** Auto speed in px/s. Drag inertia and friction act on top of it. */
  speed?: number;
  defaultPaused?: boolean;
  initialDirection?: 1 | -1;
  controls?: boolean;
  label?: string;
  /** Called when the split state changes; useful for external effects. */
  onScanningChange?: (scanning: boolean) => void;
};

const MIN_SPEED = 30;
const FRICTION = 0.95;
const MIN_DRAG_SPEED = 30;
const MAX_DRAG_SPEED = 2000;

const demoCards = [
  {
    name: "Aurea",
    number: "4532 8910 3347 4829",
    holder: "Rafael Mendes",
    gradient:
      "linear-gradient(135deg, hsl(var(--glow-warm) / 0.9), hsl(var(--glow-warm) / 0.25) 55%, hsl(var(--stage)))",
  },
  {
    name: "Nimbus",
    number: "5210 7744 0812 9930",
    holder: "Ana Prado",
    gradient:
      "linear-gradient(135deg, hsl(var(--glow-cool) / 0.9), hsl(var(--glow-cool) / 0.2) 58%, hsl(var(--stage)))",
  },
  {
    name: "Vertex",
    number: "4021 8890 6634 1177",
    holder: "Lia Costa",
    gradient:
      "linear-gradient(135deg, hsl(var(--gold) / 0.95), hsl(var(--gold) / 0.25) 60%, hsl(var(--stage)))",
  },
  {
    name: "Stratus",
    number: "6014 2388 5520 7731",
    holder: "Theo Alves",
    gradient:
      "linear-gradient(135deg, hsl(var(--primary) / 0.95), hsl(var(--glow-cool) / 0.35) 62%, hsl(var(--stage)))",
  },
  {
    name: "Halo",
    number: "3770 1245 9988 2043",
    holder: "Mara Lins",
    gradient:
      "linear-gradient(135deg, hsl(var(--stage-foreground) / 0.85), hsl(var(--muted-foreground) / 0.35) 60%, hsl(var(--stage)))",
  },
];

const DEFAULT_ITEMS: BeamSliderItem[] = demoCards.map((card) => ({
  id: card.name.toLowerCase(),
  label: `${card.name}, cartão de ${card.holder}`,
  content: (
    <div
      className="flex h-full flex-col justify-between p-5 text-white"
      style={{ backgroundImage: card.gradient }}
    >
      <div className="flex items-start justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/85">
          {card.name}
        </span>
        <span className="text-[10px] uppercase tracking-[0.18em] text-white/60">
          beam
        </span>
      </div>
      <div className="font-mono text-[13px] tracking-[0.14em] text-white/95">
        {card.number}
      </div>
      <div className="flex items-end justify-between text-[10px] uppercase tracking-[0.1em] text-white/70">
        <span>{card.holder}</span>
        <span>09/29</span>
      </div>
    </div>
  ),
}));

function CodeBack({
  index,
  width,
  height,
}: {
  index: number;
  width: number;
  height: number;
}) {
  const text = React.useMemo(
    () =>
      generateCodeFragment({
        width: Math.max(20, Math.floor(width / 6)),
        height: Math.max(8, Math.floor(height / 12)),
        seed: index + 3,
      }),
    [index, width, height],
  );

  return (
    <div
      aria-hidden
      className="absolute inset-0 overflow-hidden rounded-[inherit] px-2 py-2 font-mono text-[10px] leading-[12px] text-[hsl(var(--beam)/0.6)] [mask-image:linear-gradient(to_right,black,black_55%,transparent)]"
    >
      <span className="beam-code-flicker block whitespace-pre">{text}</span>
    </div>
  );
}

export function BeamSlider({
  items,
  className,
  itemWidth = 320,
  itemHeight = 200,
  gap = 48,
  speed = 120,
  defaultPaused = false,
  initialDirection = -1,
  controls = true,
  label = "Slides com efeito de feixe",
  onScanningChange,
}: BeamSliderProps) {
  const sourceItems = items && items.length > 0 ? items : DEFAULT_ITEMS;
  const step = itemWidth + gap;
  const cycle = sourceItems.length * step;
  const reduced = usePrefersReducedMotion();

  const [containerWidth, setContainerWidth] = React.useState(0);
  const [paused, setPaused] = React.useState(defaultPaused);
  const [dragging, setDragging] = React.useState(false);
  const [direction, setDirection] = React.useState<1 | -1>(initialDirection);
  const [inView, setInView] = React.useState(false);
  const [hidden, setHidden] = React.useState(false);
  const [scanning, setScanning] = React.useState(false);

  const windowRef = React.useRef<HTMLDivElement>(null);
  const trackRef = React.useRef<HTMLDivElement>(null);
  const speedLabelRef = React.useRef<HTMLSpanElement>(null);
  const itemRefs = React.useRef<Array<HTMLDivElement | null>>([]);
  const splits = React.useRef<number[]>([]);

  const widthRef = React.useRef(0);
  const positionRef = React.useRef(0);
  const velocityRef = React.useRef(speed);
  const directionRef = React.useRef<1 | -1>(initialDirection);
  const pausedRef = React.useRef(defaultPaused);
  const draggingRef = React.useRef(false);
  const scanningRef = React.useRef(false);
  const measuredRef = React.useRef(false);
  const pointerRef = React.useRef({
    id: -1,
    x: 0,
    time: 0,
    velocity: 0,
  });

  const copies = React.useMemo(() => {
    if (containerWidth <= 0) return 1;
    return Math.max(1, Math.ceil(containerWidth / cycle) + 1);
  }, [containerWidth, cycle]);

  const repeated = React.useMemo(
    () =>
      Array.from({ length: copies }, (_, copy) =>
        sourceItems.map((item, index) => ({
          ...item,
          key: `${item.id ?? "beam-item"}-${copy}-${index}`,
          duplicate: copy > 0,
          index,
        })),
      ).flat(),
    [sourceItems, copies],
  );

  React.useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  React.useEffect(() => {
    directionRef.current = direction;
  }, [direction]);

  const applyFrame = React.useCallback(() => {
    const track = trackRef.current;
    if (!track) return;

    track.style.transform = `translate3d(${positionRef.current}px, 0, 0)`;

    if (speedLabelRef.current) {
      const speed = String(Math.round(velocityRef.current));
      if (speedLabelRef.current.textContent !== speed) {
        speedLabelRef.current.textContent = speed;
      }
    }

    const beam = widthRef.current / 2;
    let nextScanning = false;

    for (let index = 0; index < repeated.length; index += 1) {
      const node = itemRefs.current[index];
      if (!node) continue;

      const left = positionRef.current + index * step;
      const split = Math.min(
        100,
        Math.max(0, ((beam - left) / itemWidth) * 100),
      );

      if (split > 0 && split < 100) nextScanning = true;

      const previous = splits.current[index] ?? -1;
      if (Math.abs(previous - split) > 0.05) {
        node.style.setProperty("--beam-split", `${split.toFixed(2)}%`);
        splits.current[index] = split;
      }
    }

    if (nextScanning !== scanningRef.current) {
      scanningRef.current = nextScanning;
      setScanning(nextScanning);
      onScanningChange?.(nextScanning);
    }
  }, [itemWidth, onScanningChange, repeated, step]);

  const applyFrameRef = React.useRef(applyFrame);

  React.useEffect(() => {
    applyFrameRef.current = applyFrame;
  }, [applyFrame]);

  const wrap = React.useCallback(() => {
    const width = widthRef.current;
    if (!width || cycle <= 0) return;

    if (positionRef.current <= -cycle) {
      positionRef.current += cycle;
    } else if (positionRef.current > 0) {
      positionRef.current -= cycle;
    }
  }, [cycle]);

  const wrapRef = React.useRef(wrap);

  React.useEffect(() => {
    wrapRef.current = wrap;
  }, [wrap]);

  const active = inView && !paused && !hidden && !reduced;

  React.useEffect(() => {
    if (!active) {
      applyFrameRef.current();
      return;
    }

    let raf = 0;
    let last = 0;

    const tick = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
      last = now;

      if (!draggingRef.current) {
        velocityRef.current = Math.max(
          MIN_SPEED,
          velocityRef.current * Math.pow(FRICTION, dt * 60),
        );
        positionRef.current +=
          velocityRef.current * directionRef.current * dt;
        wrapRef.current();
      }

      applyFrameRef.current();
      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [active]);

  React.useEffect(() => {
    const element = windowRef.current;
    if (!element) return;

    const measure = () => {
      const width = element.clientWidth;
      widthRef.current = width;
      setContainerWidth(width);

      if (!measuredRef.current) {
        measuredRef.current = true;
        positionRef.current = 0;
      }

      wrapRef.current();
      applyFrameRef.current();
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    const element = windowRef.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: "240px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    const sync = () => setHidden(document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  React.useEffect(() => {
    const element = trackRef.current;
    if (!element) return;

    const onWheel = (event: WheelEvent) => {
      const delta = event.shiftKey ? event.deltaY : event.deltaX;
      if (!delta) return;
      event.preventDefault();
      positionRef.current += delta;
      wrapRef.current();
      applyFrameRef.current();
    };

    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, []);

  const togglePaused = React.useCallback(() => {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
  }, []);

  const reset = React.useCallback(() => {
    positionRef.current = widthRef.current;
    velocityRef.current = speed;
    directionRef.current = -1;
    pausedRef.current = false;
    setDirection(-1);
    setPaused(false);
    applyFrameRef.current();
  }, [speed]);

  const flipDirection = React.useCallback(() => {
    directionRef.current = directionRef.current === 1 ? -1 : 1;
    setDirection(directionRef.current);
  }, []);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (event.target instanceof HTMLElement) {
      const control = event.target.closest("button, a");
      if (control) return;
    }

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointer events and some browsers throw; move handlers still work.
    }
    draggingRef.current = true;
    setDragging(true);
    pointerRef.current = {
      id: event.pointerId,
      x: event.clientX,
      time: performance.now(),
      velocity: 0,
    };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || event.pointerId !== pointerRef.current.id) {
      return;
    }

    const now = performance.now();
    const dt = Math.max(8, now - pointerRef.current.time) / 1000;
    const delta = event.clientX - pointerRef.current.x;

    positionRef.current += delta;
    pointerRef.current.velocity = delta / dt;
    pointerRef.current.x = event.clientX;
    pointerRef.current.time = now;

    wrapRef.current();
    applyFrameRef.current();
  };

  const finishDrag = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);

    const velocity = pointerRef.current.velocity;

    if (Math.abs(velocity) > MIN_DRAG_SPEED) {
      velocityRef.current = Math.min(MAX_DRAG_SPEED, Math.abs(velocity));
      directionRef.current = velocity > 0 ? 1 : -1;
      setDirection(directionRef.current);
    } else {
      velocityRef.current = speed;
    }

    pausedRef.current = false;
    setPaused(false);
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== pointerRef.current.id) return;
    finishDrag();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      positionRef.current +=
        event.key === "ArrowRight" ? step : -step;
      wrapRef.current();
      applyFrameRef.current();
    }

    if (event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      togglePaused();
    }
  };

  return (
    <div className={cn("relative", className)}>
      <div
        ref={windowRef}
        role="region"
        aria-roledescription="carrossel"
        aria-label={label}
        tabIndex={0}
        data-beam-paused={paused ? "true" : undefined}
        onKeyDown={onKeyDown}
        className="relative overflow-hidden rounded-card border border-white/10 bg-stage outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--beam))] focus-visible:ring-offset-2 focus-visible:ring-offset-stage"
        style={{ height: itemHeight + 112 }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_120%_at_50%_50%,hsl(var(--beam)/0.16),transparent_70%)]"
        />

        <div className="absolute inset-0 z-10 flex items-center overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_5%,black_95%,transparent)]">
          <div
            ref={trackRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onLostPointerCapture={finishDrag}
            onDragStart={(event) => event.preventDefault()}
            className={cn(
              "flex w-max shrink-0 select-none items-center will-change-transform",
              dragging ? "cursor-grabbing" : "cursor-grab",
            )}
            style={{ gap, touchAction: "pan-y" }}
          >
            {repeated.map((entry, index) => (
              <div
                key={entry.key}
                ref={(node) => {
                  itemRefs.current[index] = node;
                }}
                role={entry.duplicate ? undefined : "group"}
                aria-label={
                  entry.duplicate
                    ? undefined
                    : entry.label ?? `Item ${entry.index + 1}`
                }
                aria-hidden={entry.duplicate || undefined}
                inert={entry.duplicate || undefined}
                className="relative shrink-0 rounded-card"
                style={
                  {
                    width: itemWidth,
                    height: itemHeight,
                    "--beam-split": "0%",
                  } as React.CSSProperties
                }
              >
                <div className="beam-item-back absolute inset-0 z-0 overflow-hidden rounded-[inherit]">
                  {entry.back ?? (
                    <CodeBack
                      index={entry.index}
                      width={itemWidth}
                      height={itemHeight}
                    />
                  )}
                </div>
                <div className="beam-item-front absolute inset-0 z-10 overflow-hidden rounded-[inherit] border border-white/10 shadow-[0_18px_44px_-24px_rgb(0_0_0/0.9)]">
                  {entry.content}
                </div>
              </div>
            ))}
          </div>
        </div>

        <BeamParticles
          active={scanning}
          paused={!inView || paused || hidden || reduced}
          className="absolute inset-0 z-20"
        />

        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-y-6 left-1/2 z-30 w-24 -translate-x-1/2 transition-opacity duration-300",
            scanning ? "opacity-100" : "opacity-70",
          )}
        >
          <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent,hsl(var(--beam)/0.28)_35%,hsl(var(--beam)/0.55)_50%,hsl(var(--beam)/0.28)_65%,transparent)] blur-xl" />
          <div className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-white/90 shadow-[0_0_18px_6px_hsl(var(--beam)/0.55)]" />
          <div className="absolute inset-y-6 left-1/2 w-1 -translate-x-1/2 rounded-full bg-white/80 blur-[1px]" />
        </div>

        {controls ? (
          <>
            <div className="absolute left-3 top-3 z-40 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={togglePaused}
                aria-pressed={paused}
                className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/85 backdrop-blur-sm transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                {paused ? "Retomar" : "Pausar"}
              </button>
              <button
                type="button"
                onClick={reset}
                className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/85 backdrop-blur-sm transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                Reiniciar
              </button>
              <button
                type="button"
                onClick={flipDirection}
                aria-label={`Inverter direção, agora ${
                  direction === 1 ? "para a direita" : "para a esquerda"
                }`}
                className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/85 backdrop-blur-sm transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                Direção {direction === 1 ? "→" : "←"}
              </button>
            </div>

            <div className="absolute right-3 top-3 z-40 rounded-full border border-white/10 bg-black/30 px-3 py-1.5 text-xs text-white/70 backdrop-blur-sm">
              Velocidade{" "}
              <span ref={speedLabelRef} className="tabular-nums text-white/90">
                {Math.round(speed)}
              </span>{" "}
              px/s
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
