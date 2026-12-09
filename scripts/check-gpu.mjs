// Measures what the renderer trace cannot see: GPU time per frame for the
// glass `backdrop-filter` and the beam particles. It drives a real Chromium
// through the DevTools protocol with hardware ANGLE, vsync-locked frames and
// the GPU service trace category enabled.

import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const url = process.env.APP_URL ?? "http://localhost:3000";
const runMs = Number(process.env.GPU_RUN_MS ?? 5000);
const repeats = Number(process.env.GPU_REPEATS ?? 3);

const candidates = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean);

const browserPath = candidates.find((candidate) => fs.existsSync(candidate));

if (!browserPath) {
  console.error("no Chromium browser found; set CHROME_PATH");
  process.exit(2);
}

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "gpu-check-"));
const browser = spawn(
  browserPath,
  [
    "--headless=new",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
    // Hardware rasterization through ANGLE. Without it headless falls back to
    // SwiftShader and the numbers describe a software rasterizer.
    "--use-angle=d3d11",
    "--window-size=1936,932",
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"] },
);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(check, timeoutMs, label) {
  const started = Date.now();

  while (true) {
    const value = await check();
    if (value) return value;
    if (Date.now() - started > timeoutMs) {
      throw new Error(`timeout waiting for ${label}`);
    }
    await sleep(100);
  }
}

// Names used by the GPU service and the compositor. Chrome has renamed these
// threads over time, so match a set instead of one exact string.
const gpuThreadNames = ["CrGpuMain", "GpuMain", "GPU Process"];
const vizThreadNames = ["VizCompositorThread", "Compositor"];

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

// Sums the outermost complete slices per thread. Nested slices would otherwise
// be counted twice and inflate the busy time.
function busyByThread(events) {
  const threadNames = new Map();
  const slicesByThread = new Map();

  for (const event of events) {
    if (event.ph === "M" && event.name === "thread_name") {
      threadNames.set(event.tid, event.args?.name ?? "");
      continue;
    }
    if (event.ph !== "X" || !Number.isFinite(event.dur)) continue;
    const list = slicesByThread.get(event.tid) ?? [];
    list.push(event);
    slicesByThread.set(event.tid, list);
  }

  const busy = new Map();

  for (const [tid, slices] of slicesByThread) {
    slices.sort((a, b) => a.ts - b.ts);
    let total = 0;
    let stackEnd = -Infinity;

    for (const slice of slices) {
      if (slice.ts >= stackEnd) {
        total += slice.dur / 1000;
        stackEnd = slice.ts + slice.dur;
      }
    }

    const name = threadNames.get(tid) ?? `tid ${tid}`;
    busy.set(name, (busy.get(name) ?? 0) + total);
  }

  return busy;
}

function topSlices(events, threadName, limit = 8) {
  const threadIds = new Set(
    events
      .filter(
        (event) =>
          event.ph === "M" &&
          event.name === "thread_name" &&
          event.args?.name === threadName,
      )
      .map((event) => event.tid),
  );

  const totals = new Map();

  for (const event of events) {
    if (event.ph !== "X" || !threadIds.has(event.tid) || !Number.isFinite(event.dur)) {
      continue;
    }
    totals.set(event.name, (totals.get(event.name) ?? 0) + event.dur / 1000);
  }

  return [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, ms]) => ({ name, ms: round(ms, 1) }));
}

async function main() {
  let stderr = "";
  browser.stderr.on("data", (chunk) => {
    stderr += chunk.toString();
  });

  const wsUrl = await waitFor(
    () => /DevTools listening on (ws:\/\/\S+)/.exec(stderr)?.[1],
    15000,
    "the browser debugger",
  );

  const socket = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });

  let nextId = 0;
  const pending = new Map();
  const traceEvents = [];
  let traceDone = null;

  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);

    if (message.method === "Tracing.dataCollected") {
      traceEvents.push(...(message.params?.value ?? []));
      return;
    }
    if (message.method === "Tracing.tracingComplete") {
      traceDone?.();
      return;
    }
    if (!message.id) return;

    const waiter = pending.get(message.id);
    if (!waiter) return;
    pending.delete(message.id);
    if (message.error) waiter.reject(new Error(message.error.message));
    else waiter.resolve(message.result);
  });

  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });

  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", {
    targetId,
    flatten: true,
  });

  await send("Page.enable", {}, sessionId);
  await send("Runtime.enable", {}, sessionId);

  const evaluate = async (expression) => {
    const result = await send(
      "Runtime.evaluate",
      { expression, returnByValue: true, awaitPromise: true },
      sessionId,
    );
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.text);
    }
    return result.result.value;
  };

  const readRenderer = () =>
    evaluate(`(() => {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2");
      if (!gl) return "no webgl2";
      const extension = gl.getExtension("WEBGL_debug_renderer_info");
      const renderer = extension
        ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      return String(renderer);
    })()`);

  const load = async (nonce) => {
    const target = new URL(url);
    target.searchParams.set("gpu-check", String(nonce));
    await send("Page.navigate", { url: target.toString() }, sessionId);
    await waitFor(
      () => evaluate(`location.search.includes("gpu-check=${nonce}")`).catch(() => false),
      25000,
      "the page",
    );
    await waitFor(
      () =>
        evaluate(
          `Boolean(document.querySelector("#beam [role=region]") && document.querySelector('canvas[data-shader-status]'))`,
        ).catch(() => false),
      25000,
      "the beam and the shader",
    );
  };

  const renderer = await readRenderer();
  const software = /swiftshader|software/i.test(renderer);

  if (software) {
    console.error(
      `GPU profile needs hardware rendering; got "${renderer}". Nothing measured.`,
    );
    process.exitCode = 2;
    return;
  }

  const applyState = async ({ name, target, glass, particles, shader }) => {
    await evaluate(
      `document.getElementById(${JSON.stringify(target)})?.scrollIntoView({ block: "center" })`,
    );
    await sleep(600);

    await evaluate(`(() => {
      const id = "gpu-check-no-glass";
      let style = document.getElementById(id);
      if (${glass}) {
        style?.remove();
        return;
      }
      if (!style) {
        style = document.createElement("style");
        style.id = id;
        style.textContent =
          "*,*::before,*::after{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}";
        document.head.append(style);
      }
    })()`);

    const beamPaused = !particles;

    // The first paint is server-rendered; React attaches the handlers after
    // hydration. Clicking in the poll loop both waits for hydration and puts
    // the components in the requested state, without a test-only hook.
    const drive = () =>
      evaluate(`(() => {
        const region = document.querySelector("#beam [role=region]");
        const beamButton = [...(region?.querySelectorAll("button") ?? [])].find(
          (node) => node.textContent.trim() === "Pausar" || node.textContent.trim() === "Retomar",
        );
        const beamPaused = region?.dataset.beamPaused === "true";
        if (beamButton && beamPaused !== ${beamPaused}) beamButton.click();

        const canvas = document.querySelector('canvas[data-shader-status]');
        const shaderButton = [...document.querySelectorAll("button")].find(
          (node) => node.textContent.trim() === "Pausar movimento" || node.textContent.trim() === "Retomar movimento",
        );
        const shaderRunning = canvas?.dataset.shaderStatus === "running";
        if (shaderButton && shaderRunning !== ${shader}) shaderButton.click();

        return {
          beamPaused: document.querySelector("#beam [role=region]")?.dataset.beamPaused === "true",
          shaderStatus: canvas?.dataset.shaderStatus ?? null,
        };
      })()`);

    try {
      await waitFor(
        async () => {
          try {
            const state = await drive();
            return (
              state.beamPaused === beamPaused &&
              (state.shaderStatus === "running") === shader
            );
          } catch {
            return false;
          }
        },
        15000,
        `${name} state`,
      );
    } catch (error) {
      const state = await evaluate(`(() => {
        const region = document.querySelector("#beam [role=region]");
        const canvas = document.querySelector('canvas[data-shader-status]');
        return {
          target: ${JSON.stringify(target)},
          beamPaused: region?.dataset.beamPaused ?? null,
          beamButtons: [...(region?.querySelectorAll("button") ?? [])].map((node) => node.textContent.trim()),
          shaderStatus: canvas?.dataset.shaderStatus ?? null,
          shaderButton: [...document.querySelectorAll("button")].some(
            (node) => node.textContent.trim() === "Pausar movimento" || node.textContent.trim() === "Retomar movimento",
          ),
        };
      })()`);
      throw new Error(`${error.message}: ${JSON.stringify(state)}`);
    }
    await sleep(400);
  };

  const measure = async (scenario) => {
    const nonce = `${scenario.name}-${Date.now()}`;
    await load(nonce);
    await applyState(scenario);

    traceEvents.length = 0;
    const categories = [
      "gpu",
      "viz",
      "cc",
      "toplevel",
      "disabled-by-default-gpu.service",
    ];

    await send("Tracing.start", {
      traceConfig: { includedCategories: categories },
    });

    await evaluate(`(() => {
      window.__gpuFrames = 0;
      window.__gpuStart = performance.now();
      window.__gpuDone = false;
      const scroll = ${Boolean(scenario.scroll)};
      document.documentElement.style.scrollBehavior = "auto";
      const tick = () => {
        window.__gpuFrames += 1;
        if (scroll) {
          window.scrollBy(0, 8);
          if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
            window.scrollTo(0, 0);
          }
        }
        if (performance.now() - window.__gpuStart < ${runMs}) {
          requestAnimationFrame(tick);
        } else {
          window.__gpuDone = true;
        }
      };
      requestAnimationFrame(tick);
    })()`);

    await waitFor(() => evaluate("window.__gpuDone === true").catch(() => false), runMs + 5000, "the sample window");
    const elapsed = (await evaluate("performance.now() - window.__gpuStart")) || 1;
    const rafFrames = (await evaluate("window.__gpuFrames")) || 0;
    const glassElements = await evaluate(`(() => {
      let count = 0;
      for (const node of document.querySelectorAll("*")) {
        const style = getComputedStyle(node);
        if (style.backdropFilter && style.backdropFilter !== "none") count += 1;
      }
      return count;
    })()`);

    const complete = new Promise((resolve) => {
      traceDone = resolve;
    });
    await send("Tracing.end");
    await complete;
    traceDone = null;

    const events = [...traceEvents];
    const busy = busyByThread(events);
    const swaps = events.filter((event) => event.name === "SwapBuffers").length;

    let gpuMs = 0;
    let vizMs = 0;
    for (const [name, ms] of busy) {
      if (gpuThreadNames.some((candidate) => name.includes(candidate))) gpuMs += ms;
      if (vizThreadNames.some((candidate) => name.includes(candidate))) vizMs += ms;
    }

    const gpuThread = [...busy.keys()].find((name) =>
      gpuThreadNames.some((candidate) => name.includes(candidate)),
    );

    // Presented frames come from the trace, not from the page: a scenario that
    // drops frames would otherwise divide by the rAF count and understate the
    // per-frame cost.
    const presented = swaps > 0 ? swaps : rafFrames;

    return {
      scenario: scenario.name,
      rafFrames,
      swaps,
      glassElements,
      rafPerSecond: round(rafFrames / (elapsed / 1000), 1),
      swapsPerSecond: round(presented / (elapsed / 1000), 1),
      gpuBusyMs: round(gpuMs, 1),
      gpuUtilization: round((gpuMs / elapsed) * 100, 1),
      gpuMsPerFrame: round(gpuMs / Math.max(presented, 1), 2),
      vizMsPerFrame: round(vizMs / Math.max(presented, 1), 2),
      gpuThread,
      slices: gpuThread ? topSlices(events, gpuThread) : [],
      threads: [...busy.keys()].filter((name) =>
        gpuThreadNames.some((candidate) => name.includes(candidate)) ||
        vizThreadNames.some((candidate) => name.includes(candidate)),
      ),
    };
  };

  const scenarios = [
    { name: "base", target: "showcase", glass: false, particles: false, shader: false },
    { name: "glass", target: "showcase", glass: true, particles: false, shader: false },
    // A static backdrop lets Chrome keep the blurred texture; scroll forces the
    // blur to run again on every frame, which is the expensive case.
    { name: "glass-scroll", target: "showcase", glass: true, particles: false, shader: false, scroll: true },
    { name: "particles", target: "beam", glass: false, particles: true, shader: false },
    { name: "shader", target: "shader", glass: false, particles: false, shader: true },
    { name: "everything", target: "beam", glass: true, particles: true, shader: true },
  ];

  const samples = new Map();
  const results = [];

  for (const scenario of scenarios) {
    for (let run = 0; run < repeats; run += 1) {
      const sample = await measure(scenario);
      const list = samples.get(scenario.name) ?? [];
      list.push(sample);
      samples.set(scenario.name, list);
    }
  }

  for (const [name, list] of samples) {
    results.push({
      scenario: name,
      rafPerSecond: round(median(list.map((sample) => sample.rafPerSecond)), 1),
      swapsPerSecond: round(median(list.map((sample) => sample.swapsPerSecond)), 1),
      gpuUtilization: round(median(list.map((sample) => sample.gpuUtilization)), 1),
      gpuMsPerFrame: round(median(list.map((sample) => sample.gpuMsPerFrame)), 2),
      vizMsPerFrame: round(median(list.map((sample) => sample.vizMsPerFrame)), 2),
      glassElements: list[0].glassElements,
      gpuThread: list[0].gpuThread,
      threads: list[0].threads,
      slices: list[0].slices,
      samples: list.map((sample) => ({
        gpuMsPerFrame: sample.gpuMsPerFrame,
        swaps: sample.swaps,
        rafFrames: sample.rafFrames,
      })),
    });
  }

  console.log(JSON.stringify({ renderer, runMs, repeats, results }, null, 2));

  const failures = [];

  for (const scenario of scenarios) {
    const result = results.find((entry) => entry.scenario === scenario.name);
    const blurApplied = result.glassElements > 0;
    if (blurApplied !== scenario.glass) {
      failures.push(
        `${scenario.name}: backdrop-filter ${blurApplied ? "still applied" : "never applied"} (${result.glassElements} elements)`,
      );
    }
  }

  // A 60 fps frame has 16.6 ms. Above 10 ms of GPU busy time there is no room
  // for the rest of the pipeline before the next vsync.
  for (const result of results) {
    if (result.scenario !== "base" && result.gpuMsPerFrame > 10) {
      failures.push(`${result.scenario}: ${result.gpuMsPerFrame} ms of GPU per frame`);
    }
  }

  if (failures.length > 0) {
    console.error(`failed: ${failures.join("; ")}`);
    process.exitCode = 1;
  }
}

try {
  await main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  browser.kill();
  try {
    fs.rmSync(profile, { recursive: true, force: true });
  } catch {
    // A locked profile folder is harmless; the OS cleans the temp directory.
  }
}
