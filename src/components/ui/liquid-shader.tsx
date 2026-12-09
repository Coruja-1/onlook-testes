"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

const VERTEX_SOURCE = `#version 300 es
in vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;

const FRAGMENT_SOURCE = `#version 300 es
precision highp float;

out vec4 out_color;

uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_pointer;
uniform vec3 u_warm;
uniform vec3 u_cool;
uniform vec3 u_base;

float hash(vec2 point) {
  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 point) {
  vec2 cell = floor(point);
  vec2 local = fract(point);
  local = local * local * (3.0 - 2.0 * local);
  float a = hash(cell);
  float b = hash(cell + vec2(1.0, 0.0));
  float c = hash(cell + vec2(0.0, 1.0));
  float d = hash(cell + vec2(1.0, 1.0));
  return mix(mix(a, b, local.x), mix(c, d, local.x), local.y);
}

float fbm(vec2 point) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 5; i++) {
    value += amplitude * noise(point);
    point *= 2.02;
    amplitude *= 0.5;
  }
  return value;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution) / min(u_resolution.x, u_resolution.y);
  float time = u_time * 0.08;

  vec2 point = uv * 1.6;
  float warp_a = fbm(point + vec2(time, -time * 0.7));
  float warp_b = fbm(point * 1.3 + vec2(-time * 0.6, time * 0.9) + warp_a);
  vec2 warp = vec2(warp_a, warp_b) - 0.5;

  vec2 pointer = (u_pointer - 0.5 * u_resolution) / min(u_resolution.x, u_resolution.y);
  float pull = exp(-2.4 * length(uv - pointer * 0.8));

  float field = length(uv + warp * 0.6 - pointer * 0.18 * pull);
  float glow = smoothstep(0.95, 0.05, field);

  vec3 color = mix(u_base, u_cool, smoothstep(0.18, 0.92, warp_b));
  color = mix(color, u_warm, pow(smoothstep(0.42, 1.0, warp_a), 2.0) * 0.7);
  color += u_cool * 0.08 * glow * pull;

  float vignette = smoothstep(1.5, 0.35, length(uv));
  color *= mix(0.72, 1.0, vignette);
  color += (hash(gl_FragCoord.xy + u_time) - 0.5) * 0.015;

  out_color = vec4(color, 1.0);
}`;

type ShaderStatus = "running" | "paused" | "static" | "unsupported";

function readHsl(name: string, fallback: [number, number, number]) {
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();

  if (!raw) return fallback;

  const [h, s, l] = raw.split(/\s+/).map((part) => Number.parseFloat(part));

  if ([h, s, l].some((value) => Number.isNaN(value))) return fallback;

  const hue = h / 360;
  const sat = s / 100;
  const light = l / 100;

  const channel = (n: number) => {
    const k = (n + hue * 12) % 12;
    const a = sat * Math.min(light, 1 - light);
    return light - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)));
  };

  return [channel(0), channel(8), channel(4)] as [number, number, number];
}

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function LiquidShader({
  className,
  children,
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const frameRef = React.useRef<HTMLDivElement>(null);
  const [status, setStatus] = React.useState<ShaderStatus>("running");
  const [paused, setPaused] = React.useState(false);
  const pausedRef = React.useRef(false);
  const syncRef = React.useRef<(() => void) | null>(null);

  React.useEffect(() => {
    pausedRef.current = paused;
    syncRef.current?.();
  }, [paused]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    if (!canvas || !frame) return;

    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: "low-power",
    });

    const fail = () => {
      setStatus("unsupported");
      return () => {};
    };

    if (!gl) return fail();

    const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SOURCE);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SOURCE);
    const program = gl.createProgram();

    if (!vertex || !fragment || !program) return fail();

    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return fail();

    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );

    const position = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const uniform = {
      resolution: gl.getUniformLocation(program, "u_resolution"),
      time: gl.getUniformLocation(program, "u_time"),
      pointer: gl.getUniformLocation(program, "u_pointer"),
      warm: gl.getUniformLocation(program, "u_warm"),
      cool: gl.getUniformLocation(program, "u_cool"),
      base: gl.getUniformLocation(program, "u_base"),
    };

    gl.uniform3fv(uniform.warm, readHsl("--glow-warm", [0.91, 0.78, 0.6]));
    gl.uniform3fv(uniform.cool, readHsl("--glow-cool", [0.14, 0.35, 0.92]));
    gl.uniform3fv(uniform.base, readHsl("--stage", [0.035, 0.04, 0.06]));

    const pointer = { x: 0, y: 0 };
    let time = 0;
    let last = 0;
    let frameId = 0;
    let onScreen = true;
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const draw = () => {
      gl.uniform1f(uniform.time, time);
      gl.uniform2f(uniform.pointer, pointer.x, pointer.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const loop = (now: number) => {
      const delta = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      time += delta;
      draw();
      frameId = window.requestAnimationFrame(loop);
    };

    const sync = () => {
      const animate = !pausedRef.current && !reducedQuery.matches && onScreen;

      if (animate && !frameId) {
        last = 0;
        frameId = window.requestAnimationFrame(loop);
        setStatus("running");
        return;
      }

      if (!animate && frameId) {
        window.cancelAnimationFrame(frameId);
        frameId = 0;
      }

      if (!animate) {
        draw();
        setStatus(pausedRef.current ? "paused" : "static");
      }
    };

    syncRef.current = sync;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width === width && canvas.height === height) return;
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.uniform2f(uniform.resolution, width, height);
      draw();
    };

    const handlePointer = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      pointer.x = (event.clientX - rect.left) * dpr;
      pointer.y = rect.height * dpr - (event.clientY - rect.top) * dpr;
      if (!frameId) draw();
    };

    const handleVisibility = () => {
      onScreen = !document.hidden;
      sync();
    };

    const handleReducedChange = () => sync();

    const handleContentState = (event: Event) => {
      onScreen = !(event as Event & { skipped: boolean }).skipped;
      sync();
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    const supportsAutoState =
      "contentVisibility" in document.documentElement.style;

    let intersectionObserver: IntersectionObserver | undefined;

    if (supportsAutoState) {
      frame.addEventListener(
        "contentvisibilityautostatechange",
        handleContentState,
      );
    } else {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          onScreen = entries.some((entry) => entry.isIntersecting);
          sync();
        },
        { rootMargin: "200px" },
      );
      intersectionObserver.observe(frame);
    }

    canvas.addEventListener("pointermove", handlePointer);
    document.addEventListener("visibilitychange", handleVisibility);
    reducedQuery.addEventListener("change", handleReducedChange);

    resize();
    sync();

    return () => {
      window.cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      intersectionObserver?.disconnect();
      frame.removeEventListener(
        "contentvisibilityautostatechange",
        handleContentState,
      );
      canvas.removeEventListener("pointermove", handlePointer);
      document.removeEventListener("visibilitychange", handleVisibility);
      reducedQuery.removeEventListener("change", handleReducedChange);
      syncRef.current = null;
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);

  const controlsVisible = status === "running" || status === "paused";

  return (
    <div
      ref={frameRef}
      className={cn("relative isolate overflow-hidden rounded-card", className)}
      style={{
        contentVisibility: "auto",
        containIntrinsicSize: "auto none auto 520px",
      }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden
        data-shader-status={status}
        className="absolute inset-0 size-full"
      />
      <div className="relative z-10 flex h-full flex-col justify-between p-5">
        <div>{children}</div>
        {controlsVisible ? (
          <button
            type="button"
            onClick={() => setPaused((value) => !value)}
            className="w-fit rounded-full border border-white/20 bg-black/35 px-3 py-1.5 text-xs font-medium text-white/85 backdrop-blur-sm transition-colors hover:bg-black/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            {paused ? "Retomar movimento" : "Pausar movimento"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
