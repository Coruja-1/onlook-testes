import { GlassCard } from "@/components/ui/glass-card";

const capabilities = [
  {
    title: "Design Tokens",
    body: "CSS variables como fonte de verdade, mapeadas no Tailwind.",
  },
  {
    title: "Componentes",
    body: "Peças reutilizáveis, prontas para virar Registry.",
  },
  {
    title: "Verificação",
    body: "O canvas do Onlook mostra o resultado antes do commit.",
  },
];

export function Hero() {
  return (
    <section className="relative isolate flex w-full flex-1 items-center justify-center overflow-hidden px-6 py-20 sm:py-28">
      <div aria-hidden className="hero-aurora pointer-events-none absolute inset-0 -z-10" />

      <div className="mx-auto grid w-full max-w-5xl items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <span className="inline-flex items-center rounded-full bg-primary px-3 py-1 text-xs font-medium tracking-wide text-primary-foreground">
            Design Source
          </span>

          <h1 className="mt-5 text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
            Design e código no mesmo lugar
          </h1>

          <p className="mt-4 max-w-prose text-pretty text-base text-muted-foreground">
            O Onlook edita o canvas e o OpenCode refatora os mesmos arquivos.
            Tokens viram CSS variables, componentes viram Registry.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="#componentes"
              className="inline-flex h-11 items-center rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Ver componentes
            </a>
            <a
              href="https://github.com/Coruja-1/onlook-testes"
              className="inline-flex h-11 items-center rounded-full border px-6 text-sm font-medium transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Repositório
            </a>
          </div>
        </div>

        <GlassCard className="relative overflow-hidden p-6">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[inherit] bg-gradient-to-br from-white/40 to-transparent mix-blend-soft-light"
          />
          <h2 className="text-sm font-medium text-muted-foreground">Inclui</h2>
          <ul id="componentes" className="mt-4 space-y-4">
            {capabilities.map((item) => (
              <li key={item.title} className="flex gap-3">
                <span
                  aria-hidden
                  className="mt-1.5 size-2 shrink-0 rounded-full bg-primary"
                />
                <div>
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="text-sm text-muted-foreground">{item.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </GlassCard>
      </div>
    </section>
  );
}
