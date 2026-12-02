// How tall a vertical strip (docked left or right, or floating) grows. The
// strip isn't a fill panel, so it can't take a rail's leftover height; it takes
// its content's height up to this, and the rail scrolls past it as it does
// past any other panel.

import { React, api } from "./rt";

const KEY = "verticalHeight";
export const VERTICAL_HEIGHT_DEFAULT = 420;
export const VERTICAL_HEIGHT_MIN = 120;
export const VERTICAL_HEIGHT_MAX = 2000;

function clampVerticalHeight(v: unknown): number {
  const n = typeof v === "number" && Number.isFinite(v) ? Math.round(v) : VERTICAL_HEIGHT_DEFAULT;
  return Math.min(VERTICAL_HEIGHT_MAX, Math.max(VERTICAL_HEIGHT_MIN, n));
}

/** The stored value as typed, for the settings field: clamping each keystroke
 *  would turn the "6" of a typed 600 into the minimum. */
export function useVerticalHeightSetting(): number {
  return React.useSyncExternalStore(
    (onChange) => api.settings.onChange(onChange),
    () => api.settings.get<number>(KEY, VERTICAL_HEIGHT_DEFAULT),
  );
}

/** The height the strip uses: the setting, kept within bounds. */
export function useVerticalHeight(): number {
  return clampVerticalHeight(useVerticalHeightSetting());
}

/** Store a typed height. Only the maximum applies while typing: more digits
 *  never bring a number back under it, but the "6" of a typed 600 is below the
 *  minimum on its way there. */
export function setVerticalHeight(value: number): void {
  if (Number.isFinite(value)) api.settings.set(KEY, Math.min(VERTICAL_HEIGHT_MAX, Math.round(value)));
}

/** Snap the stored height into range, once typing is done. */
export function commitVerticalHeight(): void {
  const stored = api.settings.get<number>(KEY, VERTICAL_HEIGHT_DEFAULT);
  const snapped = clampVerticalHeight(stored);
  if (snapped !== stored) api.settings.set(KEY, snapped);
}
