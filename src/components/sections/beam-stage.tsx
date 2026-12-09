import { BeamSlider, type BeamSliderItem } from "@/components/ui/beam-slider";

const cards = [
  {
    id: "tokens",
    title: "Preset",
    body: "Os mesmos tokens que o Tailwind consome.",
    meta: "34 tokens",
    gradient:
      "linear-gradient(135deg, hsl(var(--glow-warm) / 0.9), hsl(var(--glow-warm) / 0.2) 55%, hsl(var(--stage)))",
  },
  {
    id: "registry",
    title: "Registry",
    body: "Catálogo de Componentes exportável pelo build.",
    meta: "5 peças",
    gradient:
      "linear-gradient(135deg, hsl(var(--glow-cool) / 0.9), hsl(var(--glow-cool) / 0.2) 58%, hsl(var(--stage)))",
  },
  {
    id: "canvas",
    title: "Canvas",
    body: "O Onlook edita o mesmo código que este slider.",
    meta: "frame vivo",
    gradient:
      "linear-gradient(135deg, hsl(var(--gold) / 0.95), hsl(var(--gold) / 0.22) 60%, hsl(var(--stage)))",
  },
  {
    id: "beam",
    title: "Beam",
    body: "Texto atrás do card, revelado pelo feixe central.",
    meta: "split",
    gradient:
      "linear-gradient(135deg, hsl(var(--primary) / 0.95), hsl(var(--glow-cool) / 0.35) 62%, hsl(var(--stage)))",
  },
  {
    id: "motion",
    title: "Motion",
    body: "Pausa fora de tela e respeita reduced motion.",
    meta: "60 fps",
    gradient:
      "linear-gradient(135deg, hsl(var(--beam) / 0.95), hsl(var(--beam) / 0.2) 62%, hsl(var(--stage)))",
  },
];

const items: BeamSliderItem[] = cards.map((card) => ({
  id: card.id,
  label: `${card.title}: ${card.body}`,
  content: (
    <article
      className="flex h-full flex-col justify-between p-6 text-white"
      style={{ backgroundImage: card.gradient }}
    >
      <div className="flex items-start justify-between gap-4">
        <h3 className="text-lg font-semibold tracking-tight">{card.title}</h3>
        <span className="rounded-full border border-white/25 px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-white/75">
          {card.meta}
        </span>
      </div>
      <p className="max-w-[24ch] text-sm text-white/80">{card.body}</p>
    </article>
  ),
}));

export function BeamStage() {
  return (
    <section
      id="beam"
      className="relative isolate w-full overflow-hidden px-6 pb-24"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-stage"
      />
      <div
        aria-hidden
        className="stage-noise pointer-events-none absolute inset-0 -z-10"
      />

      <div className="mx-auto w-full max-w-5xl">
        <h2 className="text-2xl font-semibold tracking-tight text-white">
          Beam slider
        </h2>
        <p className="mt-2 max-w-prose text-sm text-white/65">
          Um slider de itens livres. O feixe central divide cada card: à
          direita fica o conteúdo, à esquerda o texto que estava atrás. Arraste,
          use a roda horizontal ou os controles.
        </p>

        <div className="mt-8">
          <BeamSlider items={items} label="Demonstração do beam slider" />
        </div>
      </div>
    </section>
  );
}
