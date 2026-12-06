// The windowing and sizing math, DOM-free.

import { describe, expect, it } from "vitest";
import {
  BOTTOM_CHROME,
  MIN_VERTICAL,
  PAD,
  RATING_ROW_CELL,
  RATING_ROW_RISE,
  bottomCellSize,
  canRateFromThumbnail,
  fitCell,
  cellOffset,
  revealSpan,
  scrollIntoView,
  scrollToCentre,
  stripLength,
  verticalStripHeight,
  visibleRange,
} from "../src/strip-math";

// cell 100, gap 4 → stride 104; pad 6.

describe("stripLength", () => {
  it("is 0 for an empty strip", () => expect(stripLength(0, 100, 4, 6)).toBe(0));
  it("is the pads plus the cell for one cell", () => expect(stripLength(1, 100, 4, 6)).toBe(112));
  it("adds n-1 gaps for n cells", () => expect(stripLength(3, 100, 4, 6)).toBe(6 + 300 + 8 + 6));
});

describe("cellOffset", () => {
  it("puts the first cell after the pad", () => expect(cellOffset(0, 100, 4, 6)).toBe(6));
  it("steps later cells by the stride", () => expect(cellOffset(2, 100, 4, 6)).toBe(6 + 208));
});

describe("visibleRange", () => {
  it("renders nothing for an empty catalogue", () =>
    expect(visibleRange(0, 500, 100, 4, 0, 2)).toEqual({ start: 0, end: 0 }));
  it("renders nothing for a zero viewport", () =>
    expect(visibleRange(0, 0, 100, 4, 50, 2)).toEqual({ start: 0, end: 0 }));
  it("clamps the start to 0 and overscans the end", () =>
    expect(visibleRange(0, 500, 100, 4, 50, 2)).toEqual({ start: 0, end: 7 }));
  it("windows around the scroll position mid-strip", () =>
    expect(visibleRange(1040, 500, 100, 4, 50, 2)).toEqual({ start: 8, end: 17 }));
  it("clamps to the count at the end", () =>
    expect(visibleRange(10000, 500, 100, 4, 50, 2)).toEqual({ start: 50, end: 50 }));
});

describe("scrollIntoView", () => {
  it("leaves a visible cell alone", () => expect(scrollIntoView(0, 500, 2, 100, 4, 6)).toBeNull());
  it("aligns a cell before the window to its leading edge minus the pad", () =>
    expect(scrollIntoView(1040, 500, 3, 100, 4, 6)).toBe(cellOffset(3, 100, 4, 6) - 6));
  it("never scrolls negative for index 0", () => expect(scrollIntoView(1040, 500, 0, 100, 4, 6)).toBe(0));
  it("aligns a cell past the window to its trailing edge plus the pad", () =>
    expect(scrollIntoView(0, 500, 10, 100, 4, 6)).toBe(cellOffset(10, 100, 4, 6) + 100 + 6 - 500));
  it("still lands the leading edge of a cell wider than the viewport", () =>
    expect(scrollIntoView(0, 80, 5, 100, 4, 6) ?? 0).toBeGreaterThan(0));
});

describe("bottomCellSize", () => {
  // Measured in the app: core's 112px bottom rail gives 61px cells.
  it("matches the measured cell of a 112px rail", () => {
    expect(BOTTOM_CHROME + 2 * PAD + 61).toBe(112);
    expect(bottomCellSize(112)).toBe(61);
  });
  it("is too small for the hover rating row at 112px", () =>
    expect(bottomCellSize(112)).toBeLessThan(RATING_ROW_CELL));
});

describe("verticalStripHeight", () => {
  it("fits a short list", () => expect(verticalStripHeight(318, 420)).toBe(318));
  it("stops at the preference", () => expect(verticalStripHeight(5000, 420)).toBe(420));
  it("never drops below the minimum", () => expect(verticalStripHeight(53, 420)).toBe(MIN_VERTICAL));
});

describe("fitCell", () => {
  it("leaves the pads around a roomy cell", () => expect(fitCell(84)).toBe(72));
  it("holds the minimum while the pads can give way", () => expect(fitCell(46)).toBe(40));
  it("never grows past the scroller's height", () => expect(fitCell(24)).toBe(24));
  it("is 0 before the scroller is measured", () => expect(fitCell(0)).toBe(0));
});

describe("canRateFromThumbnail", () => {
  // Measured: the hover stars start 29px down a 72px cell and 180px down a 223px one.
  it("matches the measured rating row", () => {
    expect(72 - RATING_ROW_RISE).toBe(29);
    expect(223 - RATING_ROW_RISE).toBe(180);
  });
  it("is off where the stars cross the middle", () => expect(canRateFromThumbnail(72)).toBe(false));
  it("is off right at the edge of the middle", () => expect(canRateFromThumbnail(2 * RATING_ROW_RISE)).toBe(false));
  it("is on for a big cell", () => expect(canRateFromThumbnail(223)).toBe(true));
});

describe("revealSpan", () => {
  it("leaves a span already in view", () => expect(revealSpan(100, 500, 200, 400, 6)).toBeNull());
  it("scrolls back to a span above, leaving the margin", () => expect(revealSpan(300, 500, 200, 400, 6)).toBe(194));
  it("never scrolls before the start", () => expect(revealSpan(300, 500, 2, 200, 6)).toBe(0));
  it("scrolls on to a span below, leaving the margin", () => expect(revealSpan(0, 500, 400, 600, 6)).toBe(106));
  // Aligning one edge of a span taller than the window hides the other, so a
  // caller that reveals again on every settle would swing between them.
  it("shows the start of a span taller than the window", () => {
    expect(revealSpan(0, 100, 200, 478, 6)).toBe(194);
    expect(revealSpan(300, 100, 200, 478, 6)).toBe(194);
  });
  it("leaves a span taller than the window once its start shows", () =>
    expect(revealSpan(194, 100, 200, 478, 6)).toBeNull());
});

describe("scrollToCentre", () => {
  // Ten cells: 6 + 1000 + 36 + 6 = 1048px of strip, 500px of viewport, 548px of scroll.
  const LENGTH = stripLength(10, 100, 4, 6);
  it("puts the cell's middle in the viewport's middle", () =>
    expect(scrollToCentre(500, 5, 100, 4, 6, LENGTH)).toBe(cellOffset(5, 100, 4, 6) + 50 - 250));
  it("stops at the start for the first cells", () => expect(scrollToCentre(500, 1, 100, 4, 6, LENGTH)).toBe(0));
  it("stops at the end for the last cells", () => expect(scrollToCentre(500, 9, 100, 4, 6, LENGTH)).toBe(548));
  it("stays at 0 when everything fits", () => expect(scrollToCentre(2000, 9, 100, 4, 6, LENGTH)).toBe(0));
});
