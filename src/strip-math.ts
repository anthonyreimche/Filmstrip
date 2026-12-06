// Windowing math for the virtualized strip: one scroll container over `count`
// square cells of `cell` px separated by `gap` px, with `pad` px of breathing
// room at both ends. Pure and DOM-free so it can be node-tested.

export interface StripWindow {
  /** First rendered index (inclusive). */
  start: number;
  /** Last rendered index (exclusive). */
  end: number;
}

/** The index range worth rendering for a viewport of `viewport` px scrolled to
 *  `scroll` px, padded by `overscan` cells on both sides. */
export function visibleRange(
  scroll: number,
  viewport: number,
  cell: number,
  gap: number,
  count: number,
  overscan: number,
): StripWindow {
  const stride = cell + gap;
  if (stride <= 0 || count <= 0 || viewport <= 0) return { start: 0, end: 0 };
  const start = Math.min(count, Math.max(0, Math.floor(scroll / stride) - overscan));
  const end = Math.min(count, Math.ceil((scroll + viewport) / stride) + overscan);
  return { start, end: Math.max(start, end) };
}

/** Leading-edge offset of cell `index` within the strip. */
export function cellOffset(index: number, cell: number, gap: number, pad: number): number {
  return pad + index * (cell + gap);
}

/** Total scrollable length of the strip. */
export function stripLength(count: number, cell: number, gap: number, pad: number): number {
  if (count <= 0) return 0;
  return pad * 2 + count * cell + (count - 1) * gap;
}

/** Scroll offset that brings cell `index` fully into a `viewport` px window
 *  currently at `scroll`, or null when it is already fully visible. Nudges by
 *  the strip padding so the cell lands with breathing room at the edge. */
export function scrollIntoView(
  scroll: number,
  viewport: number,
  index: number,
  cell: number,
  gap: number,
  pad: number,
): number | null {
  const lead = cellOffset(index, cell, gap, pad);
  return revealSpan(scroll, viewport, lead, lead + cell, pad);
}

/** Scroll offset that puts the middle of cell `index` in the middle of a
 *  `viewport` px window over a `length` px strip, held inside the strip's scroll
 *  range so the first and last cells stop at its ends. */
export function scrollToCentre(
  viewport: number,
  index: number,
  cell: number,
  gap: number,
  pad: number,
  length: number,
): number {
  const middle = cellOffset(index, cell, gap, pad) + cell / 2 - viewport / 2;
  return Math.max(0, Math.min(middle, length - viewport));
}

/** Scroll offset that brings the span from `lead` to `tail` fully into a
 *  `viewport` px window currently at `scroll`, `margin` px clear of the edge it
 *  enters at, or null when it is already fully visible. A span too tall for the
 *  window shows from its start. */
export function revealSpan(
  scroll: number,
  viewport: number,
  lead: number,
  tail: number,
  margin: number,
): number | null {
  if (tail - lead + margin * 2 > viewport) {
    const start = Math.max(0, lead - margin);
    return Math.abs(scroll - start) < 1 ? null : start;
  }
  if (lead < scroll) return Math.max(0, lead - margin);
  if (tail > scroll + viewport) return tail + margin - viewport;
  return null;
}

/** Breathing room at both ends of the strip and around each thumbnail. */
export const PAD = 6;
export const GAP = 4;
/** The smallest a thumbnail gets, however thin the rail. */
export const MIN_CELL = 40;
/** The shortest a vertical strip gets, however few photos it shows. */
export const MIN_VERTICAL = 96;

/** What a bottom rail spends besides its cells and their pads: the panel
 *  header and the strip's scrollbar. Measured: a 112px rail gives 61px cells. */
export const BOTTOM_CHROME = 39;

/** The cell width core's hover rating row needs: five small stars on a 12px
 *  pitch from an 8px inset end at 66px, plus the 6px inset on the right.
 *  A narrower cell clips the fifth star. */
export const RATING_ROW_CELL = 72;

/** The height a new bottom strip opens at: just tall enough for the rating row. */
export const DEFAULT_STRIP_HEIGHT = BOTTOM_CHROME + PAD * 2 + RATING_ROW_CELL;

/** The thumbnail size a scroller `cross` px across gives: the room inside the
 *  pads, held at MIN_CELL while the pads can give way, and never more than the
 *  scroller itself, which clips whatever overhangs it. */
export function fitCell(cross: number): number {
  return Math.max(0, Math.min(cross, Math.max(MIN_CELL, cross - PAD * 2)));
}

/** The thumbnail size a bottom rail of `railHeight` px gives. */
export function bottomCellSize(railHeight: number): number {
  return fitCell(railHeight - BOTTOM_CHROME);
}

/** How far above a cell's bottom edge core's hover rating row starts: the
 *  scrim's padding, the filename line and the stars. Measured: 29px down a 72px
 *  cell, 180px down a 223px one. */
export const RATING_ROW_RISE = 43;

/** Whether a `cell` px thumbnail's hover stars sit clear below its middle, so a
 *  plain click on the thumbnail lands on the picture rather than a star. */
export function canRateFromThumbnail(cell: number): boolean {
  return cell - RATING_ROW_RISE >= cell / 2 + PAD;
}

/** A vertical strip's height: its content's `length`, up to `max`. */
export function verticalStripHeight(length: number, max: number): number {
  return Math.max(MIN_VERTICAL, Math.min(length, max));
}
