// The strip itself, rendered over the fake API.

import { act, cleanup, render, screen, within } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { FilmstripPanel } from "../src/Filmstrip";
import { initRuntime } from "../src/rt";
import { BAR, BOX, FakeResizeObserver, fakeApi, installLayout, photo, type Rig } from "./support/fake-api";

let rig: Rig;

beforeAll(installLayout);
beforeEach(() => {
  rig = fakeApi();
  initRuntime(rig.api);
});
afterEach(() => {
  cleanup();
  FakeResizeObserver.live.clear();
  BOX.width = 800;
  BOX.height = 83;
});

const three = () => [photo("a"), photo("b"), photo("c")];

function scroller(container: HTMLElement): HTMLElement {
  const el = [...container.querySelectorAll<HTMLElement>("div")].find(
    (d) => d.style.overflowX !== "",
  );
  if (!el) throw new Error("no scroller");
  return el;
}

describe("an empty visible list that fills again", () => {
  it("shows thumbnails when photos arrive after an empty first render", () => {
    render(<FilmstripPanel />);
    expect(screen.getByText("No photos")).toBeTruthy();
    act(() => rig.setPhotos(three()));
    expect(screen.getAllByTestId("thumb")).toHaveLength(3);
  });

  it("recovers after the list empties and refills while mounted", () => {
    act(() => rig.setPhotos(three()));
    render(<FilmstripPanel />);
    expect(screen.getAllByTestId("thumb")).toHaveLength(3);
    // Unflagging the only pick under a Picks filter empties the list; the
    // observer then reports the removed scroller as 0×0.
    act(() => rig.setPhotos([]));
    act(() => FakeResizeObserver.fire());
    expect(screen.getByText("No photos")).toBeTruthy();
    act(() => rig.setPhotos([photo("a")]));
    expect(screen.getAllByTestId("thumb")).toHaveLength(1);
    // Sized from the rail again, not the 40px floor.
    expect(screen.getByTestId("thumb").dataset.size).toBe(String(BOX.height - BAR - 12));
  });
});

describe("a vertical strip", () => {
  it("in a side rail sizes to its content instead of the rail", () => {
    rig.setSide("right");
    BOX.width = 310;
    act(() => rig.setPhotos([photo("a")]));
    const { container } = render(<FilmstripPanel />);
    // One 288px thumbnail plus the 6px pads.
    expect(scroller(container).style.height).toBe("300px");
  });

  it("stops growing at the height preference", () => {
    rig.setSide("left");
    BOX.width = 300;
    act(() => rig.setPhotos(three()));
    const { container } = render(<FilmstripPanel />);
    expect(scroller(container).style.height).toBe("420px");
    act(() => rig.api.settings.set("verticalHeight", 600));
    expect(scroller(container).style.height).toBe("600px");
    act(() => rig.api.settings.set("verticalHeight", 5));
    expect(scroller(container).style.height).toBe("120px");
  });

  it("floating in list view takes only the rows' height", () => {
    rig.setSide("float");
    rig.settings.set("listView", true);
    BOX.width = 720;
    act(() => rig.setPhotos(["a", "b", "c", "d", "e", "f"].map(photo)));
    const { container } = render(<FilmstripPanel />);
    expect(screen.getAllByTestId("row")).toHaveLength(6);
    expect(scroller(container).style.height).toBe(`${6 * 53}px`);
    expect(screen.getAllByTestId("row")[0].dataset.compact).toBe("false");
  });

  it("keeps list rows compact in a floating window too narrow for a full row's filename", () => {
    rig.setSide("float");
    rig.settings.set("listView", true);
    // A full row's fixed columns take about 430px, which left a 472px window a
    // 39px filename column and a 520px one 88px.
    for (const width of [472, 520, 600]) {
      BOX.width = width;
      act(() => rig.setPhotos(three()));
      render(<FilmstripPanel />);
      expect(screen.getAllByTestId("row")[0].dataset.compact).toBe("true");
      cleanup();
    }
  });

  it("keeps list rows compact in a side rail at its widest", () => {
    rig.setSide("right");
    rig.settings.set("listView", true);
    // Core caps rails at 440px; the scroller's client width is about 430.
    BOX.width = 430;
    act(() => rig.setPhotos(three()));
    render(<FilmstripPanel />);
    expect(screen.getAllByTestId("row")[0].dataset.compact).toBe("true");
  });
});

describe("rating from the hover stars", () => {
  beforeEach(() => rig.settings.set("rateFromThumbnails", true));

  it("stays off in a default bottom cell, where the stars cross its middle", () => {
    // A 123px rail leaves a 94px scroller, 84px inside its scrollbar, and 72px cells.
    BOX.height = 94;
    act(() => rig.setPhotos(three()));
    render(<FilmstripPanel />);
    const [cell] = screen.getAllByTestId("thumb");
    expect(cell.dataset.size).toBe("72");
    expect(cell.dataset.rates).toBe("false");
  });

  it("works once the cell is big enough that the stars sit below its middle", () => {
    BOX.height = 245;
    act(() => rig.setPhotos(three()));
    render(<FilmstripPanel />);
    expect(screen.getAllByTestId("thumb")[0].dataset.rates).toBe("true");
  });

  it("works in a side rail's wide thumbnails", () => {
    rig.setSide("left");
    BOX.width = 300;
    act(() => rig.setPhotos(three()));
    render(<FilmstripPanel />);
    expect(screen.getAllByTestId("thumb")[0].dataset.rates).toBe("true");
  });

  it("stays off at any size while the preference is off", () => {
    rig.settings.set("rateFromThumbnails", false);
    BOX.height = 245;
    act(() => rig.setPhotos(three()));
    render(<FilmstripPanel />);
    expect(screen.getAllByTestId("thumb")[0].dataset.rates).toBe("false");
  });
});

describe("the shortest bottom rail", () => {
  it("keeps every thumbnail whole inside the scroller", () => {
    BOX.height = 24;
    act(() => rig.setPhotos(three()));
    render(<FilmstripPanel />);
    const cell = screen.getAllByTestId("thumb")[0];
    const size = Number(cell.dataset.size);
    const top = parseFloat((cell.parentElement as HTMLElement).style.top);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(top + size).toBeLessThanOrEqual(BOX.height);
  });
});

describe("a vertical strip's scrollbar", () => {
  it("shows only when list rows overflow", () => {
    rig.setSide("left");
    rig.settings.set("listView", true);
    BOX.width = 300;
    act(() => rig.setPhotos(three()));
    const { container } = render(<FilmstripPanel />);
    expect(scroller(container).style.overflowY).toBe("auto");
  });

  it("keeps its gutter for thumbnails, whose size follows the width", () => {
    rig.setSide("left");
    BOX.width = 300;
    act(() => rig.setPhotos(three()));
    const { container } = render(<FilmstripPanel />);
    const el = scroller(container);
    expect(el.style.overflowY).toBe("auto");
    expect(el.style.getPropertyValue("scrollbar-gutter")).toBe("stable");
  });
});

describe("a vertical strip whose photos all fit", () => {
  const fits = () => {
    rig.setSide("left");
    BOX.width = 229;
    rig.settings.set("verticalHeight", 2000);
    act(() => rig.setPhotos(three()));
    return render(<FilmstripPanel />).container;
  };

  it("keeps no empty scrollbar gutter", () => {
    const el = scroller(fits());
    expect(el.style.overflowY).toBe("hidden");
    expect(el.style.getPropertyValue("scrollbar-gutter")).toBe("");
  });

  it("centres its thumbnails across the strip", () => {
    fits();
    const cell = screen.getAllByTestId("thumb")[0];
    const left = parseFloat((cell.parentElement as HTMLElement).style.left);
    const right = BOX.width - left - Number(cell.dataset.size);
    expect(left).toBe(right);
  });

  it("keeps the thumbnail size a scrolling strip of the same width has", () => {
    fits();
    const fitting = screen.getAllByTestId("thumb")[0].dataset.size;
    cleanup();
    rig.settings.set("verticalHeight", 420);
    render(<FilmstripPanel />);
    expect(screen.getAllByTestId("thumb")[0].dataset.size).toBe(fitting);
    expect(fitting).toBe(String(BOX.width - BAR - 12));
  });
});

describe("a bottom strip's scrollbar", () => {
  it("is hidden while every photo fits", () => {
    act(() => rig.setPhotos(three()));
    const { container } = render(<FilmstripPanel />);
    expect(scroller(container).style.overflowX).toBe("hidden");
  });

  it("shows once the photos run past the strip", () => {
    BOX.width = 200;
    act(() => rig.setPhotos(three()));
    const { container } = render(<FilmstripPanel />);
    expect(scroller(container).style.overflowX).toBe("scroll");
  });

  it("leaves the thumbnail size alone as it comes and goes", () => {
    act(() => rig.setPhotos(three()));
    render(<FilmstripPanel />);
    const fitting = screen.getAllByTestId("thumb")[0];
    expect(fitting.dataset.size).toBe(String(BOX.height - BAR - 12));
    cleanup();
    BOX.width = 200;
    render(<FilmstripPanel />);
    expect(screen.getAllByTestId("thumb")[0].dataset.size).toBe(fitting.dataset.size);
  });

  it("centres the thumbnails top to bottom while it is hidden", () => {
    act(() => rig.setPhotos(three()));
    render(<FilmstripPanel />);
    const cell = screen.getAllByTestId("thumb")[0];
    const top = parseFloat((cell.parentElement as HTMLElement).style.top);
    expect(top).toBe(BOX.height - top - Number(cell.dataset.size));
  });
});

describe("following the active photo along the bottom", () => {
  // Ten 61px thumbnails in a 200px strip: 658px of strip, 458px of scroll.
  const ten = () => ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"].map(photo);
  const lefts = (spy: { mock: { calls: unknown[][] } }) =>
    spy.mock.calls.map(([opts]) => (opts as ScrollToOptions).left);

  function strip(centred?: boolean) {
    BOX.width = 200;
    if (centred !== undefined) rig.settings.set("keepActiveCentred", centred);
    act(() => rig.setPhotos(ten()));
    const spy = vi.spyOn(HTMLElement.prototype, "scrollTo").mockImplementation(function land(
      this: HTMLElement,
      opts?: ScrollToOptions | number,
    ) {
      if (typeof opts === "object" && opts.left != null) {
        Object.defineProperty(this, "scrollLeft", { configurable: true, value: opts.left });
      }
    });
    render(<FilmstripPanel />);
    return spy;
  }

  afterEach(() => vi.restoreAllMocks());

  it("puts it in the middle by default", () => {
    const spy = strip();
    act(() => rig.setActive("e"));
    expect(lefts(spy)).toEqual([266 + 61 / 2 - 100]);
  });

  it("only scrolls far enough to show it while Keep active photo centred is off", () => {
    const spy = strip(false);
    act(() => rig.setActive("e"));
    // The fifth thumbnail spans 266-327; it lands 6px clear of the right edge.
    expect(lefts(spy)).toEqual([327 + 6 - 200]);
  });

  it("puts it in the middle while Keep active photo centred is on", () => {
    const spy = strip(true);
    act(() => rig.setActive("e"));
    expect(lefts(spy)).toEqual([266 + 61 / 2 - 100]);
  });

  it("takes back a scroll still on its way when the strip resizes", () => {
    const spy = strip(true);
    spy.mockImplementation(() => {});
    act(() => rig.setActive("b"));
    // Wider, the second thumbnail's middle sits left of the strip's middle, so
    // the strip belongs at its start, where it still is: the 1.5px scroll
    // already under way must not land.
    BOX.width = 400;
    act(() => FakeResizeObserver.fire());
    expect(lefts(spy)).toEqual([71 + 61 / 2 - 100, 0]);
  });

  it("stops at either end of the strip rather than leaving empty room", () => {
    const spy = strip(true);
    act(() => rig.setActive("j"));
    act(() => rig.setActive("a"));
    expect(lefts(spy)).toEqual([458, 0]);
  });
});

describe("the vertical empty state", () => {
  it("sits at the top left like the rail's other empty states", () => {
    rig.setSide("left");
    render(<FilmstripPanel />);
    const note = screen.getByText("No photos");
    expect(note.style.justifyContent).not.toBe("center");
    expect(note.style.alignItems).not.toBe("center");
    expect(note.style.height).toBe("");
    expect(note.style.padding).not.toBe("");
  });
});

describe("a vertical strip taller than the rail or window holding it", () => {
  // Seven 278px thumbnails in a 300px rail: 1982px of strip, all of it within a
  // 2000px height preference, so the strip itself has nothing to scroll. The
  // rail column or floating window body scrolls instead, showing 700px.
  const VIEW = 700;
  const STRIP = 1982;

  interface TallStrip {
    outer: HTMLElement;
    calls: ScrollToOptions[];
    /** Finish the last smooth scroll, as the rail would a few frames later. */
    land(): void;
    /** Another panel scrolls the rail itself, instantly. */
    jump(top: number): void;
    /** A panel above grows by `px`, moving the strip down the rail. */
    grow(px: number): void;
  }

  function tallStrip({ stripTop = 0, zoom = 1 } = {}): TallStrip {
    rig.setSide("left");
    BOX.width = 300;
    BOX.height = STRIP;
    rig.settings.set("verticalHeight", 2000);
    act(() => rig.setPhotos(["a", "b", "c", "d", "e", "f", "g"].map(photo)));

    const outer = document.createElement("div");
    outer.style.overflowY = "auto";
    document.body.appendChild(outer);
    const calls: ScrollToOptions[] = [];
    let scrollTop = 0;
    let above = stripTop;
    Object.defineProperties(outer, {
      clientHeight: { value: VIEW },
      offsetHeight: { value: VIEW },
      scrollHeight: { value: 2400 },
      scrollTop: { get: () => scrollTop, set: (v: number) => (scrollTop = v) },
    });
    outer.getBoundingClientRect = () => new DOMRect(0, 0, 300, VIEW * zoom);
    outer.scrollTo = ((opts: ScrollToOptions) => {
      calls.push(opts);
    }) as typeof outer.scrollTo;

    const { container } = render(<FilmstripPanel />, { container: outer });
    const strip = scroller(container);
    expect(strip.style.height).toBe(`${STRIP}px`);
    strip.getBoundingClientRect = () => new DOMRect(0, above - scrollTop * zoom, 300, STRIP * zoom);
    const scrolled = () => act(() => void outer.dispatchEvent(new Event("scroll")));
    return {
      outer,
      calls,
      land() {
        const top = calls.at(-1)?.top;
        if (top == null) return;
        scrollTop = top;
        scrolled();
      },
      jump(top) {
        scrollTop = top;
        scrolled();
      },
      grow(px) {
        above += px * zoom;
        act(() => FakeResizeObserver.fire());
      },
    };
  }

  it("scrolls the container to bring the active photo into view", () => {
    const { calls } = tallStrip();
    act(() => rig.setActive("b"));
    expect(calls).toEqual([]);
    act(() => rig.setActive("g"));
    // The seventh thumbnail spans 1698-1976; it lands 6px clear of the bottom.
    expect(calls).toEqual([{ top: 1976 + 6 - VIEW, behavior: "smooth" }]);
  });

  it("measures the strip in layout pixels under the interface scale's zoom", () => {
    // At 125% a strip 100 layout px down the container reports 125 visual px.
    const { calls } = tallStrip({ stripTop: 125, zoom: 1.25 });
    act(() => rig.setActive("g"));
    expect(calls).toEqual([{ top: 100 + 1976 + 6 - VIEW, behavior: "smooth" }]);
  });

  it("leaves a container scrolled away from the strip where it is", () => {
    const { calls } = tallStrip({ stripTop: VIEW + 100 });
    act(() => rig.setActive("g"));
    expect(calls).toEqual([]);
  });

  describe("while other panels react to the same photo switch", () => {
    // History adds a step for the new photo, grows by a row and scrolls that
    // row into view, all within a few milliseconds of the switch.
    const GOAL = 1976 + 6 - VIEW;
    /** Long enough for one stalled scroll to count as ended, not two. */
    const STALL = 200;

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("scrolls again when another panel's scroll cancels the reveal", () => {
      const t = tallStrip();
      act(() => rig.setActive("g"));
      // History's scroll lands before the smooth one moves, cancelling it
      // without a scroll event.
      act(() => vi.advanceTimersByTime(STALL));
      expect(t.calls).toEqual([
        { top: GOAL, behavior: "smooth" },
        { top: GOAL, behavior: "smooth" },
      ]);
      t.land();
      act(() => vi.advanceTimersByTime(2000));
      expect(t.calls).toHaveLength(2);
    });

    it("scrolls again when another panel pulls the rail back", () => {
      const t = tallStrip();
      act(() => rig.setActive("g"));
      t.jump(GOAL - 300);
      act(() => vi.advanceTimersByTime(STALL));
      expect(t.calls).toEqual([
        { top: GOAL, behavior: "smooth" },
        { top: GOAL, behavior: "smooth" },
      ]);
    });

    it("re-aims when a panel above grows and moves the strip down", () => {
      const t = tallStrip();
      act(() => rig.setActive("g"));
      t.land();
      t.grow(26);
      expect(t.calls.at(-1)).toEqual({ top: GOAL + 26, behavior: "smooth" });
      t.land();
      const settled = t.calls.length;
      act(() => vi.advanceTimersByTime(2000));
      expect(t.calls).toHaveLength(settled);
    });

    it("reveals a photo that was in view when another panel scrolls it out", () => {
      const t = tallStrip();
      act(() => rig.setActive("a"));
      expect(t.calls).toEqual([]);
      t.jump(600);
      act(() => vi.advanceTimersByTime(STALL));
      expect(t.calls).toEqual([{ top: 0, behavior: "smooth" }]);
      t.land();
      act(() => vi.advanceTimersByTime(2000));
      expect(t.calls).toHaveLength(1);
    });

    it("lets the user take the rail back with the wheel", () => {
      const t = tallStrip();
      act(() => rig.setActive("g"));
      t.land();
      act(() => void t.outer.dispatchEvent(new WheelEvent("wheel", { deltaY: -300 })));
      t.jump(GOAL - 300);
      act(() => vi.advanceTimersByTime(2000));
      expect(t.calls).toHaveLength(1);
    });

    it("lets the user take the rail back with a click or drag", () => {
      const t = tallStrip();
      act(() => rig.setActive("g"));
      t.land();
      act(() => void t.outer.dispatchEvent(new Event("pointerdown")));
      t.jump(0);
      act(() => vi.advanceTimersByTime(2000));
      expect(t.calls).toHaveLength(1);
    });

    it("stops following once the switch has settled", () => {
      const t = tallStrip();
      act(() => rig.setActive("g"));
      t.land();
      act(() => vi.advanceTimersByTime(2000));
      t.jump(0);
      t.grow(26);
      act(() => vi.advanceTimersByTime(2000));
      expect(t.calls).toHaveLength(1);
    });
  });
});

describe("the strip's photos in the accessibility tree", () => {
  it.each([
    ["thumbnails along the bottom", "bottom", false],
    ["thumbnails in a side rail", "right", false],
    ["list rows in a side rail", "right", true],
  ] as const)("are the options of a multi-select listbox, as %s", (_name, side, listView) => {
    rig.setSide(side);
    rig.settings.set("listView", listView);
    act(() => rig.setPhotos(three()));
    render(<FilmstripPanel />);
    const strip = screen.getByRole("listbox", { name: "Filmstrip" });
    expect(strip.getAttribute("aria-multiselectable")).toBe("true");
    expect(within(strip).getAllByRole("option")).toHaveLength(3);
  });

  // Safelight leaves a focused listbox's arrow keys to the listbox. The strip
  // takes focus itself when no photo in it is active, and has no keys of its own.
  it("leaves the arrow keys to the app while the strip itself has focus", () => {
    act(() => rig.setPhotos(three()));
    render(<FilmstripPanel />);
    expect(screen.getByRole("listbox").hasAttribute("data-app-keys")).toBe(true);
  });
});

// SafeLight #372: an expanded stack's members sit on one tray that reaches
// halfway across the gap between cells, along the strip.
describe("the reach of an expanded stack's tray", () => {
  const cells = (container: HTMLElement) => scroller(container).firstElementChild as HTMLElement;

  it("runs across a horizontal strip", () => {
    act(() => rig.setPhotos(three()));
    const { container } = render(<FilmstripPanel />);
    expect(cells(container).style.getPropertyValue("--sl-stack-x")).toBe("2px");
    expect(cells(container).style.getPropertyValue("--sl-stack-y")).toBe("");
  });

  it("runs down a vertical strip", () => {
    rig.setSide("right");
    BOX.width = 310;
    act(() => rig.setPhotos(three()));
    const { container } = render(<FilmstripPanel />);
    expect(cells(container).style.getPropertyValue("--sl-stack-x")).toBe("3px");
    expect(cells(container).style.getPropertyValue("--sl-stack-y")).toBe("2px");
  });
});
