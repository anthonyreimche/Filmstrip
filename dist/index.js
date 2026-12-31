//#region src/rt.ts
var React;
var api;
var ui;
function initRuntime(a) {
	api = a;
	React = a.react;
	ui = a.ui;
}
//#endregion
//#region src/keep-centred.ts
var KEY$3 = "keepActiveCentred";
function useKeepCentred() {
	return React.useSyncExternalStore((onChange) => api.settings.onChange(onChange), () => api.settings.get(KEY$3, true));
}
function setKeepCentred(value) {
	api.settings.set(KEY$3, value);
}
//#endregion
//#region src/list-view.ts
var KEY$2 = "listView";
function useListView() {
	return React.useSyncExternalStore((onChange) => api.settings.onChange(onChange), () => api.settings.get(KEY$2, false));
}
function setListView(value) {
	api.settings.set(KEY$2, value);
}
//#endregion
//#region src/rate-from-thumbnails.ts
var KEY$1 = "rateFromThumbnails";
function useRateFromThumbnails() {
	return React.useSyncExternalStore((onChange) => api.settings.onChange(onChange), () => api.settings.get(KEY$1, false));
}
function setRateFromThumbnails(value) {
	api.settings.set(KEY$1, value);
}
//#endregion
//#region src/vertical-height.ts
var KEY = "verticalHeight";
var VERTICAL_HEIGHT_MAX = 2e3;
function clampVerticalHeight(v) {
	return Math.min(VERTICAL_HEIGHT_MAX, Math.max(120, typeof v === "number" && Number.isFinite(v) ? Math.round(v) : 420));
}
/** The stored value as typed, for the settings field: clamping each keystroke
*  would turn the "6" of a typed 600 into the minimum. */
function useVerticalHeightSetting() {
	return React.useSyncExternalStore((onChange) => api.settings.onChange(onChange), () => api.settings.get(KEY, 420));
}
/** The height the strip uses: the setting, kept within bounds. */
function useVerticalHeight() {
	return clampVerticalHeight(useVerticalHeightSetting());
}
/** Store a typed height. Only the maximum applies while typing: more digits
*  never bring a number back under it, but the "6" of a typed 600 is below the
*  minimum on its way there. */
function setVerticalHeight(value) {
	if (Number.isFinite(value)) api.settings.set(KEY, Math.min(VERTICAL_HEIGHT_MAX, Math.round(value)));
}
/** Snap the stored height into range, once typing is done. */
function commitVerticalHeight() {
	const stored = api.settings.get(KEY, 420);
	const snapped = clampVerticalHeight(stored);
	if (snapped !== stored) api.settings.set(KEY, snapped);
}
//#endregion
//#region src/strip-math.ts
/** The index range worth rendering for a viewport of `viewport` px scrolled to
*  `scroll` px, padded by `overscan` cells on both sides. */
function visibleRange(scroll, viewport, cell, gap, count, overscan) {
	const stride = cell + gap;
	if (stride <= 0 || count <= 0 || viewport <= 0) return {
		start: 0,
		end: 0
	};
	const start = Math.min(count, Math.max(0, Math.floor(scroll / stride) - overscan));
	const end = Math.min(count, Math.ceil((scroll + viewport) / stride) + overscan);
	return {
		start,
		end: Math.max(start, end)
	};
}
/** Leading-edge offset of cell `index` within the strip. */
function cellOffset(index, cell, gap, pad) {
	return pad + index * (cell + gap);
}
/** Total scrollable length of the strip. */
function stripLength(count, cell, gap, pad) {
	if (count <= 0) return 0;
	return pad * 2 + count * cell + (count - 1) * gap;
}
/** Scroll offset that brings cell `index` fully into a `viewport` px window
*  currently at `scroll`, or null when it is already fully visible. Nudges by
*  the strip padding so the cell lands with breathing room at the edge. */
function scrollIntoView(scroll, viewport, index, cell, gap, pad) {
	const lead = cellOffset(index, cell, gap, pad);
	return revealSpan(scroll, viewport, lead, lead + cell, pad);
}
/** Scroll offset that puts the middle of cell `index` in the middle of a
*  `viewport` px window over a `length` px strip, held inside the strip's scroll
*  range so the first and last cells stop at its ends. */
function scrollToCentre(viewport, index, cell, gap, pad, length) {
	const middle = cellOffset(index, cell, gap, pad) + cell / 2 - viewport / 2;
	return Math.max(0, Math.min(middle, length - viewport));
}
/** Scroll offset that brings the span from `lead` to `tail` fully into a
*  `viewport` px window currently at `scroll`, `margin` px clear of the edge it
*  enters at, or null when it is already fully visible. A span too tall for the
*  window shows from its start. */
function revealSpan(scroll, viewport, lead, tail, margin) {
	if (tail - lead + margin * 2 > viewport) {
		const start = Math.max(0, lead - margin);
		return Math.abs(scroll - start) < 1 ? null : start;
	}
	if (lead < scroll) return Math.max(0, lead - margin);
	if (tail > scroll + viewport) return tail + margin - viewport;
	return null;
}
/** The thumbnail size a scroller `cross` px across gives: the room inside the
*  pads, held at MIN_CELL while the pads can give way, and never more than the
*  scroller itself, which clips whatever overhangs it. */
function fitCell(cross) {
	return Math.max(0, Math.min(cross, Math.max(40, cross - 12)));
}
/** Whether a `cell` px thumbnail's hover stars sit clear below its middle, so a
*  plain click on the thumbnail lands on the picture rather than a star. */
function canRateFromThumbnail(cell) {
	return cell - 43 >= cell / 2 + 6;
}
/** A vertical strip's height: its content's `length`, up to `max`. */
function verticalStripHeight(length, max) {
	return Math.max(96, Math.min(length, max));
}
//#endregion
//#region src/Filmstrip.tsx
var OVERSCAN = 8;
/** Core's list-row height (LibraryGrid renders the same rows at 53px). */
var LIST_ROW = 53;
/** Rows below this width drop their dimension and camera columns. Core caps
*  side rails at 440px, so docked rows are always compact; only a floating
*  window gets wide enough. */
var LIST_COMPACT_WIDTH = 672;
/** The thickness of a scrollbar here, styled as the strip's own would be. */
function scrollbarThickness(host) {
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
function verticalScroller(el) {
	for (let p = el.parentElement; p; p = p.parentElement) {
		const { overflowY } = getComputedStyle(p);
		if ((overflowY === "auto" || overflowY === "scroll") && p.scrollHeight > p.clientHeight) return p;
	}
	return null;
}
/** How long a smooth scroll of the rail can go without moving before it counts
*  as ended or cancelled. A scroll in flight moves every frame. */
var SCROLL_QUIET_MS = 120;
/** How long after a photo switch the rail keeps the active photo in view. Other
*  panels react to the same switch: History adds a step, grows by a row and
*  scrolls that row into view a few milliseconds later, which cancels a smooth
*  scroll already started and moves the strip down under it. */
var FOLLOW_MS = 1e3;
/** The strip's top edge in `outer`'s scrolled content, in layout px. */
function stripTopIn(strip, outer) {
	const outerBox = outer.getBoundingClientRect();
	const zoom = outerBox.height > 0 && outer.offsetHeight > 0 ? outerBox.height / outer.offsetHeight : 1;
	return (strip.getBoundingClientRect().top - outerBox.top) / zoom - outer.clientTop + outer.scrollTop;
}
/** Smooth-scroll `outer` until the strip's span from `lead` to `tail` (px below
*  the strip's top edge) shows. Returns whether it had to scroll. */
function revealInScroller(strip, outer, lead, tail) {
	const top = stripTopIn(strip, outer);
	const target = revealSpan(outer.scrollTop, outer.clientHeight, top + lead, top + tail, 6);
	if (target == null || Math.abs(target - outer.scrollTop) < 1) return false;
	outer.scrollTo({
		top: target,
		behavior: "smooth"
	});
	return true;
}
/** Keep the strip's span from `lead` to `tail` in view in `outer` while the
*  photo switch settles: reveal it now, then again whenever the rail's panels
*  change size or a scroll ends or is cancelled with it out of view. A strip
*  scrolled wholly out of `outer` stays put, since the user has moved on to the
*  rail's other panels, and the wheel or a press in the rail hands it back to
*  the user. Returns the cleanup. */
function followInScroller(strip, outer, lead, tail) {
	const top = stripTopIn(strip, outer);
	if (top >= outer.scrollTop + outer.clientHeight || top + strip.offsetHeight <= outer.scrollTop) return () => {};
	let quiet;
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
	outer.addEventListener("wheel", stop, {
		capture: true,
		passive: true
	});
	outer.addEventListener("pointerdown", stop, true);
	reveal();
	waitForQuiet();
	return stop;
}
/** How far an expanded stack's tray (Safelight 3.2.11) reaches toward the next
*  cell: half the gap, along the strip; 3px of room across it. */
function trayReach(horizontal, gap) {
	const half = `${gap / 2}px`;
	return horizontal ? {
		"--sl-stack-x": half,
		"--sl-stack-y": void 0
	} : {
		"--sl-stack-x": "3px",
		"--sl-stack-y": half
	};
}
function FilmstripPanel() {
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
	api.catalog.useCullingShortcuts({ sizeSteps: false });
	const { onContextMenu, overlays } = api.catalog.usePhotoActions();
	const list = useListView() && !horizontal;
	const rateFromThumbnails = useRateFromThumbnails();
	const keepCentred = useKeepCentred();
	const maxVertical = useVerticalHeight();
	const [scroller, setScroller] = React.useState(null);
	const [box, setBox] = React.useState({
		main: 0,
		outer: 0,
		client: 0,
		bar: 0
	});
	const [scroll, setScroll] = React.useState(0);
	React.useEffect(() => {
		const el = scroller;
		if (!el) return;
		const bar = scrollbarThickness(el);
		const measure = () => setBox(horizontal ? {
			main: el.clientWidth,
			outer: el.offsetHeight,
			client: el.clientHeight,
			bar
		} : {
			main: el.clientHeight,
			outer: el.offsetWidth,
			client: el.clientWidth,
			bar
		});
		measure();
		setScroll(horizontal ? el.scrollLeft : el.scrollTop);
		const ro = new ResizeObserver(measure);
		ro.observe(el);
		return () => ro.disconnect();
	}, [scroller, horizontal]);
	React.useEffect(() => {
		const el = scroller;
		if (!el || !horizontal) return;
		const onWheel = (e) => {
			if (!e.deltaY || e.deltaX) return;
			el.scrollLeft += e.deltaY;
			e.preventDefault();
		};
		el.addEventListener("wheel", onWheel, { passive: false });
		return () => el.removeEventListener("wheel", onWheel);
	}, [scroller, horizontal]);
	const cellRoom = Math.max(0, box.outer - box.bar);
	const thumb = fitCell(cellRoom);
	const rates = rateFromThumbnails && canRateFromThumbnail(thumb);
	const step = list ? LIST_ROW : thumb;
	const gap = list ? 0 : 4;
	const pad = list ? 0 : 6;
	const count = photos.length;
	const total = stripLength(count, step, gap, pad);
	const scrolls = total > (horizontal ? box.main : maxVertical);
	const inset = Math.max(0, Math.floor(((scrolls ? cellRoom : box.outer) - thumb) / 2));
	const activeIndex = activePhotoId ? photos.findIndex((p) => p.id === activePhotoId) : -1;
	React.useEffect(() => {
		const el = scroller;
		if (!el || activeIndex < 0 || !box.main) return;
		const current = horizontal ? el.scrollLeft : el.scrollTop;
		const target = keepCentred ? scrollToCentre(box.main, activeIndex, step, gap, pad, total) : scrollIntoView(current, box.main, activeIndex, step, gap, pad);
		if (target != null) el.scrollTo(horizontal ? {
			left: target,
			behavior: "smooth"
		} : {
			top: target,
			behavior: "smooth"
		});
		if (horizontal) return;
		const outer = verticalScroller(el);
		if (!outer) return;
		const lead = cellOffset(activeIndex, step, gap, pad) - (target ?? current);
		return followInScroller(el, outer, lead, lead + step);
	}, [
		scroller,
		activeIndex,
		horizontal,
		step,
		gap,
		pad,
		box.main,
		keepCentred,
		total
	]);
	const photosRef = React.useRef(photos);
	photosRef.current = photos;
	const handleClick = React.useCallback((id, e) => {
		if (e.shiftKey) selectRange(id, photosRef.current.map((p) => p.id));
		else if (e.ctrlKey || e.metaKey) toggleSelect(id);
		else select(id);
	}, [
		select,
		toggleSelect,
		selectRange
	]);
	const handleDoubleClick = React.useCallback((id) => {
		select(id);
		api.navigation.goTo("develop");
	}, [select]);
	const handleRate = React.useCallback((id, rating) => void setRating(id, rating), [setRating]);
	const handleScroll = () => {
		if (scroller) setScroll(horizontal ? scroller.scrollLeft : scroller.scrollTop);
	};
	if (count === 0) return /* @__PURE__ */ React.createElement("div", {
		className: "text-[11px] text-text-muted",
		style: horizontal ? {
			height: "100%",
			minHeight: 48,
			display: "flex",
			alignItems: "center",
			justifyContent: "center"
		} : { padding: "0.5rem 0.75rem" }
	}, t("No photos"));
	const { start, end } = visibleRange(scroll, box.main, step, gap, count, OVERSCAN);
	const Thumbnail = api.components.Thumbnail;
	const PhotoListRow = api.components.PhotoListRow;
	return /* @__PURE__ */ React.createElement("div", { style: { height: horizontal ? "100%" : void 0 } }, /* @__PURE__ */ React.createElement("div", {
		ref: setScroller,
		role: "listbox",
		"aria-label": t("Filmstrip"),
		"aria-multiselectable": true,
		"data-app-keys": "",
		onScroll: handleScroll,
		style: {
			height: horizontal ? "100%" : verticalStripHeight(total, maxVertical),
			overflowX: horizontal && scrolls ? "scroll" : "hidden",
			overflowY: horizontal || !(list || scrolls) ? "hidden" : "auto",
			scrollbarGutter: horizontal || list || !scrolls ? void 0 : "stable",
			position: "relative"
		}
	}, /* @__PURE__ */ React.createElement("div", { style: horizontal ? {
		width: total,
		height: "100%",
		position: "relative",
		...trayReach(true, gap)
	} : {
		height: total,
		width: "100%",
		position: "relative",
		...trayReach(false, gap)
	} }, photos.slice(start, end).map((p, i) => {
		const offset = cellOffset(start + i, step, gap, pad);
		return /* @__PURE__ */ React.createElement("div", {
			key: p.id,
			style: horizontal ? {
				position: "absolute",
				left: offset,
				top: inset
			} : list ? {
				position: "absolute",
				top: offset,
				left: 0,
				right: 0
			} : {
				position: "absolute",
				top: offset,
				left: inset
			}
		}, list ? /* @__PURE__ */ React.createElement(PhotoListRow, {
			photo: p,
			selected: selectedIds.has(p.id),
			active: p.id === activePhotoId,
			compact: box.client < LIST_COMPACT_WIDTH,
			onClick: handleClick,
			onDoubleClick: handleDoubleClick,
			onContextMenu
		}) : /* @__PURE__ */ React.createElement(Thumbnail, {
			photo: p,
			selected: selectedIds.has(p.id),
			active: p.id === activePhotoId,
			size: thumb,
			onClick: handleClick,
			onDoubleClick: handleDoubleClick,
			onContextMenu,
			onRatingChange: rates ? handleRate : void 0
		}));
	}))), overlays);
}
//#endregion
//#region src/Settings.tsx
var RATE_TIP = "Click a thumbnail's stars to rate it. Only thumbnails big enough that the stars sit below the middle take the click: drag the strip taller, or dock it left or right. Elsewhere, and with this off, the stars only show the rating, so a click anywhere on a thumbnail selects it. The 1–5 and 0 keys and the right-click menu rate either way.";
var LIST_TIP = "While the strip is docked left or right, or floating, show the Library's list rows instead of thumbnails: filename, flags and rating, plus dimensions and camera in a floating window wide enough for them. A strip along the bottom keeps its thumbnails.";
var CENTRED_TIP = "Every time the active photo changes, scroll the strip so that photo sits in the middle, with the frames before and after it on both sides. Near the start or end of the folder the strip stops at its edge. The mouse wheel still scrolls freely until the next photo change. Off, the strip only scrolls once the active photo reaches an edge.";
var HEIGHT_TIP = "The tallest a strip docked left or right, or floating, grows, from {min} to {max}. With fewer photos it takes only the room they need.";
function FilmstripSettings() {
	const list = useListView();
	const rate = useRateFromThumbnails();
	const centred = useKeepCentred();
	const height = useVerticalHeightSetting();
	const t = api.i18n.useT();
	return /* @__PURE__ */ React.createElement(ui.Stack, { gap: 10 }, /* @__PURE__ */ React.createElement(ui.Toggle, {
		checked: rate,
		onChange: setRateFromThumbnails,
		label: /* @__PURE__ */ React.createElement("span", { title: t(RATE_TIP) }, t("Rate from thumbnails"))
	}), /* @__PURE__ */ React.createElement(ui.Toggle, {
		checked: list,
		onChange: setListView,
		label: /* @__PURE__ */ React.createElement("span", { title: t(LIST_TIP) }, t("List view"))
	}), /* @__PURE__ */ React.createElement(ui.Toggle, {
		checked: centred,
		onChange: setKeepCentred,
		label: /* @__PURE__ */ React.createElement("span", { title: t(CENTRED_TIP) }, t("Keep active photo centred"))
	}), /* @__PURE__ */ React.createElement(ui.Field, { label: /* @__PURE__ */ React.createElement("span", { title: t(HEIGHT_TIP, {
		min: 120,
		max: VERTICAL_HEIGHT_MAX
	}) }, t("Vertical strip height (px)")) }, /* @__PURE__ */ React.createElement(ui.NumberInput, {
		value: height,
		width: "62px",
		step: 10,
		min: 120,
		max: VERTICAL_HEIGHT_MAX,
		onChange: setVerticalHeight,
		onBlur: commitVerticalHeight,
		onKeyDown: (e) => {
			if (e.key === "Enter") commitVerticalHeight();
		}
	})));
}
//#endregion
//#region src/index.tsx
var EXT_ID = "com.safelight.filmstrip";
var PANEL_ID = `${EXT_ID}.panel`;
function activate(a) {
	initRuntime(a);
	api.registerPanel({
		id: PANEL_ID,
		title: "Filmstrip",
		component: FilmstripPanel,
		allowBottomDock: true,
		defaultDock: {
			module: "develop",
			direction: "bottom",
			order: 0,
			height: 123
		}
	});
	api.registerKeybinding({
		id: `${EXT_ID}.toggle`,
		label: "Toggle Filmstrip",
		category: "General",
		defaultCombo: "F6",
		handler: () => api.dock.togglePanel(PANEL_ID)
	});
	api.registerSettings({
		title: "Filmstrip",
		fields: [],
		component: FilmstripSettings,
		keywords: [
			"list view",
			"rows",
			"thumbnails",
			"filmstrip",
			"rating",
			"stars",
			"rate",
			"height",
			"centre",
			"center",
			"scroll",
			"follow"
		]
	});
}
function deactivate() {}
//#endregion
export { activate, deactivate };
