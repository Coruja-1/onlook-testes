import { Hero } from "@/components/sections/hero";
import { Showcase } from "@/components/sections/showcase";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      <Hero />
      <Showcase />
    </main>
  );
}
