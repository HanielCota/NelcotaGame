import type { Settings } from "../menu/settings";
import { findPart, setText } from "../page";
import { FrameRate } from "./frame-rate";

type ShowIndicators = (
  settings: Settings,
  nowMs: number,
  readPing: (() => number | null) | null,
) => void;

function setHidden(part: HTMLElement, hidden: boolean): void {
  if (part.hidden !== hidden) {
    part.hidden = hidden;
  }
}

export function createIndicators(): ShowIndicators {
  const strip = findPart("indicators");
  const fps = findPart("fps");
  const ping = findPart("ping");
  const rate = new FrameRate();
  let lastPing: number | null = null;

  function resetRate(): void {
    rate.reset();
    setText(fps, "— FPS");
  }

  function showRate(nowMs: number): void {
    if (fps.hidden === true) {
      resetRate();
    }

    const value = rate.count(nowMs);

    if (value !== null) {
      setText(fps, `${value} FPS`);
    }
  }

  document.addEventListener("visibilitychange", resetRate);

  return ({ hasFps, hasPing }, nowMs, readPing) => {
    if (readPing === null || (!hasFps && !hasPing)) {
      setHidden(strip, true);
      setHidden(fps, true);
      setHidden(ping, true);

      return;
    }

    if (hasFps) {
      showRate(nowMs);
    }

    setHidden(strip, false);
    setHidden(fps, !hasFps);
    setHidden(ping, !hasPing);

    const value = hasPing ? readPing() : null;

    if (value !== lastPing) {
      lastPing = value;
      setText(ping, `Ping ${value ?? "—"} ms`);
    }
  };
}
