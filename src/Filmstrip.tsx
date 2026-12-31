// The filmstrip panel. Renders the Library's current visible order as one
// virtualized strip of core cells — horizontal thumbnails when docked in a
// bottom rail, vertical thumbnails or list rows in a side rail or floating
// window. The thumbnail size follows the rail's cross-axis, so resizing the
// rail resizes the cells. Along the bottom the strip fills the rail's height;
// vertically it takes its content's height, up to the height preference.
//
// Selection, the right-click menu and the culling shortcuts all come from core,
// so the strip behaves exactly like the Library grid — extension-contributed
// menu items and rebound keys included.

import { React, api } from "./rt";
import type { MouseEvent as ReactMouseEvent } from "react";
import { useKeepCentred } from "./keep-centred";
import { useListView } from "./list-view";
import { useRateFromThumbnails } from "./rate-from-thumbnails";
import { useVerticalHeight } from "./vertical-height";
import {
  GAP,
  PAD,
  canRateFromThumbnail,
  cellOffset,
  fitCell,
  revealSpan,
  scrollIntoView,
  scrollToCentre,
  stripLength,
  verticalStripHeight,
  visibleRange,
} from "./strip-math";

const OVERSCAN = 8;
/** Core's list-row height (LibraryGrid renders the same rows at 53px). */
const LIST_ROW = 53;
/** What core's full list row spends besides the filename: its padding, preview,
 *  rating, dimension and camera columns and the gaps between them. */
const FULL_ROW_FIXED = 432;
/** The filename room a full row must keep. Less, and widening the window cuts
 *  the names a compact row showed whole. */
const FULL_ROW_NAME = 240;
/** Rows below this width drop their dimension and camera columns. Core caps
 *  side rails at 440px, so docked rows are always compact; only a floating
 *  window gets wide enough. */
const LIST_COMPACT_WIDTH = FULL_ROW_FIXED + FULL_ROW_NAME;

/** The thickness of a scrollbar here, styled as the strip's own would be. */
function scrollbarThickness(host: HTMLElement): number {
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;top:0;left:0;width:100px;height:100px;overflow:scroll;visibility:hidden";
  host.appendChild(probe);
  const thickness = probe.offsetWidth - probe.clientWidth;
  probe.remove();
  return thickness;
}

/** The nearest ancestor that scrolls vertically: a side rail's column or a
 *  floating window's body. A vertical strip takes its content's height, so where
 *  that runs past the room it has, this scrolls rather than the strip. */
function verticalScroller(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const { overflowY } = getComputedStyle(p);
    if ((overflowY === "auto" || overflowY === "scroll") && p.scrollHeight > p.clientHeight) return p;
  }
  return null;
}

/** How long a smooth scroll of the rail can go without moving before it counts
 *  as ended or cancelled. A scroll in flight moves every frame. */
const SCROLL_QUIET_MS = 120;
/** How long after a photo switch the rail keeps the active photo in view. Other
 *  panels react to the same switch: History adds a step, grows by a row and
 *  scrolls that row into view a few milliseconds later, which cancels a smooth
 *  scroll already started and moves the strip down under it. */
const FOLLOW_MS = 1000;

/** The strip's top edge in `outer`'s scrolled content, in layout px. */
function stripTopIn(strip: HTMLElement, outer: HTMLElement): number {
  const outerBox = outer.getBoundingClientRect();
  // The interface scale zooms the body, which scales rects but not scroll offsets.
  const zoom = outerBox.height > 0 && outer.offsetHeight > 0 ? outerBox.height / outer.offsetHeight : 1;
  return (strip.getBoundingClientRect().top - outerBox.top) / zoom - outer.clientTop + outer.scrollTop;
}

/** Smooth-scroll `outer` until the strip's span from `lead` to `tail` (px below
 *  the strip's top edge) shows. Returns whether it had to scroll. */
function revealInScroller(strip: HTMLElement, outer: HTMLElement, lead: number, tail: number): boolean {
  const top = stripTopIn(strip, outer);
  const target = revealSpan(outer.scrollTop, outer.clientHeight, top + lead, top + tail, PAD);
  // Scroll offsets round to device pixels, so a landed scroll can sit a
  // fraction short of a fractional target.
  if (target == null || Math.abs(target - outer.scrollTop) < 1) return false;
  outer.scrollTo({ top: target, behavior: "smooth" });
  return true;
}

/** Keep the strip's span from `lead` to `tail` in view in `outer` while the
 *  photo switch settles: reveal it now, then again whenever the rail's panels
 *  change size or a scroll ends or is cancelled with it out of view. A strip
 *  scrolled wholly out of `outer` stays put, since the user has moved on to the
 *  rail's other panels, and the wheel or a press in the rail hands it back to
 *  the user. Returns the cleanup. */
function followInScroller(strip: HTMLElement, outer: HTMLElement, lead: number, tail: number): () => void {
  const top = stripTopIn(strip, outer);
  if (top >= outer.scrollTop + outer.clientHeight || top + strip.offsetHeight <= outer.scrollTop) return () => {};

  let quiet: ReturnType<typeof setTimeout> | undefined;
  const reveal = () => revealInScroller(strip, outer, lead, tail);
  const waitForQuiet = () => {
    clearTimeout(quiet);
    quiet = setTimeout(() => {
      if (reveal()) waitForQuiet();
    }, SCROLL_QUIET_MS);
  };
  const resized = new ResizeObserver(() => {
    reveal();
    waitForQuiet();
  });
  for (const panel of outer.children) resized.observe(panel);

  const stop = () => {
    clearTimeout(quiet);
    clearTimeout(expiry);
    resized.disconnect();
    outer.removeEventListener("scroll", waitForQuiet);
    outer.removeEventListener("wheel", stop, true);
    outer.removeEventListener("pointerdown", stop, true);
  };
  const expiry = setTimeout(stop, FOLLOW_MS);
  outer.addEventListener("scroll", waitForQuiet, { passive: true });
  outer.addEventListener("wheel", stop, { capture: true, passive: true });
  outer.addEventListener("pointerdown", stop, true);
  reveal();
  waitForQuiet();
  return stop;
}

/** How far an expanded stack's tray (Safelight 3.2.11) reaches toward the next
 *  cell: half the gap, along the strip; 3px of room across it. */
function trayReach(horizontal: boolean, gap: number): Record<`--sl-stack-${"x" | "y"}`, string | undefined> {
  const half = `${gap / 2}px`;
  return horizontal ? { "--sl-stack-x": half, "--sl-stack-y": undefined } : { "--sl-stack-x": "3px", "--sl-stack-y": half };
}

export function FilmstripPanel() {
  const { side } = api.dock.usePanelPlacement();
  const horizontal = side === "bottom";
  const photos = api.catalog.useVisiblePhotos();
  const useCatalogStore = api.stores.useCatalogStore;
  const activePhotoId = useCatalogStore((s) => s.activePhotoId);
  const selectedIds = useCatalogStore((s) => s.selectedIds);
  const select = useCatalogStore((s) => s.select);
  const toggleSelect = useCatalogStore((s) => s.toggleSelect);
  const selectRange = useCatalogStore((s) => s.selectRange);
  const setRating = useCatalogStore((s) => s.setRating);
  const t = api.i18n.useT();

  // Rating, flag, label, rotate, remove/delete, rename, reveal and select-all,
  // on the same rebindable combos the grid uses. The strip sizes its cells from
  // the rail, so it leaves - / = to the Library grid.
  api.catalog.useCullingShortcuts({ sizeSteps: false });
  const { onContextMenu, overlays } = api.catalog.usePhotoActions();

  // A list needs rows, which a one-thumbnail-tall bottom rail has no room for.
  const list = useListView() && !horizontal;
  const rateFromThumbnails = useRateFromThumbnails();
  const keepCentred = useKeepCentred();
  const maxVertical = useVerticalHeight();

  // State, not a ref: the empty state unmounts the scroller, and the effects
  // below must run again for the new one when photos come back.
  const [scroller, setScroller] = React.useState<HTMLDivElement | null>(null);
  const [box, setBox] = React.useState({ main: 0, outer: 0, client: 0, bar: 0 });
  const [scroll, setScroll] = React.useState(0);

  // Track the scroller's box (main = scroll axis) so cells follow rail resizes.
  // Across the strip, `outer` includes the scrollbar's room and `client` only
  // what it leaves while one is shown.
  React.useEffect(() => {
    const el = scroller;
    if (!el) return;
    const bar = scrollbarThickness(el);
    const measure = () =>
      setBox(
        horizontal
          ? { main: el.clientWidth, outer: el.offsetHeight, client: el.clientHeight, bar }
          : { main: el.clientHeight, outer: el.offsetWidth, client: el.clientWidth, bar },
      );
    measure();
    setScroll(horizontal ? el.scrollLeft : el.scrollTop);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [scroller, horizontal]);

  // A vertical wheel scrolls the horizontal strip (the only scrollable axis).
  // Native non-passive listener so the consumed event can't bubble-scroll.
  React.useEffect(() => {
    const el = scroller;
    if (!el || !horizontal) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.deltaY || e.deltaX) return;
      el.scrollLeft += e.deltaY;
      e.preventDefault();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [scroller, horizontal]);

  // Thumbnails always leave the scrollbar its room, so they keep their size as
  // it comes and goes.
  const cellRoom = Math.max(0, box.outer - box.bar);
  const thumb = fitCell(cellRoom);
  // A small cell's hover stars cross its middle, where a click means "open".
  const rates = rateFromThumbnails && canRateFromThumbnail(thumb);
  // Extent along the scroll axis: a square thumbnail, or a full-width row.
  const step = list ? LIST_ROW : thumb;
  const gap = list ? 0 : GAP;
  const pad = list ? 0 : PAD;
  const count = photos.length;
  const total = stripLength(count, step, gap, pad);
  const scrolls = total > (horizontal ? box.main : maxVertical);
  // Centred across the strip: the pad, or less where a thin rail squeezes it.
  // With no scrollbar shown, its room is shared out on both sides.
  const inset = Math.max(0, Math.floor(((scrolls ? cellRoom : box.outer) - thumb) / 2));
  const activeIndex = activePhotoId
    ? photos.findIndex((p) => p.id === activePhotoId)
    : -1;

  // Keep the active photo in view as core's ←/→ (or the Library) moves it, or
  // in the middle of the strip while that preference is on.
  React.useEffect(() => {
    const el = scroller;
    if (!el || activeIndex < 0 || !box.main) return;
    const current = horizontal ? el.scrollLeft : el.scrollTop;
    // Centring always scrolls, even where the strip already sits: a strip that
    // grows as it mounts may have a smooth scroll on its way to the middle it
    // had a moment ago, and only a new scroll takes that one back.
    const target = keepCentred
      ? scrollToCentre(box.main, activeIndex, step, gap, pad, total)
      : scrollIntoView(current, box.main, activeIndex, step, gap, pad);
    if (target != null) {
      el.scrollTo(
        horizontal
          ? { left: target, behavior: "smooth" }
          : { top: target, behavior: "smooth" },
      );
    }
    if (horizontal) return;
    const outer = verticalScroller(el);
    if (!outer) return;
    const lead = cellOffset(activeIndex, step, gap, pad) - (target ?? current);
    return followInScroller(el, outer, lead, lead + step);
  }, [scroller, activeIndex, horizontal, step, gap, pad, box.main, keepCentred, total]);

  // Stable id-taking handlers so a selection change re-renders only the two
  // memoized cells whose selected/active flipped (mirrors the Library grid).
  const photosRef = React.useRef(photos);
  photosRef.current = photos;

  const handleClick = React.useCallback(
    (id: string, e: ReactMouseEvent) => {
      if (e.shiftKey) selectRange(id, photosRef.current.map((p) => p.id));
      else if (e.ctrlKey || e.metaKey) toggleSelect(id);
      else select(id);
    },
    [select, toggleSelect, selectRange],
  );

  const handleDoubleClick = React.useCallback(
    (id: string) => {
      select(id);
      api.navigation.goTo("develop");
    },
    [select],
  );

  const handleRate = React.useCallback(
    (id: string, rating: number) => void setRating(id, rating),
    [setRating],
  );

  const handleScroll = () => {
    if (scroller) setScroll(horizontal ? scroller.scrollLeft : scroller.scrollTop);
  };

  if (count === 0) {
    return (
      <div
        className="text-[11px] text-text-muted"
        style={
          horizontal
            ? { height: "100%", minHeight: 48, display: "flex", alignItems: "center", justifyContent: "center" }
            : { padding: "0.5rem 0.75rem" }
        }
      >
        {t("No photos")}
      </div>
    );
  }

  const { start, end } = visibleRange(scroll, box.main, step, gap, count, OVERSCAN);
  const Thumbnail = api.components.Thumbnail;
  const PhotoListRow = api.components.PhotoListRow;

  return (
    <div style={{ height: horizontal ? "100%" : undefined }}>
      <div
        ref={setScroller}
        role="listbox"
        aria-label={t("Filmstrip")}
        aria-multiselectable
        // The strip takes the focus itself when its active photo is out of view.
        // Its arrow keys then stay the app's, as they are from a photo.
        data-app-keys=""
        onScroll={handleScroll}
        style={{
          height: horizontal ? "100%" : verticalStripHeight(total, maxVertical),
          overflowX: horizontal && scrolls ? "scroll" : "hidden",
          overflowY: horizontal || !(list || scrolls) ? "hidden" : "auto",
          scrollbarGutter: horizontal || list || !scrolls ? undefined : "stable",
          position: "relative",
        }}
      >
        <div
          style={
            horizontal
              ? { width: total, height: "100%", position: "relative", ...trayReach(true, gap) }
              : { height: total, width: "100%", position: "relative", ...trayReach(false, gap) }
          }
        >
          {photos.slice(start, end).map((p, i) => {
            const offset = cellOffset(start + i, step, gap, pad);
            return (
              <div
                key={p.id}
                style={
                  horizontal
                    ? { position: "absolute", left: offset, top: inset }
                    : list
                      ? { position: "absolute", top: offset, left: 0, right: 0 }
                      : { position: "absolute", top: offset, left: inset }
                }
              >
                {list ? (
                  <PhotoListRow
                    photo={p}
                    selected={selectedIds.has(p.id)}
                    active={p.id === activePhotoId}
                    compact={box.client < LIST_COMPACT_WIDTH}
                    onClick={handleClick}
                    onDoubleClick={handleDoubleClick}
                    onContextMenu={onContextMenu}
                  />
                ) : (
                  <Thumbnail
                    photo={p}
                    selected={selectedIds.has(p.id)}
                    active={p.id === activePhotoId}
                    size={thumb}
                    onClick={handleClick}
                    onDoubleClick={handleDoubleClick}
                    onContextMenu={onContextMenu}
                    onRatingChange={rates ? handleRate : undefined}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
      {overlays}
    </div>
  );
}
