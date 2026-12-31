import { GPUTimer, WebGPURenderer } from "three/webgpu";

/** In the address of the page: `?painel`. */
const PANEL_PARAMETER = "painel";

/** How Three.js calls the error of WebGPU about the memory of the graphics card. */
const OUT_OF_MEMORY = "GPUOutOfMemoryError";

/** Shows the panel of Three.js, with the time and the memory of each picture. */
async function openPanel(renderer: WebGPURenderer): Promise<void> {
  if (!new URLSearchParams(location.search).has(PANEL_PARAMETER)) {
    return;
  }

  const { Inspector } = await import("three/addons/inspector/Inspector.js");
  const inspector = new Inspector();

  // Inside the box of the game, a click in the panel would also be a blow.
  document.body.append(inspector.domElement);
  renderer.inspector = inspector;
}

/** Developer-only timing. Using the regular renderer keeps the numbers comparable to gameplay. */
export async function openStats(renderer: WebGPURenderer) {
  try {
    return await attachStats(renderer);
  } catch (error) {
    console.warn("Graphics metrics are unavailable", error);

    return null;
  }
}

async function attachStats(renderer: WebGPURenderer) {
  if (!new URLSearchParams(location.search).has("stats")) {
    return null;
  }

  const { default: Stats } = await import("stats-gl");
  const stats = new Stats({ horizontal: true });
  const timer = new GPUTimer(renderer);
  let gpu = "—";
  let measuring = false;
  const usage = document.createElement("output");

  // Three r188 exposes GPU time through GPUTimer instead of renderer.info.
  usage.id = "graphics-usage";
  document.body.append(stats.dom, usage);
  let next = 0;

  return {
    begin(now: number) {
      stats.begin();
      measuring = now >= next;
      if (measuring) {
        timer.begin();
      }
    },
    update(now: number) {
      stats.end();
      stats.update();
      if (measuring) {
        timer
          .end()
          .then((result) => {
            gpu = result === null ? "—" : result.delta.toFixed(2) + " ms";
          })
          .catch(() => {
            gpu = "—";
          });
      }

      if (now >= next) {
        const { memory, render } = renderer.info;

        usage.textContent = `GPU ${gpu} · ${(memory.total / 1048576).toFixed(1)} MiB · ${memory.textures} texturas · ${render.drawCalls} chamadas · ${render.triangles} triângulos`;
        next = now + 500;
      }
    },
    close() {
      usage.remove();
      stats.dom.remove();
      stats.dispose();
    },
  };
}

/** Three.js gives an object with the type of the error, although its types say that it is a text. */
function isOutOfMemory(problem: unknown): boolean {
  return (
    typeof problem === "object" &&
    problem !== null &&
    "type" in problem &&
    problem.type === OUT_OF_MEMORY
  );
}

/** What draws the scene, ready to receive it. */
export async function createRenderer(
  onLost: () => void,
  isFallback: boolean,
): Promise<WebGPURenderer> {
  // After a loss, use a fresh WebGL context without the extra multisample buffers.
  const renderer = new WebGPURenderer({
    forceWebGL: isFallback,
    antialias: !isFallback,
    stencil: true, // the halo asks for it
  });
  const reportLoss = renderer.onDeviceLost.bind(renderer);
  const reportError = renderer.onError.bind(renderer);

  renderer.shadowMap.enabled = true;
  renderer.onDeviceLost = (loss) => {
    reportLoss(loss);
    onLost();
  };

  // Without memory for its picture, the card goes on answering and draws nothing.
  renderer.onError = (problem) => {
    reportError(problem);

    if (isOutOfMemory(problem)) {
      onLost();
    }
  };

  // The protection of the published page refuses the styles of the panel, so Bun leaves it out.
  if (process.env.NODE_ENV !== "production") {
    await openPanel(renderer);
  }

  await renderer.init();

  return renderer;
}
