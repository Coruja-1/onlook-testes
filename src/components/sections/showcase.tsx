import { Button } from "@/components/ui/button";
import { GlassButton } from "@/components/ui/glass-button";
import { GlassCard } from "@/components/ui/glass-card";
import { VirtualCard } from "@/components/ui/virtual-card";

const specimens = [
  {
    title: "Glass padrão",
    body: "Superfície translúcida com blur de token, borda suave e sombra em camadas.",
    tag: "glass",
  },
  {
    title: "Alta densidade",
    body: "Mesmo componente com mais conteúdo. O blur não muda, o padding sim.",
    tag: "denso",
  },
  {
    title: "Com ação",
    body: "O vidro aceita qualquer conteúdo, inclusive Button com asChild.",
    tag: "ação",
  },
];

export function Showcase() {
  return (
    <section
      id="showcase"
      className="relative isolate w-full overflow-hidden px-6 py-24"
    >
      <div
        aria-hidden
        className="showcase-stage pointer-events-none absolute inset-0 -z-10"
      />
      <div className="mx-auto w-full max-w-5xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">
              GlassCard
            </h2>
            <p className="mt-2 max-w-prose text-sm text-muted-foreground">
              Três espécimes do mesmo Componente, sobre o mesmo fundo. O vidro
              vem dos Design Tokens, não de valores fixos.
            </p>
          </div>
          <Button variant="glass" size="sm">
            Button glass
          </Button>
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-6 rounded-2xl border bg-muted/40 px-6 py-8">
          <GlassButton size="sm">Generate</GlassButton>
          <GlassButton>Generate</GlassButton>
          <GlassButton size="lg">Generate</GlassButton>
          <GlassButton disabled>Generate</GlassButton>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {specimens.map((item) => (
            <GlassCard key={item.title} className="flex flex-col gap-3 p-6">
              <span className="inline-flex w-fit items-center rounded-full border px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                {item.tag}
              </span>
              <h3 className="text-base font-medium">{item.title}</h3>
              <p className="text-sm text-muted-foreground">{item.body}</p>
              <Button asChild variant="ghost" size="sm" className="mt-auto w-fit">
                <a href="#componentes">Ver uso</a>
              </Button>
            </GlassCard>
          ))}
        </div>

        <div className="mt-16">
          <h3 className="text-lg font-medium tracking-tight">
            Vidro sobre stage escura
          </h3>
          <p className="mt-2 max-w-prose text-sm text-muted-foreground">
            Mesmo Componente, tom escuro. A borda especular sai de um gradiente
            com máscara, e o brilho segue o ponteiro.
          </p>

          <div className="stage-noise aurea-stage relative isolate mt-6 flex items-center justify-center overflow-hidden rounded-2xl px-6 py-12 sm:px-10">
            <div
              aria-hidden
              className="pointer-events-none absolute left-7 top-3.5 size-[190px] rounded-full bg-[radial-gradient(circle,hsl(var(--glow-warm)/0.5),hsl(var(--glow-warm)/0.1)_55%,transparent_72%)] blur-[1px]"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute bottom-2 right-6 size-[210px] rounded-full bg-[radial-gradient(circle,hsl(var(--glow-cool)/0.45),hsl(var(--glow-cool)/0.08)_58%,transparent_74%)] blur-[1px]"
            />
            <VirtualCard />
          </div>
        </div>
      </div>
    </section>
  );
}
