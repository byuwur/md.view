/*
 * File: pkg/index.d.mts
 * Desc: Declares the public options, input values and instance API.
 * Deps: None.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

export interface URLSource {
  url: string;
}

export type Palette =
  | "github"
  | "monokai"
  | "solarized"
  | "high-contrast"
  | "dracula"
  | "darcula"
  | "nord"
  | "catppuccin"
  | "catppuccin-frappe"
  | "catppuccin-macchiato"
  | "rose-pine"
  | "rose-pine-moon"
  | "gruvbox"
  | "gruvbox-material"
  | "tokyo-night"
  | "tokyo-storm"
  | "tokyo-moon"
  | "one"
  | "material"
  | "material-ocean"
  | "night-owl"
  | "synthwave"
  | "ayu"
  | "everforest"
  | "kanagawa"
  | "selenized"
  | "vscode"
  | "monokai-dimmed"
  | "discord"
  | "slack"
  | "bonyur"
  | "sakura"
  | "bubblegum"
  | "candy"
  | "rose-gold"
  | "lavender"
  | "cyberpunk"
  | "sunset"
  | "volcano"
  | "amber"
  | "terminal"
  | "paper"
  | "ink"
  | "ocean"
  | "forest"
  | "mint"
  | "ice"
  | "sepia"
  | (string & {});

export interface InlineToken {
  type: "text" | "escape" | "entity" | "code" | "image" | "link" | "strong" | "em" | "strongEm" | "del";
  from: number;
  to: number;
  text?: string;
  bodyFrom?: number;
  bodyTo?: number;
  children?: InlineToken[];
  title?: string | null;
  url?: string;
  auto?: boolean;
  size?: string;
  sizeFrom?: number;
}
export interface ScanState {
  fence: { marker: string; length: number } | null;
  table: number;
}
export interface ScannedLine {
  type: "paragraph" | "source" | "fenceOpen" | "fenceClose" | "code" | "blank" | "heading" | "rule" | "quote" | "tableDelimiter" | "tableHeader" | "tableRow" | "ordered" | "bullet" | "task";
  bodyFrom: number;
  bodyTo: number;
  state: ScanState;
  language?: string;
  level?: number;
  number?: number;
  checked?: boolean;
  checkFrom?: number;
  cells?: { from: number; to: number; text: string }[];
}
export type Value = string | URLSource | HTMLElement | null;

export interface Options {
  /** Markdown syntax used by the renderer. @default "gfm" */
  dialect?: "gfm" | "commonmark";
  /** Resolve relative links and images in supplied Markdown against this absolute HTTP(S) URL. */
  baseURL?: string;
  /** Treat URL-shaped strings as literal content. */
  sourceType?: "auto" | "text";
  /** @default true */
  withLinks?: boolean;
  /** @default true */
  withImages?: boolean;
  /** @default true */
  withTables?: boolean;
  /** Native bullets by depth, a named marker, or one Unicode symbol or punctuation mark. @default "auto" */
  unorderedListStyle?: "auto" | "disc" | "circle" | "square" | "none" | "star" | "diamond" | "cross-diamond" | "arrow" | "pointing-arrow" | "check" | "tick" | "checkmark" | (string & {});
  /** @default true */
  withTasks?: boolean;
  /** @default true */
  withStrikethrough?: boolean;
  /** @default true */
  codeHighlighting?: boolean;
  /** Show the language declared on a fenced code block. @default true */
  showCodeLanguage?: boolean;
  /** @default false */
  codeLineNumbers?: boolean;
  /** @default false */
  codeStatusBar?: boolean;
  /** @default false */
  breaks?: boolean;
  /** @default "" */
  headingIdPrefix?: string;
  /** @default "_blank" */
  linkTarget?: string | false;
  /** @default true */
  animations?: boolean;
  /** @default false */
  appearAnimation?: boolean;
  /** @default true */
  toolbar?: boolean;
  /** @default true */
  credits?: boolean;
  /** @default Container */
  theme?: "light" | "dark" | null;
  /** @default Container or GitHub */
  palette?: Palette | null;
  /** @default Container */
  fontSize?: number | string | null;
  /** @default true */
  themeToggle?: boolean;
  /** @default true */
  fontSizeControls?: boolean;
  /** @default true */
  copyButton?: boolean;
  /** @default "regular" */
  controlsSize?: "xs" | "small" | "regular" | "large" | "xl";
  /** @default true */
  controlsCompact?: boolean;
  /** @default "top" */
  controlsPosition?: "top" | "bottom";
}

export interface Controller {
  readonly ready: Promise<boolean>;
  setOptions(changes: Options): void;
}

export const byMDviewer: {
  (host: HTMLElement, value?: Value, options?: Options): Controller;
  readonly VERSION: string;
  readonly initialized: true;
  readonly dialects: readonly ("gfm" | "commonmark")[];
  toHTML(source: string, options?: { dialect?: "gfm" | "commonmark"; extensions?: boolean }): string;
  parseInline(source: string, options?: Pick<Options, "dialect" | "withLinks" | "withImages" | "withStrikethrough">): InlineToken[];
  scanLine(source: string, context?: Partial<ScanState>, nextLine?: string, options?: Pick<Options, "dialect">): ScannedLine;
};
export default byMDviewer;

export interface Instance {
  readonly ready: Promise<boolean>;
  readonly api: Controller;
  update(value: Value | undefined, options?: Options): Promise<boolean>;
  destroy(): void;
}

/** Replaces an earlier instance on this host. Each update supplies a complete options snapshot. */
export function createInstance(host: HTMLElement, value?: Value, options?: Options): Instance;
