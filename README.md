# Filmstrip
Vertical/horizontal filmstrip for Safelight

A resizable strip of thumbnails docked under the Develop canvas, showing exactly
what your Library is showing: same folder, same filters, same sort order. Move
through a shoot, compare frames and cull without ever leaving the editor.

![Clicks on a strip of thumbnails under the photo open one colourful house after another, and a drag on its edge makes the strip taller.](media/clip-step.webp)

## Use it

Press **F6** and the strip docks along the bottom of the Develop module.
**View ▸ Filmstrip** shows it floating over the canvas instead; F6 is the way to
bring it back along the bottom.

- **Click** a thumbnail to open it. **Ctrl+click** adds or removes it from the
  selection, **Shift+click** selects a range, **double-click** opens it in
  Develop from anywhere.
- **←/→** step through photos as they always have. The strip follows and scrolls
  to keep the active photo in the middle, or only scrolls it into view with
  *Keep active photo centred* off.
- A **screen reader** reads each photo with its file name, its marks and whether
  it is selected.
- **Drag the top edge** to resize. Thumbnails grow and shrink with the strip.
- The **mouse wheel** scrolls it, no need to aim for the scrollbar.
- **Click the header** to fold the strip down out of the way, and again to bring
  it back at the same size.
- Ratings, flags, colour labels and virtual-copy names all read the same as
  the Library grid. The stars are display-only, so a click anywhere on a
  thumbnail selects it; turn on *Rate from thumbnails* to rate by clicking them.
  They take the click only on thumbnails big enough that the stars sit below the
  middle, so drag the strip taller or dock it at a side to rate this way.

## Cull without leaving Develop

Every Library shortcut works while the strip is open, including any you have
rebound under *Preferences ▸ Shortcuts*:

| Keys | Action |
|---|---|
| `1`–`5`, `0` | Rate, clear rating |
| `P`, `X`, `U` | Pick, reject, unflag |
| `6`–`9` | Colour labels |
| `Alt+[`, `Alt+]` | Rotate |
| `F2` | Rename |
| `Ctrl+R` | Show in folder |
| `Delete` | Remove from catalogue |
| `Ctrl+A` | Select everything the strip is showing |

Develop keeps its own keys where they overlap: `Delete` still deletes a selected
mask component while you are painting one.

**Right-click** any frame for the Library's context menu: open, rename, show in
folder, copy and paste settings, rotate, re-import, export data, remove, delete
from disk. Menu items added by your other extensions (Virtual Copies and
friends) appear here too.

## Dock it anywhere

The strip is a normal Safelight dock panel. Drag its header to a left or right
rail for a vertical filmstrip, or drop it anywhere else to float it. It stays
there across restarts. Hiding it with F6 and showing it again puts it back along
the bottom at its starting height.

A vertical strip takes the height its photos need, up to *Vertical strip
height*, and sits in the rail like any other panel, so a crowded rail still
scrolls. Where the strip runs taller than its rail or floating window, the rail
or window scrolls to keep the active photo in view, unless you have scrolled
the strip out of sight to work in other panels.

Docked vertically or floating it can also show the Library's list rows instead
of thumbnails: filename, flags and rating at a glance. A floating window widened
past about 670px adds dimensions and camera; a side rail never gets that wide.

## Settings

*Preferences ▸ Extensions ▸ Filmstrip*

| Setting | Default | Notes |
|---|---|---|
| Rate from thumbnails | Off | Clicking a thumbnail's stars rates the photo, on thumbnails big enough that the stars sit below the middle. Elsewhere, and off, the stars only show the rating, so clicks on them select the photo. `1`–`5`, `0` and the right-click menu rate either way. |
| List view | Off | Rows instead of thumbnails while the strip is docked left or right, or floating. A strip along the bottom is one thumbnail tall, so it keeps its thumbnails. |
| Keep active photo centred | On | Every change of the active photo scrolls the strip to put it in the middle, with frames before and after it on both sides. Near the start or end of the folder the strip stops at its edge. The mouse wheel still scrolls freely until the next change. |
| Vertical strip height (px) | 420 | The tallest a strip docked left or right, or floating, grows, from 120 to 2000. With fewer photos it takes only the room they need. |

## Languages

From 1.4.0, on Safelight 3.2.11 or newer, the strip and Preferences ▸ Filmstrip follow Safelight's language: English, French, German, Simplified Chinese and Traditional Chinese. The translations are in `locales/`, keyed by the English text.

## How it works

The photo order comes from `api.catalog.useVisiblePhotos()`, the same list the
Library grid renders and the arrow keys walk, extension filters and custom sorts
included, so the strip never disagrees with the grid.

Cells are Safelight's own thumbnail and list-row components, and the menu and
shortcuts are core's (`usePhotoActions`, `useCullingShortcuts`) rather than a
reimplementation. That is why they match the grid down to your rebound keys and
other extensions' menu items. Thumbnails load lazily as they scroll into view
and the strip is virtualised, so large catalogues stay smooth.

Orientation comes from `api.dock.usePanelPlacement()`. Bottom dock rails are a
core capability added alongside this extension, opt-in per panel, so a vertical
panel can never be dragged into a horizontal strip.

## Requirements

Safelight **3.2.11** or newer.

## Building

```
npm ci
npm run typecheck
npm run build        # bundles src/ to dist/index.js
npm test             # vitest
npm run update-types # fetch Safelight's newest src/safelight.d.ts
```

Safelight installs releases, not the repo. Pushing a `v*` tag runs
`.github/workflows/release.yml`, which builds the extension, checks that
`safelight.json` has the tag's version and attaches a zip of `safelight.json`,
`dist/`, `README.md` and `LICENSE` to a GitHub Release. The repo's
`safelight-extension` topic lists it in the open source extension library.

MIT licensed.
