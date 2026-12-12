// Preferences ▸ Extensions ▸ Filmstrip. A custom section rather than declarative
// fields for the tooltips, which declarative fields can't carry before 3.2.9.
// List view and the height only change a vertical strip (docked left or right,
// or floating); their tooltips say so.

import { React, api, ui } from "./rt";
import { setKeepCentred, useKeepCentred } from "./keep-centred";
import { setListView, useListView } from "./list-view";
import { setRateFromThumbnails, useRateFromThumbnails } from "./rate-from-thumbnails";
import {
  VERTICAL_HEIGHT_MAX,
  VERTICAL_HEIGHT_MIN,
  commitVerticalHeight,
  setVerticalHeight,
  useVerticalHeightSetting,
} from "./vertical-height";

const RATE_TIP =
  "Click a thumbnail's stars to rate it. Only thumbnails big enough that the stars sit below the middle take the click: drag the strip taller, or dock it left or right. Elsewhere, and with this off, the stars only show the rating, so a click anywhere on a thumbnail selects it. The 1–5 and 0 keys and the right-click menu rate either way.";
const LIST_TIP =
  "While the strip is docked left or right, or floating, show the Library's list rows instead of thumbnails: filename, flags and rating, plus dimensions and camera in a floating window wide enough for them. A strip along the bottom keeps its thumbnails.";
const CENTRED_TIP =
  "Every time the active photo changes, scroll the strip so that photo sits in the middle, with the frames before and after it on both sides. Near the start or end of the folder the strip stops at its edge. The mouse wheel still scrolls freely until the next photo change. Off, the strip only scrolls once the active photo reaches an edge.";
const HEIGHT_TIP =
  "The tallest a strip docked left or right, or floating, grows, from {min} to {max}. With fewer photos it takes only the room they need.";

export function FilmstripSettings() {
  const list = useListView();
  const rate = useRateFromThumbnails();
  const centred = useKeepCentred();
  const height = useVerticalHeightSetting();
  const t = api.i18n.useT();

  return (
    <ui.Stack gap={10}>
      <ui.Toggle
        checked={rate}
        onChange={setRateFromThumbnails}
        label={<span title={t(RATE_TIP)}>{t("Rate from thumbnails")}</span>}
      />
      <ui.Toggle
        checked={list}
        onChange={setListView}
        label={<span title={t(LIST_TIP)}>{t("List view")}</span>}
      />
      <ui.Toggle
        checked={centred}
        onChange={setKeepCentred}
        label={<span title={t(CENTRED_TIP)}>{t("Keep active photo centred")}</span>}
      />
      <ui.Field
        label={
          <span title={t(HEIGHT_TIP, { min: VERTICAL_HEIGHT_MIN, max: VERTICAL_HEIGHT_MAX })}>
            {t("Vertical strip height (px)")}
          </span>
        }
      >
        <ui.NumberInput
          value={height}
          width="62px"
          step={10}
          min={VERTICAL_HEIGHT_MIN}
          max={VERTICAL_HEIGHT_MAX}
          onChange={setVerticalHeight}
          onBlur={commitVerticalHeight}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitVerticalHeight();
          }}
        />
      </ui.Field>
    </ui.Stack>
  );
}
