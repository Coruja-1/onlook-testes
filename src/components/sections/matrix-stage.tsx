import { MatrixTerminal } from "@/components/ui/matrix-terminal";

const SYSTEM_LOG = `> handshake ... OK
> relay uplink 127.0.0.1:8080 ... OPEN
> fetching glyphs [phosphor.green] ... 100%
> trace route: pen -> canvas -> frame
> render budget: 16.6ms ... HELD
> status: SIGNAL LIVE _`;

export function MatrixStage() {
  return (
    <section id="matrix" className="relative isolate w-full overflow-hidden px-6 py-24">
      <div className="mx-auto w-full max-w-5xl">
        <h2 className="text-2xl font-semibold tracking-tight">Matrix terminal</h2>
        <p className="mt-2 max-w-prose text-sm text-muted-foreground">
          Relay que digita o próprio código no canvas, com brilho fósforo,
          rastro e cursor bloco. Três espécimes do mesmo Componente.
        </p>

        <div className="mt-8 flex flex-col gap-6">
          <figure>
            <figcaption className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Relay original — 1 char/frame
            </figcaption>
            <MatrixTerminal />
          </figure>
          <div className="grid gap-6 lg:grid-cols-2">
            <figure>
              <figcaption className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                Acelerado — 4 chars/frame
              </figcaption>
              <MatrixTerminal charsPerTick={4} className="h-[320px]" />
            </figure>
            <figure>
              <figcaption className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                Conteúdo próprio — log de sistema
              </figcaption>
              <MatrixTerminal code={SYSTEM_LOG} charsPerTick={2} className="h-[320px]" />
            </figure>
          </div>
        </div>
      </div>
    </section>
  );
}
