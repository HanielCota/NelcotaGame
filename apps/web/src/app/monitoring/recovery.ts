import type { LoadingScreen } from "../../hud/loading/loading-screen";
import type { Controls } from "../../input/controls";

export function recovery(
  controls: Controls,
  loading: LoadingScreen,
): LoadingScreen["showRecovery"] {
  return (state) => {
    controls.letGo();
    loading.showRecovery(state);

    if (state === "failed") {
      window.dispatchEvent(new Event("game-render-failed"));
    }
  };
}
