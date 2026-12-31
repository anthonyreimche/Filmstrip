// Filmstrip in the interface's language (Safelight 3.2.11, #326). Its text is
// keyed by the English: the strip and its settings read it through api.i18n,
// and what it registers (the panel's title, the F6 shortcut's name,
// Preferences ▸ Filmstrip) Safelight translates under the same keys. Every
// locale file translates every key the extension shows.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { act, cleanup, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import manifest from "../safelight.json";
import { FilmstripPanel } from "../src/Filmstrip";
import { activate } from "../src/index";
import { initRuntime } from "../src/rt";
import { FilmstripSettings } from "../src/Settings";
import { FakeResizeObserver, fakeApi, installLayout, photo } from "./support/fake-api";

const LOCALES = join(dirname(fileURLToPath(import.meta.url)), "..", "locales");
const locale = (code: string): Record<string, string> =>
  JSON.parse(readFileSync(join(LOCALES, `${code}.json`), "utf8"));
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

beforeAll(installLayout);
afterEach(() => {
  cleanup();
  FakeResizeObserver.live.clear();
});

/** Every key Filmstrip shows: what it registers, and what the strip (empty,
 *  as thumbnails and as a list) and its settings ask for. */
function shownKeys(): Set<string> {
  const keys = new Set<string>([manifest.name]);
  const rig = fakeApi();
  activate(rig.api);
  for (const p of rig.panels) keys.add(p.title);
  for (const k of rig.keybindings) keys.add(k.label);
  for (const s of rig.settingsSections) if (s.title) keys.add(s.title);
  render(<FilmstripSettings />);
  render(<FilmstripPanel />);
  act(() => rig.setPhotos([photo("a"), photo("b")]));
  act(() => rig.setSide("right"));
  act(() => rig.settings.set("listView", true));
  for (const k of rig.asked) keys.add(k);
  return keys;
}

describe("Filmstrip in other languages", () => {
  it("declares the languages it ships, and needs the Safelight that reads them", () => {
    const files = readdirSync(LOCALES).map((f) => f.replace(/\.json$/, "")).sort();
    expect([...manifest.languages.available].sort()).toEqual(files);
    expect(manifest.minAppVersion).toBe("3.2.11");
  });

  it("translates every key it shows, in every language, with the same placeholders", () => {
    const keys = [...shownKeys()].sort();
    for (const code of manifest.languages.available) {
      const table = locale(code);
      expect(keys.filter((k) => !(k in table)), `${code} is missing`).toEqual([]);
      expect(Object.keys(table).filter((k) => !keys.includes(k)), `${code} has unused`).toEqual([]);
      for (const k of keys) expect(placeholders(table[k]), `${code} ${k}`).toEqual(placeholders(k));
    }
  });

  it("says an empty strip has no photos in the language in use", () => {
    const de = locale("de");
    initRuntime(fakeApi({ language: "de", messages: de }).api);
    render(<FilmstripPanel />);
    expect(screen.getByText(de["No photos"])).toBeTruthy();
    expect(screen.queryByText("No photos")).toBeNull();
  });

  it.each(manifest.languages.available)("names the photos' listbox in the language in use (%s)", (code) => {
    const messages = locale(code);
    const rig = fakeApi({ language: code, messages });
    initRuntime(rig.api);
    act(() => rig.setPhotos([photo("a")]));
    render(<FilmstripPanel />);
    expect(screen.getByRole("listbox", { name: messages.Filmstrip })).toBeTruthy();
  });

  it("names its settings and fills the height's range into their tooltips in the language in use", () => {
    const fr = locale("fr");
    initRuntime(fakeApi({ language: "fr", messages: fr }).api);
    render(<FilmstripSettings />);
    expect(screen.getByText(fr["List view"])).toBeTruthy();
    const height = screen.getByText(fr["Vertical strip height (px)"]).getAttribute("title") ?? "";
    expect(height).toMatch(/120/);
    expect(height).toMatch(/2000/);
    expect(height).not.toMatch(/\{(min|max)\}/);
    expect(height).not.toMatch(/tallest/);
  });
});
