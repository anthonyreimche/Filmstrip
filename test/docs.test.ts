// The README and the types the extension builds against.

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const readme = () => readFileSync(join(ROOT, "README.md"), "utf8");

describe("README", () => {
  it("describes installs from release zips, not files fetched from the repo", () => {
    const text = readme();
    expect(text).not.toMatch(/straight from the\s+repo/);
    expect(text).toMatch(/release\.yml/);
  });

  it("doesn't promise that hiding the strip keeps its place and size", () => {
    expect(readme()).not.toMatch(/remembers where you left it/);
  });

  it("says the stars rate only on thumbnails big enough for them", () => {
    expect(readme()).toMatch(/below the middle/);
  });

  it("gives the floating width where list rows add dimensions and camera", () => {
    expect(readme()).not.toMatch(/about 470px/);
    expect(readme()).toMatch(/about 670px adds dimensions and camera/);
  });

  it("doesn't say View ▸ Filmstrip docks the strip along the bottom", () => {
    const text = readme();
    expect(text).not.toMatch(/open \*\*View ▸ Filmstrip\*\*\. The strip docks along the bottom/);
    expect(text).toMatch(/\*\*View ▸ Filmstrip\*\* shows it floating/);
  });

  it("lists Keep active photo centred as on by default", () => {
    expect(readme()).toMatch(/\| Keep active photo centred \| On \|/);
  });

  it("doesn't promise dimensions and camera in a docked rail", () => {
    expect(readme()).not.toMatch(/once the rail is wide enough/);
  });
});

describe("types", () => {
  it("come from Safelight's generated safelight.d.ts, not a hand-kept stub", () => {
    expect(existsSync(join(ROOT, "src", "safelight-api.ts"))).toBe(false);
    const dts = readFileSync(join(ROOT, "src", "safelight.d.ts"), "utf8");
    expect(dts).toMatch(/generated from Safelight's/);
  });
});
