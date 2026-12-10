// Checks the motion rules that the Onlook Frame cannot emulate: the
// prefers-reduced-motion branch and the content-visibility pause. It drives a
// real Chromium through the DevTools protocol, outside the Frame.

import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const url = process.env.APP_URL ?? "http://localhost:3000";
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

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "motion-check-"));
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
    "--enable-unsafe-swiftshader",
    "--use-gl=angle",
    "--use-angle=swiftshader",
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

const failures = [];
const results = {};

function check(name, condition, detail) {
  results[name] = { pass: Boolean(condition), detail };
  if (!condition) failures.push(name);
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

  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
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

  const load = async (nonce, expected) => {
    const target = new URL(url);
    target.searchParams.set("motion-check", String(nonce));
    await send("Page.navigate", { url: target.toString() }, sessionId);
    await waitFor(
      () =>
        evaluate(
          `location.search.includes("motion-check=${nonce}")`,
        ).catch(() => false),
      25000,
      "the page",
    );
    // The shader sits low on the page and content-visibility may defer its
    // layout; scrolling it into view makes the effect and its canvas run.
    await evaluate(
      `document.getElementById("shader")?.scrollIntoView({ block: "center" })`,
    );
    await waitFor(
      () =>
        evaluate(
          `(() => {
            const canvas = document.querySelector('canvas[data-shader-status]');
            if (!canvas || canvas.width < 2) return false;
            return canvas.dataset.shaderStatus === ${JSON.stringify(expected)};
          })()`,
        ).catch(() => false),
      25000,
      `the shader to reach ${expected}`,
    );
    await sleep(400);
    return evaluate(
      `(() => ({
        status: document.querySelector('canvas[data-shader-status]')?.dataset.shaderStatus ?? null,
        reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
        supportsContentVisibility: "contentVisibility" in document.documentElement.style,
        contentVisibility: document.querySelector('canvas[data-shader-status]')?.parentElement
          ? getComputedStyle(document.querySelector('canvas[data-shader-status]').parentElement).contentVisibility
          : null
      }))()`,
    );
  };

  // 1. Reduced motion from the first script: override the media query before
  // the document runs, which is what an OS setting set before load looks like.
  const { identifier } = await send(
    "Page.addScriptToEvaluateOnNewDocument",
    {
      source: `(() => {
        const native = window.matchMedia.bind(window);
        window.matchMedia = (query) => {
          if (!query.includes("prefers-reduced-motion")) return native(query);
          return {
            matches: true,
            media: query,
            onchange: null,
            addEventListener() {},
            removeEventListener() {},
            addListener() {},
            removeListener() {},
            dispatchEvent() { return false; }
          };
        };
      })();`,
    },
    sessionId,
  );

  const reduced = await load(1, "static");
  check("reduced motion seen from first script", reduced.reduced === true, reduced);
  check(
    "shader static under reduced motion",
    reduced.status === "static",
    reduced.status,
  );

  const readBeam = () =>
    evaluate(`(() => {
      const region = document.querySelector('#beam [role="region"]');
      if (!region) return null;
      const track = region.querySelector(".will-change-transform");
      return track ? track.style.transform : null;
    })()`);

  await evaluate(
    `document.getElementById("beam")?.scrollIntoView({ block: "center" })`,
  );
  await sleep(500);
  const beamReducedStart = await readBeam();
  await sleep(700);
  const beamReducedEnd = await readBeam();
  check(
    "beam slider frozen under reduced motion",
    beamReducedStart !== null && beamReducedStart === beamReducedEnd,
    { start: beamReducedStart, end: beamReducedEnd },
  );

  const readDots = () =>
    evaluate(`(() => {
      const stage = document.querySelector("#dot-controls [data-theme]");
      if (!stage) return null;
      return [...stage.querySelectorAll('[role="slider"]')]
        .map((slider) => slider.getAttribute("aria-valuenow"))
        .join(",");
    })()`);

  await evaluate(
    `document.getElementById("dot-controls")?.scrollIntoView({ block: "center" })`,
  );
  await sleep(300);
  const dotsReducedStart = await readDots();
  await sleep(700);
  const dotsReducedEnd = await readDots();
  check(
    "dot sliders jump to targets under reduced motion",
    dotsReducedStart === "68,45,2",
    dotsReducedStart,
  );
  check(
    "dot sliders stay put under reduced motion",
    dotsReducedStart === dotsReducedEnd,
    { start: dotsReducedStart, end: dotsReducedEnd },
  );

  await send("Page.removeScriptToEvaluateOnNewDocument", { identifier }, sessionId);
  // 2. Normal motion: the shader animates again.
  const normal = await load(2, "running");
  check("normal motion restored", normal.reduced === false, normal);
  check("shader running under normal motion", normal.status === "running", normal.status);

  await evaluate(
    `document.getElementById("beam")?.scrollIntoView({ block: "center" })`,
  );
  await sleep(500);
  const beamNormalStart = await readBeam();
  await sleep(700);
  const beamNormalEnd = await readBeam();
  check(
    "beam slider moves under normal motion",
    beamNormalStart !== null && beamNormalStart !== beamNormalEnd,
    { start: beamNormalStart, end: beamNormalEnd },
  );

  await evaluate(
    `document.getElementById("dot-controls")?.scrollIntoView({ block: "center" })`,
  );
  const dotsNormal = await waitFor(
    () =>
      evaluate(`(() => {
        const stage = document.querySelector("#dot-controls [data-theme]");
        if (!stage) return false;
        const values = [...stage.querySelectorAll('[role="slider"]')]
          .map((slider) => slider.getAttribute("aria-valuenow"))
          .join(",");
        return values === "68,45,2" ? values : false;
      })()`).catch(() => false),
    6000,
    "the dot sliders to finish their intro",
  ).catch(() => null);
  check(
    "dot sliders finish the staggered intro",
    dotsNormal === "68,45,2",
    dotsNormal,
  );

  // 3. A live change of the media feature must stop the loop.
  await send(
    "Emulation.setEmulatedMedia",
    { features: [{ name: "prefers-reduced-motion", value: "reduce" }] },
    sessionId,
  );
  const live = await (async () => {
    const samples = [];
    for (let index = 0; index < 20; index += 1) {
      samples.push(
        await evaluate(`(() => ({
          at: Math.round(performance.now()),
          matches: matchMedia("(prefers-reduced-motion: reduce)").matches,
          status: document.querySelector('canvas[data-shader-status]').dataset.shaderStatus
        }))()`),
      );
      if (samples.at(-1).status === "static") break;
      await sleep(150);
    }
    return samples;
  })();
  check(
    "live reduced-motion change stops the shader",
    live.at(-1).status === "static",
    { samples: live.length, status: live.at(-1).status },
  );
  await send("Emulation.setEmulatedMedia", { features: [] }, sessionId);
  await sleep(700);
  const switchedOff = await evaluate(
    `document.querySelector('canvas[data-shader-status]').dataset.shaderStatus`,
  );
  check("live change back resumes the shader", switchedOff === "running", switchedOff);

  // 3. content-visibility: scrolling away pauses the shader, returning resumes.
  check(
    "content-visibility applied",
    normal.supportsContentVisibility && normal.contentVisibility === "auto",
    normal.contentVisibility,
  );

  if (normal.supportsContentVisibility) {
    await evaluate(`document.querySelector('canvas[data-shader-status]').parentElement.scrollIntoView({ block: "center" })`);
    await sleep(700);
    const inView = await evaluate(`(() => {
      const canvas = document.querySelector('canvas[data-shader-status]');
      const rect = canvas.getBoundingClientRect();
      return {
        status: canvas.dataset.shaderStatus,
        visible: rect.bottom > 0 && rect.top < innerHeight
      };
    })()`);

    await evaluate(`window.scrollTo(0, 0)`);
    await waitFor(
      () =>
        evaluate(
          `document.querySelector('canvas[data-shader-status]')?.dataset.shaderStatus === "static"`,
        ).catch(() => false),
      3000,
      "the shader to be skipped",
    ).catch(() => false);
    await sleep(200);
    const away = await evaluate(`(() => {
      const canvas = document.querySelector('canvas[data-shader-status]');
      const rect = canvas.getBoundingClientRect();
      return {
        status: canvas.dataset.shaderStatus,
        visible: rect.bottom > 0 && rect.top < innerHeight,
        top: Math.round(rect.top),
        viewport: innerHeight
      };
    })()`);

    await evaluate(`document.querySelector('canvas[data-shader-status]').parentElement.scrollIntoView({ block: "center" })`);
    await sleep(900);
    const back = await evaluate(`(() => {
      const canvas = document.querySelector('canvas[data-shader-status]');
      const rect = canvas.getBoundingClientRect();
      return {
        status: canvas.dataset.shaderStatus,
        visible: rect.bottom > 0 && rect.top < innerHeight
      };
    })()`);

    check("shader running in view", inView.status === "running", inView);
    check(
      "shader paused when content-visibility skips it",
      away.status === "static" && !away.visible,
      away,
    );
    check("shader resumed after scrolling back", back.status === "running", back);
  }

  console.log(JSON.stringify(results, null, 2));

  if (failures.length > 0) {
    console.error(`failed: ${failures.join(", ")}`);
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
