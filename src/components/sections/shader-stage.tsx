import { GlassCard } from "@/components/ui/glass-card";
import { LiquidShader } from "@/components/ui/liquid-shader";

export function ShaderStage() {
  return (
    <section
      id="shader"
      className="relative isolate w-full overflow-hidden px-6 pb-24"
    >
      <div className="mx-auto w-full max-w-5xl">
        <h2 className="text-2xl font-semibold tracking-tight">Shader</h2>
        <p className="mt-2 max-w-prose text-sm text-muted-foreground">
          Fragment shader em WebGL2, com a paleta lida dos Design Tokens. O
          vidro por cima refrata o que o shader desenha.
        </p>

        <div className="mt-8">
          <LiquidShader className="h-[420px]">
            <GlassCard tone="dark" className="max-w-sm p-6">
              <h3 className="text-sm font-medium text-white/70">
                Vidro sobre shader
              </h3>
              <p className="mt-2 text-sm text-white/85">
                O blur do token acontece contra o shader vivo. Arraste o
                ponteiro pela stage para ver a luz seguir.
              </p>
              <p className="mt-4 font-mono text-xs tabular-nums text-gold/90">
                fbm · domain warp · WebGL2
              </p>
            </GlassCard>
          </LiquidShader>
        </div>
      </div>
    </section>
  );
}
