import { WebGPURenderer } from "three/webgpu";

/** In the address of the page: `?painel`. */
const PANEL_PARAMETER = "painel";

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

/** What draws the scene, ready to receive it. */
export async function createRenderer(onLost: () => void): Promise<WebGPURenderer> {
  const renderer = new WebGPURenderer({ antialias: true, stencil: true }); // the halo asks for it
  const reportLoss = renderer.onDeviceLost.bind(renderer);

  renderer.shadowMap.enabled = true;
  renderer.onDeviceLost = (loss) => {
    reportLoss(loss);
    onLost();
  };

  // The protection of the published page refuses the styles of the panel, so Bun leaves it out.
  if (process.env.NODE_ENV !== "production") {
    await openPanel(renderer);
  }

  await renderer.init();

  return renderer;
}
