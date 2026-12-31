// A stand-in Safelight API for unit tests, over real React and zustand. It has
// only what this extension uses: reading any other member throws, naming it.
//
// The kit and core components are plain stand-ins that keep the props the
// tests check (a Thumbnail's size, a list row's `compact`, a Field's hint) in
// the DOM.

import * as React from "react";
import { create } from "zustand";
import type {
  CatalogPhoto,
  FieldProps,
  KeyActionContribution,
  NumberInputProps,
  PanelContribution,
  PanelPlacement,
  PhotoListRowProps,
  SafelightAPI,
  SettingsContribution,
  StackProps,
  ThumbnailProps,
  ToggleProps,
} from "../../src/safelight";

export interface Rig {
  api: SafelightAPI;
  setPhotos(photos: CatalogPhoto[]): void;
  setSide(side: PanelPlacement["side"]): void;
  setActive(id: string | null): void;
  settings: Map<string, unknown>;
  panels: PanelContribution[];
  keybindings: KeyActionContribution[];
  settingsSections: SettingsContribution[];
  toggled: string[];
  /** Every key the extension asked api.i18n for, in any language. */
  asked: Set<string>;
}

/** Fills `{name}` placeholders the way core does; plural forms aren't needed here. */
const fill = (text: string, values?: Readonly<Record<string, string | number>>): string =>
  text.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));

export function photo(id: string): CatalogPhoto {
  return {
    id,
    filename: `${id}.jpg`,
    relPath: `${id}.jpg`,
    folder: "shoot",
    directoryHandle: null,
    fileHandle: null,
    thumbnailBlob: null,
    thumbnailUrl: null,
    width: 6000,
    height: 4000,
    fileSize: 1,
    mimeType: "image/jpeg",
    rating: 0,
    colorLabel: "none",
    flag: "none",
    rotation: 0,
    keywords: [],
    dateCreated: 0,
    dateImported: 0,
    exif: {},
  };
}

function Thumbnail(props: ThumbnailProps) {
  return (
    <div role="option" aria-selected={props.selected} data-testid="thumb" data-size={props.size} data-rates={String(!!props.onRatingChange)}>
      {props.photo.filename}
    </div>
  );
}

function PhotoListRow(props: PhotoListRowProps) {
  return (
    <div role="option" aria-selected={props.selected} data-testid="row" data-compact={String(!!props.compact)}>
      {props.photo.filename}
    </div>
  );
}

function Toggle({ checked, onChange, label }: ToggleProps) {
  return (
    <label>
      {label}
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

function Field({ label, hint, children }: FieldProps) {
  return (
    <div data-testid="field">
      {label != null && <span>{label}</span>}
      {children}
      {hint != null && <p>{hint}</p>}
    </div>
  );
}

function Stack({ children, gap }: StackProps) {
  return (
    <div data-testid="stack" data-gap={gap}>
      {children}
    </div>
  );
}

function NumberInput({ value, onChange, width, ...rest }: NumberInputProps) {
  return (
    <input
      {...rest}
      type="number"
      style={{ width }}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  );
}

export function fakeApi({ language = "en", messages = {} as Record<string, string> } = {}): Rig {
  const asked = new Set<string>();
  const t = (key: string, values?: Readonly<Record<string, string | number>>): string => {
    asked.add(key);
    return fill(messages[key] ?? key, values);
  };
  const photos = create<{ list: CatalogPhoto[] }>(() => ({ list: [] }));
  const placement = create<PanelPlacement>(() => ({ side: "bottom" }));
  const catalog = create(() => ({
    activePhotoId: null as string | null,
    selectedIds: new Set<string>(),
    select: (_id: string) => {},
    toggleSelect: (_id: string) => {},
    selectRange: (_id: string, _ordered?: string[]) => {},
    setRating: async (_id: string, _rating: number) => {},
  }));

  const settings = new Map<string, unknown>();
  const listeners = new Set<(key: string, value: unknown) => void>();
  const panels: PanelContribution[] = [];
  const keybindings: KeyActionContribution[] = [];
  const settingsSections: SettingsContribution[] = [];
  const toggled: string[] = [];

  const members = {
    version: "3.2.8",
    extensionId: "com.safelight.filmstrip",
    react: React,
    ui: {
      Toggle,
      Field,
      Stack,
      NumberInput,
    },
    components: {
      Thumbnail: React.memo(Thumbnail),
      PhotoListRow: React.memo(PhotoListRow),
    },
    stores: { useCatalogStore: catalog },
    settings: {
      get<T>(key: string, fallback: T): T {
        return settings.has(key) ? (settings.get(key) as T) : fallback;
      },
      set(key: string, value: unknown) {
        settings.set(key, value);
        for (const l of listeners) l(key, value);
      },
      onChange(cb: (key: string, value: unknown) => void) {
        listeners.add(cb);
        return () => {
          listeners.delete(cb);
        };
      },
    },
    dock: {
      togglePanel: (id: string) => {
        toggled.push(id);
      },
      usePanelPlacement: () => placement(),
    },
    navigation: { goTo: () => {} },
    i18n: {
      t,
      useT: () => t,
      language: () => language,
      useLanguage: () => language,
      onChange: () => () => {},
    },
    catalog: {
      useVisiblePhotos: () => photos((s) => s.list),
      usePhotoActions: () => ({ onContextMenu: () => {}, overlays: null }),
      useCullingShortcuts: () => {},
    },
    registerPanel: (c: PanelContribution) => {
      panels.push(c);
    },
    registerKeybinding: (c: KeyActionContribution) => {
      keybindings.push(c);
    },
    registerSettings: (c: SettingsContribution) => {
      settingsSections.push(c);
    },
  };

  return {
    // The fake carries only the members this extension reads, so it can't be
    // the full SafelightAPI type; `strict` names any member a change reaches for.
    api: strict(members, "api") as unknown as SafelightAPI,
    setPhotos: (list) => photos.setState({ list }),
    setSide: (side) => placement.setState({ side }),
    setActive: (activePhotoId) => catalog.setState({ activePhotoId }),
    settings,
    panels,
    keybindings,
    settingsSections,
    toggled,
    asked,
  };
}

function strict<T extends object>(target: T, path: string): T {
  return new Proxy(target, {
    get(obj, key, receiver) {
      if (typeof key === "symbol" || key === "then" || key === "toJSON") return Reflect.get(obj, key, receiver);
      if (!(key in obj)) throw new Error(`The fake API has no ${path}.${key}. Add it to test/support/fake-api.ts.`);
      const value: unknown = Reflect.get(obj, key, receiver);
      const isPlainObject = typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;
      const isComponent = isPlainObject && "$$typeof" in value;
      return isPlainObject && !isComponent && key !== "react" ? strict(value, `${path}.${key}`) : value;
    },
  });
}

/** jsdom has no layout: every connected element's border box is this, and a
 *  detached one 0×0, as a ResizeObserver reports for a node React removed. */
export const BOX = { width: 800, height: 83 };

/** A scrollbar's thickness. An element that reserves one (overflow: scroll, or
 *  a stable gutter) loses it from its client box, as in Chromium. */
export const BAR = 10;

function reserves(el: HTMLElement, axis: "x" | "y"): boolean {
  const s = el.style;
  if (s.overflow === "scroll") return true;
  if (axis === "x") return s.overflowX === "scroll";
  return s.overflowY === "scroll" || s.getPropertyValue("scrollbar-gutter").startsWith("stable");
}

export class FakeResizeObserver {
  static live = new Set<FakeResizeObserver>();
  private targets = new Set<Element>();
  constructor(private readonly cb: ResizeObserverCallback) {
    FakeResizeObserver.live.add(this);
  }
  observe(el: Element) {
    this.targets.add(el);
  }
  unobserve(el: Element) {
    this.targets.delete(el);
  }
  disconnect() {
    this.targets.clear();
    FakeResizeObserver.live.delete(this);
  }
  /** Fire every live observer, as a layout pass would. */
  static fire() {
    for (const o of [...FakeResizeObserver.live]) {
      if (o.targets.size) o.cb([], o as unknown as ResizeObserver);
    }
  }
}

export function installLayout(): void {
  globalThis.ResizeObserver = FakeResizeObserver as unknown as typeof ResizeObserver;
  const define = (name: string, get: (el: HTMLElement) => number) =>
    Object.defineProperty(HTMLElement.prototype, name, {
      configurable: true,
      get(this: HTMLElement) {
        return this.isConnected ? get(this) : 0;
      },
    });
  define("offsetWidth", () => BOX.width);
  define("offsetHeight", () => BOX.height);
  define("clientWidth", (el) => BOX.width - (reserves(el, "y") ? BAR : 0));
  define("clientHeight", (el) => BOX.height - (reserves(el, "x") ? BAR : 0));
  HTMLElement.prototype.scrollTo = function scrollTo() {};
}
