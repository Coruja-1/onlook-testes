import { GlassCard } from "@/components/ui/glass-card";

export default function Home() {
  return (
    <main className="relative flex flex-1 items-center justify-center overflow-hidden p-8">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_20%_20%,hsl(var(--primary)/0.25),transparent_45%),radial-gradient(circle_at_80%_70%,hsl(var(--accent)/0.6),transparent_40%)]" />
      <GlassCard className="w-full max-w-md p-8">
        <h1 className="text-3xl font-semibold tracking-tight">
          Onlook Testes
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Workspace compartilhado entre Onlook e OpenCode. Edite o design no
          Onlook, refatore o código aqui.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <span className="rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground">
            glass
          </span>
          <span className="rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground">
            design tokens
          </span>
          <span className="rounded-full border px-3 py-1 text-xs font-medium">
            shaders
          </span>
        </div>
      </GlassCard>
    </main>
  );
}
