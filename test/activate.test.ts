// What activate() registers.

import { describe, expect, it } from "vitest";
import { activate } from "../src/index";
import { RATING_ROW_CELL, bottomCellSize } from "../src/strip-math";
import { fakeApi } from "./support/fake-api";

function registered() {
  const rig = fakeApi();
  activate(rig.api);
  return rig;
}

describe("the panel", () => {
  it("isn't a fill panel, so a crowded side rail keeps it and keeps scrolling", () => {
    const [panel] = registered().panels;
    expect(panel.fill).not.toBe(true);
    expect(panel.allowBottomDock).toBe(true);
  });

  it("opens tall enough for the whole hover rating row", () => {
    const [panel] = registered().panels;
    expect(panel.defaultDock?.direction).toBe("bottom");
    expect(bottomCellSize(panel.defaultDock?.height ?? 0)).toBeGreaterThanOrEqual(RATING_ROW_CELL);
  });
});

describe("F6", () => {
  it("toggles the panel", () => {
    const rig = registered();
    const f6 = rig.keybindings.find((k) => k.defaultCombo === "F6");
    f6?.handler();
    expect(rig.toggled).toEqual(["com.safelight.filmstrip.panel"]);
  });
});
