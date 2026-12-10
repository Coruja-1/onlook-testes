import { BeamStage } from "@/components/sections/beam-stage";
import { DotControlsStage } from "@/components/sections/dot-controls-stage";
import { Hero } from "@/components/sections/hero";
import { MatrixStage } from "@/components/sections/matrix-stage";
import { ShaderStage } from "@/components/sections/shader-stage";
import { Showcase } from "@/components/sections/showcase";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      <Hero />
      <Showcase />
      <BeamStage />
      <MatrixStage />
      <DotControlsStage />
      <ShaderStage />
    </main>
  );
}
