// Whether every change of the active photo scrolls the strip to put that photo
// in its middle, with frames on both sides. On by default; off, the strip only
// scrolls once the active photo reaches an edge.

import { React, api } from "./rt";

const KEY = "keepActiveCentred";

export function useKeepCentred(): boolean {
  return React.useSyncExternalStore(
    (onChange) => api.settings.onChange(onChange),
    () => api.settings.get(KEY, true),
  );
}

export function setKeepCentred(value: boolean): void {
  api.settings.set(KEY, value);
}
