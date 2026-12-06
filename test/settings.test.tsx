// Preferences ▸ Extensions ▸ Filmstrip.

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { initRuntime } from "../src/rt";
import { FilmstripSettings } from "../src/Settings";
import { fakeApi, type Rig } from "./support/fake-api";

let rig: Rig;

beforeEach(() => {
  rig = fakeApi();
  initRuntime(rig.api);
});
afterEach(cleanup);

describe("the settings section", () => {
  it("spaces its settings in one Stack, as sibling sections do", () => {
    const { container } = render(<FilmstripSettings />);
    const root = container.firstElementChild as HTMLElement;
    expect(root.dataset.testid).toBe("stack");
    expect(root.dataset.gap).toBe("10");
  });

  it("explains its settings in tooltips, never hint paragraphs", () => {
    const { container } = render(<FilmstripSettings />);
    expect(container.querySelectorAll("p")).toHaveLength(0);
    expect(screen.getByText("Rate from thumbnails").getAttribute("title")).toMatch(/stars/);
    expect(screen.getByText("List view").getAttribute("title")).toMatch(/left or right/);
  });

  it("has no field without a control", () => {
    render(<FilmstripSettings />);
    for (const field of screen.queryAllByTestId("field")) {
      expect(field.querySelector("input")).not.toBeNull();
    }
  });

  it("offers List view wherever the strip is docked", () => {
    render(<FilmstripSettings />);
    const list = screen.getAllByRole("switch")[1];
    act(() => fireEvent.click(list));
    expect(rig.settings.get("listView")).toBe(true);
  });

  it("keeps the active photo centred only once it is turned on", () => {
    render(<FilmstripSettings />);
    const centred = screen.getAllByRole("switch")[2] as HTMLInputElement;
    expect(centred.checked).toBe(false);
    act(() => fireEvent.click(centred));
    expect(rig.settings.get("keepActiveCentred")).toBe(true);
    expect(screen.getByText("Keep active photo centred").getAttribute("title")).toMatch(/middle/);
  });

  it("doesn't promise dimensions and camera in a docked rail", () => {
    render(<FilmstripSettings />);
    const tip = screen.getByText("List view").getAttribute("title") ?? "";
    expect(tip).not.toMatch(/once the rail is wide enough/);
    expect(tip).toMatch(/floating/);
  });

  it("sets the vertical strip height", () => {
    render(<FilmstripSettings />);
    const input = screen.getByRole("spinbutton");
    expect((input as HTMLInputElement).value).toBe("420");
    act(() => fireEvent.change(input, { target: { value: "600" } }));
    expect(rig.settings.get("verticalHeight")).toBe(600);
    expect(input.getAttribute("min")).toBe("120");
  });

  it("names the height's unit in its label", () => {
    render(<FilmstripSettings />);
    expect(screen.getByText("Vertical strip height (px)")).toBeTruthy();
  });

  it("snaps a height below the minimum up to it when the field loses focus", () => {
    render(<FilmstripSettings />);
    const input = screen.getByRole("spinbutton") as HTMLInputElement;
    act(() => fireEvent.change(input, { target: { value: "50" } }));
    act(() => fireEvent.blur(input));
    expect(rig.settings.get("verticalHeight")).toBe(120);
    expect(input.value).toBe("120");
  });

  it("snaps a low height on Enter too", () => {
    render(<FilmstripSettings />);
    const input = screen.getByRole("spinbutton") as HTMLInputElement;
    act(() => fireEvent.change(input, { target: { value: "50" } }));
    act(() => fireEvent.keyDown(input, { key: "Enter" }));
    expect(input.value).toBe("120");
  });

  it("never stores or shows a height above the maximum", () => {
    render(<FilmstripSettings />);
    const input = screen.getByRole("spinbutton") as HTMLInputElement;
    act(() => fireEvent.change(input, { target: { value: "6000" } }));
    expect(rig.settings.get("verticalHeight")).toBe(2000);
    expect(input.value).toBe("2000");
  });

  it("snaps an out-of-range stored height into range when the field loses focus", () => {
    rig.settings.set("verticalHeight", 6000);
    render(<FilmstripSettings />);
    const input = screen.getByRole("spinbutton") as HTMLInputElement;
    act(() => fireEvent.blur(input));
    expect(input.value).toBe("2000");
  });
});
