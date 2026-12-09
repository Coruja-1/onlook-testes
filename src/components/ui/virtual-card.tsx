"use client";

import * as React from "react";

import { GlassCard } from "@/components/ui/glass-card";

const MASKED_NUMBER = "••••  ••••  ••••  4829";
const REVEALED_NUMBER = "4532  8910  3347  4829";

export function VirtualCard() {
  const cardRef = React.useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = React.useState(false);

  React.useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const handleMove = (event: PointerEvent) => {
      const rect = card.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;

      card.style.setProperty("--sheen-x", `${(x / rect.width) * 100}%`);
      card.style.setProperty("--sheen-y", `${(y / rect.height) * 100}%`);

      const rotateY = (x / rect.width - 0.5) * 10;
      const rotateX = (y / rect.height - 0.5) * -10;

      card.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(
        2,
      )}deg) rotateY(${rotateY.toFixed(2)}deg)`;
    };

    const handleLeave = () => {
      card.style.transform = "perspective(1000px)";
    };

    card.addEventListener("pointermove", handleMove);
    card.addEventListener("pointerleave", handleLeave);

    return () => {
      card.removeEventListener("pointermove", handleMove);
      card.removeEventListener("pointerleave", handleLeave);
    };
  }, []);

  return (
    <div className="w-full max-w-[440px]">
      <GlassCard
        ref={cardRef}
        tone="dark"
        role="group"
        aria-label="Cartão virtual Aurea Private"
        className="group/glass px-7 pt-6 pb-5 transition-transform duration-300 ease-out [transform:perspective(1000px)]"
      >
        <div
          aria-hidden
          className="glass-sheen pointer-events-none absolute inset-0 rounded-[inherit]"
        />

        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden
              className="grid size-7 place-items-center rounded-lg border border-white/20 bg-gradient-to-b from-white/20 to-white/5 shadow-[inset_0_1px_0_rgb(255_255_255/0.25)]"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 3L20 19H4L12 3Z"
                  stroke="rgba(255,255,255,0.92)"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <circle cx="12" cy="14" r="2.2" fill="rgba(232,198,152,0.95)" />
              </svg>
            </span>
            <span className="text-[13px] font-semibold uppercase tracking-[0.14em] text-white/90">
              Aurea Private
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.07] px-2.5 py-1 text-[11px] font-medium tracking-[0.04em] text-white/85">
            <span
              aria-hidden
              className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgb(74_222_128/0.75)]"
            />
            Ativo
          </span>
        </header>

        <div className="mt-7 flex items-center justify-between">
          <span
            aria-hidden
            className="relative grid h-[29px] w-10 place-items-center overflow-hidden rounded-md border border-gold/45 bg-gradient-to-br from-gold/85 via-gold/65 to-gold/80 shadow-[inset_0_1px_1px_rgb(255_255_255/0.45),0_2px_6px_rgb(0_0_0/0.25)]"
          >
            <svg viewBox="0 0 40 29" fill="none" className="size-full">
              <path
                d="M14 0V29M26 0V29M0 10H14M0 19H14M26 10H40M26 19H40"
                stroke="rgba(90, 62, 28, 0.42)"
                strokeWidth="1"
              />
              <rect
                x="14"
                y="8"
                width="12"
                height="13"
                rx="2"
                stroke="rgba(90, 62, 28, 0.42)"
                strokeWidth="1"
              />
            </svg>
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold/90">
            Black Edition
          </span>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <span
            id="virtual-card-number"
            aria-live="polite"
            className="font-mono text-lg font-medium tracking-[0.12em] tabular-nums text-white/95 [text-shadow:0_1px_2px_rgb(0_0_0/0.35)]"
          >
            {revealed ? REVEALED_NUMBER : MASKED_NUMBER}
          </span>
          <button
            type="button"
            aria-pressed={revealed}
            aria-controls="virtual-card-number"
            aria-label={revealed ? "Ocultar número do cartão" : "Mostrar número do cartão"}
            title={revealed ? "Ocultar número" : "Mostrar número"}
            onClick={() => setRevealed((value) => !value)}
            className="grid size-8 place-items-center rounded-[10px] border border-white/15 bg-white/[0.06] text-white/80 transition-colors hover:border-white/30 hover:bg-white/[0.13] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:scale-95"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </button>
        </div>

        <footer className="mt-6 flex items-end justify-between border-t border-white/10 pt-4">
          <div className="flex gap-7">
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/55">
                Titular
              </span>
              <span className="text-sm font-medium tracking-[0.02em] text-white/95">
                Rafael Mendes
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/55">
                Validade
              </span>
              <span className="font-mono text-[13.5px] tabular-nums text-white/95">
                09/29
              </span>
            </div>
          </div>

          <span
            role="img"
            aria-label="Pagamento por aproximação"
            className="text-white/60"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            >
              <path d="M8.5 16.5a6.5 6.5 0 0 1 0-9" />
              <path d="M12 19a10 10 0 0 1 0-14" />
              <path d="M5.2 14a3.2 3.2 0 0 1 0-4" />
            </svg>
          </span>
        </footer>
      </GlassCard>
    </div>
  );
}
