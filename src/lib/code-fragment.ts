/**
 * Deterministic code-looking text for the BeamSlider backdrop.
 *
 * The reference regenerated random code five times a second and rewrote whole
 * text nodes. A seeded fragment is stable across renders, so React can keep
 * the node and CSS can animate the flicker instead.
 */

const SNIPPETS = [
  "const beam = { width: 8, fade: 35 };",
  "function lerp(a, b, t) { return a + (b - a) * t; }",
  "const particles = new Float32Array(MAX_PARTICLES);",
  "scanner.x = Math.floor(viewport / 2);",
  "if (state.intensity > 1.2) scanner.glow += 0.01;",
  "const clamp = (n, a, b) => Math.max(a, Math.min(b, n));",
  "ctx.globalCompositeOperation = 'lighter';",
  "function tick(now) { const dt = now - last; render(dt); }",
  "class Particle { step(dt) { this.x += this.vx * dt; } }",
  "// compiled preview • scanner demo",
  "const FADE_ZONE = 35;",
  "const MAX_PARTICLES = 2500;",
  "const SCAN_WIDTH = 8;",
  "gradient.addColorStop(0.5, 'rgba(255, 255, 255, 1)');",
  "const bounds = { w: innerWidth, h: itemHeight };",
  "export function scan(target, strength = 1) { ... }",
  "alpha = original * life + Math.sin(time) * amount;",
  "for (let i = 0; i < count; i++) draw(particles[i]);",
  "state.particles = Math.min(maxParticles, state.particles + 1);",
  "ctx.roundRect(x - width / 2, 0, width, height, radius);",
];

function mulberry32(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let mixed = value;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export type CodeFragmentOptions = {
  /** Columns of the character grid. */
  width: number;
  /** Rows of the character grid. */
  height: number;
  /** Same seed, same output. */
  seed?: number;
};

export function generateCodeFragment({
  width,
  height,
  seed = 1,
}: CodeFragmentOptions) {
  const random = mulberry32(seed);
  const lines: string[] = [];

  for (let row = 0; row < height; row += 1) {
    const snippet = SNIPPETS[Math.floor(random() * SNIPPETS.length)];
    const indent = " ".repeat(Math.floor(random() * 3) * 2);
    const line = `${indent}${snippet}`;
    lines.push(
      line.length > width ? line.slice(0, width) : line.padEnd(width, " "),
    );
  }

  return lines.join("\n");
}
