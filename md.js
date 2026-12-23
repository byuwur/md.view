"use strict";
/*
 * File: md.js
 * Desc: Contains the heart of MD.view.
 * Deps: none
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 * https://github.com/byuwur/md.view
 */

(function (global) {
  // ===== INITIALIZATION =====
  if (global.byMDviewer?.initialized) return;

  // ===== METADATA =====
  byMDviewer.VERSION = "4.4"; // 2026-12-22
  // Mirrored helpers are checked by code.view/.github/scripts/check-family.mjs.
  const COMPONENT_NAME = "MD.view";
  const THEME_FILE = "md";
  const DOCUMENT_CLASS = "byMDdocument";
  const CONTENT_SELECTOR = ":scope > .byMDcontent";

  // ===== CONSTANTS =====
  // CommonMark backslash escapes cover the four ASCII punctuation ranges, including the backtick at 0x60.
  const ESCAPABLE = /[!-/:-@[-\x60{-~]/;
  const REFERENCES = Symbol("references");
  const INLINE_QUEUE = Symbol("inlineQueue");
  const TIGHT_LISTS = Symbol("tightLists");
  const SOURCE_BASE = Symbol("sourceBase");
  const HTML_TAGS = Symbol("htmlTags");
  const RAW_SOURCE = Symbol("rawSource");

  // A disclosure delimiter occupies its own line with up to three leading spaces. The optional open attribute also accepts a value.
  const DETAILS_OPEN = /^ {0,3}<details(?:[ \t]+(open)(?:[ \t]*=[ \t]*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)?[ \t]*>[ \t]*$/i;
  const DETAILS_CLOSE = /^ {0,3}<\/details[ \t]*>[ \t]*$/i;

  const SAFE_LINK_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:", "ftp:", "ftps:", "xmpp:"]);

  const SAFE_IMAGE_PROTOCOLS = new Set(["http:", "https:"]);

  const HEADING_IDS = Symbol("headingIds");

  /** Create a detached element with optional classes and plain text. */
  const node = (tag, className = "", text) => {
    const element = document.createElement(tag);
    element.className = className;
    if (text !== undefined) element.textContent = String(text);
    return element;
  };

  // ===== APPEARANCE =====
  const BULLET_SYMBOLS = { star: "✦", diamond: "❖", "cross-diamond": "❖", arrow: "➢", "pointing-arrow": "➢", check: "✓", tick: "✓", checkmark: "✓" };
  /** Resolve unorderedListStyle to a CSS marker. Return an empty string for native nesting. */
  const bulletStyle = (value = "auto") => {
    let name = "";
    if (typeof value === "string") name = value.trim().toLowerCase().replace(/\s+/g, "-");
    if (name === "auto") return "";
    if (["disc", "circle", "square", "none"].includes(name)) return name;
    let symbol = name;
    if (Object.hasOwn(BULLET_SYMBOLS, name)) symbol = BULLET_SYMBOLS[name];
    if (/^[\p{S}\p{P}]$/u.test(symbol)) return `"${CSS.escape(symbol)}\u2009"`;
    throw new RangeError("unorderedListStyle must be auto, disc, circle, square, none, star, diamond, arrow, check, tick or a single symbol.");
  };

  const EXTRA_PALETTES = new Set([
    "dracula",
    "darcula",
    "nord",
    "catppuccin",
    "catppuccin-frappe",
    "catppuccin-macchiato",
    "rose-pine",
    "rose-pine-moon",
    "gruvbox",
    "gruvbox-material",
    "tokyo-night",
    "tokyo-storm",
    "tokyo-moon",
    "one",
    "material",
    "material-ocean",
    "night-owl",
    "synthwave",
    "ayu",
    "everforest",
    "kanagawa",
    "selenized",
    "vscode",
    "monokai-dimmed",
    "discord",
    "slack",
    "bonyur",
    "sakura",
    "bubblegum",
    "candy",
    "rose-gold",
    "lavender",
    "cyberpunk",
    "sunset",
    "volcano",
    "amber",
    "terminal",
    "paper",
    "ink",
    "ocean",
    "forest",
    "mint",
    "ice",
    "sepia"
  ]);
  const warnedPalettes = new Set();
  /** Warn once per optional palette missing its stylesheet in the target document. */
  const warnMissingThemes = (element, palette = element.dataset.theme) => {
    if (!EXTRA_PALETTES.has(palette) || warnedPalettes.has(palette)) return;
    const document = element.ownerDocument;
    if (document.defaultView.getComputedStyle(document.documentElement).getPropertyValue(`--by-${THEME_FILE}-themes-loaded`).trim() === "1") return;
    warnedPalettes.add(palette);
    console.warn(`${COMPONENT_NAME}: Palette "${palette}" requires ${THEME_FILE}.themes.css. Import it after ${THEME_FILE}.css. https://${THEME_FILE}.byuwur.co/`);
  };

  /** Read the explicit mode first. A palette without a mode defaults to light. */
  const getLocalTheme = (target) => {
    if (["light", "dark"].includes(target.dataset.theme)) return target.dataset.theme;
    if (target.classList.contains("dark")) return "dark";
    if (target.classList.contains("light")) return "light";
    return target.dataset.theme ? "light" : null;
  };

  /** Switch the instance mode without replacing its named palette unless one is supplied. */
  const setLocalTheme = (element, mode, palette) => {
    element.removeAttribute("data-by-view-capture");
    element.classList.toggle("light", mode === "light");
    element.classList.toggle("dark", mode === "dark");
    if (palette != null) element.dataset.theme = palette;
    else if (["light", "dark"].includes(element.dataset.theme)) element.dataset.theme = mode;
  };

  /**
   * Validate appearance before changing the container's theme or palette.
   * Return a font size limited to 0.5rem to 3rem, or an empty string to keep the current size.
   * @throws {RangeError} If a supplied theme, palette or font size is invalid.
   */
  const applyAppearance = (element, options) => {
    const { theme, palette, fontSize } = options;
    if (theme != null && !["light", "dark"].includes(theme)) throw new RangeError("Theme must be light or dark.");
    if (palette != null && (typeof palette !== "string" || !/^[a-z][\w-]*$/i.test(palette) || ["light", "dark"].includes(palette))) throw new RangeError("Palette must be a CSS theme name; use theme for light or dark.");
    warnMissingThemes(element, palette ?? element.dataset.theme);
    let size = "";
    if (Number.isFinite(fontSize)) size = `${Math.max(0.5, Math.min(3, fontSize))}rem`;
    if (typeof fontSize === "string") {
      const cssSize = `clamp(0.5rem, ${fontSize}, 3rem)`;
      if (CSS.supports("font-size", cssSize)) size = cssSize;
    }
    if (fontSize != null && !size) throw new RangeError("Font size must be a finite multiplier or a CSS size.");
    // Keep palette identity in data-theme while light/dark classes select its mode.
    if (theme != null || palette != null) setLocalTheme(element, theme ?? getLocalTheme(element) ?? "light", palette);
    return size;
  };

  /** Carry the current text size and its reset value across renders unless fontSize overrides both. */
  const applyContentAppearance = (element, options, content) => {
    const size = applyAppearance(element, options);
    const previous = element.querySelector(CONTENT_SELECTOR);
    content.style.fontSize = size || previous?.style.fontSize || "";
    content.dataset.byViewDefaultFontSize = size || previous?.dataset.byViewDefaultFontSize || "";
  };

  /** Update motion classes and return whether this render should animate its entrance. */
  const syncMotion = (element, { animations = true, appearAnimation = false }) => {
    const appear = animations && appearAnimation;
    element.classList.toggle("byVIEWmotion", animations);
    element.classList.toggle("byVIEWappear", appear);
    return appear;
  };

  // ===== CONTROLS =====
  // Mirrored across the family so each viewer can run without a shared runtime.
  /** Fade one snapshot of this instance while its controls stay live. */
  const fadeTheme = (element, button, apply) => {
    // Two clicks before capture cancel each other.
    if (element.hasAttribute("data-by-view-capture")) {
      element.removeAttribute("data-by-view-capture");
      return;
    }
    let scope = element;
    if (!scope.startViewTransition) scope = element.ownerDocument;
    if (!scope.startViewTransition || scope.activeViewTransition || !CSS.supports("selector(:active-view-transition-type(by-view-theme))")) return apply();
    if (!parseFloat(getComputedStyle(element).getPropertyValue("--by-view-switch-duration"))) return apply();

    element.setAttribute("data-by-view-capture", "");
    const transition = scope.startViewTransition({
      types: ["by-view-theme"],
      update() {
        if (!element.hasAttribute("data-by-view-capture")) return;
        element.removeAttribute("data-by-view-capture");
        if (element.contains(button)) apply();
      }
    });
    transition.ready.catch(() => {
      // A skipped capture still runs the update.
    });
  };

  /** Build the theme button. Its owner binds events and synchronizes the current mode. */
  const createThemeButton = () => {
    const button = node("button", "byVIEWthemeToggle");
    button.type = "button";
    button.innerHTML = /* HTML */ `
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M21 12.8A9 9 0 0 1 11.2 3 9 9 0 1 0 21 12.8Z" />
      </svg>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4" />
      </svg>
    `;
    return button;
  };

  /**
   * Create the theme toggle, retaining legacy stylesheet links as a fallback.
   * @param {HTMLElement} element Viewer container and theme owner.
   * @returns {{button: HTMLButtonElement, sync: Function}} Theme control and label update.
   */
  const createThemeToggle = (element) => {
    // Capture the legacy stylesheet directory, light/dark mode and query or fragment separately so toggling replaces only the mode.
    const THEME_PATTERN = new RegExp(`^([^?#]*/)?${THEME_FILE}\\.(light|dark)\\.css([?#].*)?$`, "i");
    const stylesheet = [document.getElementById("byVIEWtheme"), ...document.querySelectorAll('link[rel~="stylesheet"]')].find((link) => link && THEME_PATTERN.test(link.getAttribute("href") || ""));
    const legacyTheme = () => (stylesheet?.isConnected ? (stylesheet.getAttribute("href") || "").match(THEME_PATTERN) : null);
    const getTheme = () => getLocalTheme(element) || legacyTheme()?.[2].toLowerCase() || "light";
    const button = createThemeButton();
    const sync = () => {
      const next = getTheme() === "dark" ? "light" : "dark";
      const toggles = !getLocalTheme(element) && legacyTheme() ? [button, ...document.querySelectorAll(`.${DOCUMENT_CLASS} > .byVIEWtoolbar > .byVIEWcontrols > .byVIEWthemeToggle`)] : [button];
      for (const toggle of toggles) {
        // A legacy link must not change the controls of independently themed viewers.
        if (toggle !== button && getLocalTheme(toggle.closest(`.${DOCUMENT_CLASS}`))) continue;
        toggle.title = `Switch to ${next} theme`;
        toggle.setAttribute("aria-label", toggle.title);
      }
    };
    button.addEventListener("click", () => {
      const next = getTheme() === "dark" ? "light" : "dark";
      if (!getLocalTheme(element) && legacyTheme()) {
        const href = stylesheet.getAttribute("href");
        stylesheet.setAttribute(
          "href",
          href.replace(THEME_PATTERN, (_, path = "", theme, suffix = "") => `${path}${THEME_FILE}.${next}.css${suffix}`)
        );
        sync();
        return;
      }
      fadeTheme(element, button, () => {
        // Preserve attribute-only themes and keep existing mode classes in sync.
        const palette = element.dataset.theme;
        if (!element.matches(".light, .dark") && (!palette || ["light", "dark"].includes(palette))) element.dataset.theme = next;
        else setLocalTheme(element, next, palette === "" ? next : undefined);
        sync();
      });
    });
    button.addEventListener("focus", sync);
    button.addEventListener("pointerenter", sync);
    sync();
    return { button, sync };
  };

  /**
   * Create text size controls for a renderer.
   * @param {HTMLElement} element - Renderer whose font size is changed.
   * @return {{group: HTMLElement, sync: Function}} Size controls and button state update.
   */
  const createFontSizeControls = (element) => {
    const sizes = document.createElement("div");
    sizes.className = "byVIEWfontSizes";
    const getSize = () => (parseFloat(getComputedStyle(element).fontSize) || 16) / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);
    const decrease = document.createElement("button");
    const increase = document.createElement("button");
    const reset = document.createElement("button");
    reset.textContent = "A";
    decrease.textContent = "A-";
    increase.textContent = "A+";
    for (const [button, title] of [
      [decrease, "Decrease text size"],
      [reset, "Reset text size"],
      [increase, "Increase text size"]
    ]) {
      button.type = "button";
      button.className = "byVIEWfontSize";
      button.title = title;
      button.setAttribute("aria-label", title);
      sizes.appendChild(button);
    }
    const sync = () => {
      const size = getSize();
      decrease.disabled = size <= 0.5;
      increase.disabled = size >= 3;
    };
    for (const [button, step] of [
      [decrease, -0.125],
      [increase, 0.125]
    ]) {
      button.addEventListener("click", () => {
        const size = Math.max(0.5, Math.min(3, getSize() + step));
        element.style.fontSize = `${size}rem`;
        sync();
      });
    }
    reset.addEventListener("click", () => {
      element.style.fontSize = element.dataset.byViewDefaultFontSize;
      sync();
    });
    sync();
    return { group: sizes, sync };
  };

  const COPY_HOVER_TEXT = "Copy";
  const COPY_SHIFT_TEXT = "Copy MD";
  const COPY_TITLE = "Copy text (Shift+click for Markdown)";
  let copyShiftPressed = false;

  /** Keep the visible copy action and accessible label in sync with the Shift modifier. */
  const showCopyAction = (button, active) => {
    const caption = active && copyShiftPressed ? COPY_SHIFT_TEXT : COPY_HOVER_TEXT;
    delete button.dataset.state;
    // WebKit cancels a pointer click if focus replaces the pressed text node.
    const text = button.lastElementChild.firstChild;
    if (text.data !== caption) text.data = caption;
    button.lastElementChild.dataset.action = caption;
    button.title = COPY_TITLE;
    button.setAttribute("aria-label", active && copyShiftPressed ? COPY_SHIFT_TEXT : COPY_TITLE);
  };

  /** Refresh active copy buttons when the modifier changes or the window loses focus. */
  const syncCopyShift = (event) => {
    if (event.type !== "blur" && event.key !== "Shift") return;
    const pressed = !!event.shiftKey;
    if (pressed === copyShiftPressed) return;
    copyShiftPressed = pressed;
    for (const button of document.querySelectorAll(`.${DOCUMENT_CLASS} > .byVIEWtoolbar .byVIEWcopy:is(:hover, :focus-visible)`)) showCopyAction(button, true);
  };

  /** Track Shift in the host page while a pointer hovers an unfocused preview. */
  const listenForCopyShift = (event) => {
    const method = event?.type === "pagehide" ? "removeEventListener" : "addEventListener";
    for (let frame = window; frame; frame = frame.frameElement?.ownerDocument.defaultView) {
      frame[method]("keydown", syncCopyShift, true);
      frame[method]("keyup", syncCopyShift, true);
      frame[method]("blur", syncCopyShift);
    }
  };

  const createCopyButton = (getText, canCopy) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "byVIEWcopy";
    button.disabled = !canCopy();
    button.innerHTML = /* HTML */ `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640" aria-hidden="true" focusable="false">
        <!--!Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free Copyright 2026 Fonticons, Inc.-->
        <path
          d="M288 64C252.7 64 224 92.7 224 128L224 384C224 419.3 252.7 448 288 448L480 448C515.3 448 544 419.3 544 384L544 183.4C544 166 536.9 149.3 524.3 137.2L466.6 81.8C454.7 70.4 438.8 64 422.3 64L288 64zM160 192C124.7 192 96 220.7 96 256L96 512C96 547.3 124.7 576 160 576L352 576C387.3 576 416 547.3 416 512L416 496L352 496L352 512L160 512L160 256L176 256L176 192L160 192z" />
      </svg>
    `;
    const caption = node("span", "", "Copy");
    caption.setAttribute("aria-live", "polite");
    button.appendChild(caption);
    listenForCopyShift();
    window.addEventListener("pagehide", listenForCopyShift);
    window.addEventListener("pageshow", listenForCopyShift);
    showCopyAction(button, false);
    button.addEventListener("pointerenter", (event) => {
      copyShiftPressed = event.shiftKey;
      showCopyAction(button, true);
    });
    button.addEventListener("focus", () => showCopyAction(button, true));
    const reset = (event) => {
      if (button.dataset.state !== "error") showCopyAction(button, button.matches(event.type === "pointerleave" ? ":focus-visible" : ":hover"));
    };
    button.addEventListener("pointerleave", reset);
    button.addEventListener("blur", reset);
    button.addEventListener("click", async (event) => {
      if (button.disabled) return;
      button.disabled = true;
      let message = "Copied!";
      try {
        await navigator.clipboard.writeText(getText(event.shiftKey || (event.detail === 0 && copyShiftPressed)));
        caption.textContent = message;
        button.dataset.state = "success";
      } catch {
        caption.textContent = "Failed";
        button.dataset.state = "error";
        message = "Copy failed. Check clipboard access.";
      } finally {
        button.disabled = !canCopy();
        button.title = `${message} ${COPY_TITLE}`;
        button.setAttribute("aria-label", button.title);
      }
    });
    return button;
  };

  // Keep the toolbar mounted while the current renderer applies option changes.
  const mountControls = (element, content, initialOptions, getText, version) => {
    const toolbar = node("div", "byVIEWtoolbar");
    const controls = node("div", "byVIEWcontrols");
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", "Viewer controls");
    const info = node("small", "byVIEWinfo");
    for (const [text, href] of [
      [COMPONENT_NAME, `https://github.com/byuwur/${THEME_FILE}.view`],
      ["@byUwUr", "https://byuwur.co"]
    ]) {
      const link = node("a", "", text);
      link.href = href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      if (info.childNodes.length) info.append(` · v${version} · `);
      info.appendChild(link);
    }
    let theme, sizes, copy;
    let copyReady = false;
    const update = (options, changes = {}) => {
      const rebuild = ["toolbar", "credits", "themeToggle", "fontSizeControls", "copyButton"].some((key) => key in changes && changes[key] !== options[key]);
      if ("fontSize" in changes || "theme" in changes || "palette" in changes) {
        applyContentAppearance(element, changes, content);
        theme?.sync();
        sizes?.sync();
      }
      Object.assign(options, changes);
      const { toolbar: showToolbar = true, credits = true, themeToggle = true, fontSizeControls = true, copyButton = true, controlsCompact = true, controlsPosition, controlsSize } = options;
      if ("animations" in changes || "appearAnimation" in changes) syncMotion(element, options);
      element.classList.toggle("byVIEWcompact", controlsCompact);
      const bottom = controlsPosition === "bottom";
      toolbar.dataset.size = ["xs", "small", "regular", "large", "xl"].includes(controlsSize) ? controlsSize : "regular";
      if (showToolbar && (!toolbar.childElementCount || rebuild)) {
        controls.replaceChildren();
        if (themeToggle) {
          theme ??= createThemeToggle(element);
          controls.appendChild(theme.button);
        }
        if (fontSizeControls) {
          sizes ??= createFontSizeControls(content);
          controls.appendChild(sizes.group);
        }
        if (copyButton) {
          copy ??= createCopyButton(getText, () => copyReady);
          const slot = node("div", "byVIEWcopySlot");
          slot.appendChild(copy);
          controls.appendChild(slot);
        }
        toolbar.replaceChildren();
        if (credits) toolbar.appendChild(info);
        if (controls.childElementCount) toolbar.appendChild(controls);
      }
      const visible = showToolbar && toolbar.childElementCount > 0;
      element.classList.toggle("byVIEWbottom", visible && bottom);
      if (!visible) toolbar.remove();
      else if (bottom && toolbar !== element.lastElementChild) element.appendChild(toolbar);
      else if (!bottom && toolbar !== element.firstElementChild) element.prepend(toolbar);
    };
    update.setCopyReady = (ready) => {
      if (copyReady === ready) return;
      copyReady = ready;
      if (copy) copy.disabled = !ready;
    };
    update(initialOptions);
    return update;
  };

  /**
   * innerText needs a rendered node to preserve paragraph and code line breaks.
   * @param {HTMLElement} element DOM element owned by this operation.
   * @returns {string}
   */
  const getPlainText = (element) => {
    const copy = element.cloneNode(true);
    copy.querySelectorAll(".byVIEWtoolbar").forEach((toolbar) => toolbar.remove());
    // Flatten code presentation so visual rows cannot add line breaks to copied source.
    copy.querySelectorAll(".byMDcodeBlock code").forEach((code) => code.replaceChildren(code.textContent));
    copy.style.cssText += "; position: fixed; top: 0; left: -10000rem; opacity: 0; pointer-events: none;";
    copy.style.width = `${element.getBoundingClientRect().width / parseFloat(getComputedStyle(document.documentElement).fontSize)}rem`;
    copy.setAttribute("aria-hidden", "true");
    document.body.appendChild(copy);
    try {
      return copy.innerText;
    } finally {
      copy.remove();
    }
  };

  // ===== PARSING =====
  /**
   * Returns the indentation in columns, advancing tabs to the next four-column stop.
   * @param {string} line - Source line.
   * @return {number} Indentation width.
   */
  const getIndent = (line) => {
    let width = 0;
    for (const char of line) {
      if (char === " ") width += 1;
      else if (char === "\t") width += 4 - (width % 4);
      else break;
    }
    return width;
  };

  /**
   * Removes up to the requested indentation width from a line.
   * @param {string} line - Source line.
   * @param {number} width - Width to remove.
   * @return {string} De-indented line.
   */
  const removeIndent = (line, width) => {
    let removed = 0;
    let i = 0;
    while (i < line.length && removed < width) {
      if (line[i] === " ") {
        removed += 1;
        i += 1;
        continue;
      }
      if (line[i] === "\t") {
        removed += 4 - (removed % 4);
        i += 1;
        continue;
      }
      break;
    }
    // Remaining tabs keep their original column widths after a container prefix is stripped.
    if (removed % 4 || removed > width) {
      const indent = /^[ \t]*/.exec(line.slice(i))[0];
      const extra = getIndent(" ".repeat(removed) + indent) - width;
      return " ".repeat(Math.max(0, extra)) + line.slice(i + indent.length);
    }
    return line.slice(i);
  };

  /**
   * Checks whether a URL is safe to assign to href/src.
   * Relative URLs and anchors are allowed.
   *
   * @param {string} value - URL candidate.
   * @param {boolean} image - Whether this URL will be used as an image source.
   * @return {boolean} True when the URL is allowed.
   */
  const isSafeUrl = (value, image = false) => {
    if (typeof value !== "string") return false;
    const url = value.trim();
    if (!url) return !image && value === "";
    // Remove ASCII controls and whitespace only for protocol inspection.
    // This prevents strings such as "java\nscript:" from bypassing the protocol check.
    const protocolProbe = url.replace(/[\u0000-\u0020\u007f]+/g, "");
    // Relative destinations are allowed; an explicit scheme must pass the link or image allowlist.
    const protocolMatch = protocolProbe.match(/^([a-zA-Z][a-zA-Z\d+.-]*):/);
    if (!protocolMatch) return true;
    const protocol = `${protocolMatch[1].toLowerCase()}:`;
    return (image ? SAFE_IMAGE_PROTOCOLS : SAFE_LINK_PROTOCOLS).has(protocol);
  };

  /**
   * Finds the length of a run of the same character.
   *
   * @param {string} text - Source text.
   * @param {number} start - Run start.
   * @return {number} Run length.
   */
  const markerRun = (text, start) => {
    let end = start + 1;
    while (end < text.length && text[end] === text[start]) end += 1;
    return end - start;
  };

  /**
   * Finds a closing backtick run with exactly the opening run's length.
   * Skips shorter and longer runs in full so they remain code content.
   * @param {string} text - Source text.
   * @param {number} start - Search offset immediately after the opening run.
   * @param {number} length - Number of backticks in the opening run.
   * @return {number} Closing run's start index, or -1 when no match exists.
   */
  const findClosingCodeRun = (text, start, length) => {
    for (let index = text.indexOf("`", start); index !== -1;) {
      const run = markerRun(text, index);
      if (run === length) return index;
      index = text.indexOf("`", index + run);
    }
    return -1;
  };

  /**
   * Finds the closing parenthesis for an inline link destination.
   * Nested parentheses and quoted titles are supported.
   *
   * @param {string} text
   * @param {number} open
   * @return {number}
   */
  const findClosingParen = (text, open) => {
    let index = open + 1;
    while (/[ \t\n]/.test(text[index] || "x")) index++;
    const angle = text[index] === "<";
    let depth = 0,
      quote = "";
    for (let i = index; i < text.length; i++) {
      const char = text[i];
      if (char === "\\") {
        i++;
        continue;
      }
      if (quote) {
        if (char === quote) quote = "";
      } else if (angle && i === index) quote = ">";
      else if (/[ \t\n]/.test(text[i - 1]) && ['"', "'", "("].includes(char) && i > index) quote = char === "(" ? ")" : char;
      else if (char === "(") depth++;
      else if (char === ")") {
        if (!depth) return i;
        depth--;
      }
    }
    return -1;
  };

  /**
   * Parses a Markdown inline-link destination and optional title.
   *
   * @param {string} raw
   * @return {{url:string,title:string}|null}
   */
  const parseDestination = (raw) => {
    const source = raw.trim();
    let url = "";
    let rest = "";
    if (source[0] === "<") {
      let close = -1;
      for (let i = 1; i < source.length; i++) {
        if (source[i] === "\\") {
          i += 1;
          continue;
        }
        if (source[i] === ">") {
          close = i;
          break;
        }
      }
      if (close === -1 || /[\n<>]/.test(source.slice(1, close).replace(/\\./g, ""))) return null;
      url = source.slice(1, close);
      rest = source.slice(close + 1).trim();
    } else {
      let depth = 0;
      let i = 0;
      for (; i < source.length; i++) {
        const char = source[i];
        if (char === "\\") {
          i += 1;
          continue;
        }
        if (char === "(") depth++;
        else if (char === ")" && --depth < 0) return null;
        else if (/[ \t\n]/.test(char)) break;
      }
      if (depth) return null;
      url = source.slice(0, i);
      rest = source.slice(i).trim();
    }

    let title = "";
    if (rest) {
      const first = rest[0];
      const last = rest[rest.length - 1];
      const validPair = (first === '"' && last === '"') || (first === "'" && last === "'") || (first === "(" && last === ")");
      if (!validPair || rest.slice(1, -1).replace(/\\./gs, "").includes(last)) return null;
      title = unescapeMarkdown(rest.slice(1, -1));
    }
    return {
      url: unescapeMarkdown(url),
      title
    };
  };

  // Use the browser's entity table without shipping a copy in the viewer.
  const entityDecoder = global.document?.createElement("template");
  // The sticky match reads an entity only at the current offset. A semicolon is required, and numeric references have bounded digit counts.
  const ENTITY_PATTERN = /&(?:[a-z][a-z\d]*|#\d{1,7}|#x[\da-f]{1,6});/iy;
  const decodeEntity = (entity) => {
    if (entity[1] === "#") {
      const code = entity[2].toLowerCase() === "x" ? parseInt(entity.slice(3), 16) : parseInt(entity.slice(2), 10);
      return code && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : "\ufffd";
    }
    if (!/^&[a-z][a-z\d]*;$/i.test(entity)) return null;
    if (!entityDecoder) return { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'" }[entity] ?? null;
    // Only a single named character reference can reach the browser's entity table.
    entityDecoder.innerHTML = `<i title="${entity}"></i>`;
    const value = entityDecoder.content.firstChild.title;
    return value === entity ? null : value;
  };

  /** Decode character references and escaped ASCII punctuation in destinations and titles. */
  const unescapeMarkdown = (value) => value.replace(/\\([!-/:-@[-\x60{-~])|&(?:[a-z][a-z\d]*|#\d{1,7}|#x[\da-f]{1,6});/gi, (match, escaped) => escaped ?? decodeEntity(match) ?? match);

  /** Encode URL characters that cannot be emitted literally while keeping existing percent escapes. */
  const resolveDestination = (url, base, rawHTML = false) => {
    const encoded = rawHTML ? url : url.toWellFormed().replace(/[^\x21-\x7e]|["<>\\\x60{}|^\[\]]/gu, (char) => encodeURIComponent(char));
    if (!base || url.startsWith("#") || /^[a-z][a-z\d+.-]*:/i.test(encoded)) return encoded;
    try {
      return new URL(encoded, base).href;
    } catch {
      return encoded;
    }
  };

  /** Read visible text from an already-tokenized link or image label. */
  const labelText = (tokens) => tokens.map((token) => token.text ?? (token.children ? labelText(token.children) : "")).join("");

  /**
   * Converts rendered heading text into a GitHub-style anchor slug.
   *
   * @param {string} value
   * @return {string}
   */
  const headingSlug = (value) =>
    value
      .toLowerCase()
      .trim()
      .replace(/\s/g, " ")
      .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, "")
      .replaceAll(" ", "-");

  /**
   * Generates a document-wide unique heading ID.
   *
   * @param {string} value
   * @param {Object} options
   * @return {string}
   */
  const headingId = (value, options) => {
    const occurrences = options[HEADING_IDS];
    const original = headingSlug(value);
    let result = original;
    // Check every emitted slug so a literal heading such as title-1 cannot collide with a generated suffix.
    while (Object.prototype.hasOwnProperty.call(occurrences, result)) {
      occurrences[original] += 1;
      result = `${original}-${occurrences[original]}`;
    }
    occurrences[result] = 0;
    return result;
  };

  /**
   * Trims punctuation commonly following
   * a bare URL in prose.
   * @param {unknown} value Value supplied by the caller.
   * @returns {string}
   */
  const trimBareUrl = (value) => {
    let end = value.length;
    while (end > 0 && ".,!?;:".includes(value[end - 1])) end--;
    const PAIRS = [
      ["(", ")"],
      ["[", "]"]
    ];
    for (const [open, close] of PAIRS) {
      if (value[end - 1] !== close) continue;
      let excess = 0;
      for (let index = 0; index < end; index++) {
        if (value[index] === close) excess++;
        else if (value[index] === open) excess--;
      }
      while (excess > 0 && value[end - 1] === close) {
        end--;
        excess--;
      }
    }
    return value.slice(0, end);
  };

  // CommonMark tag names and attributes include custom names, optional values and line endings.
  // The viewer separately decides which complete tokens it can mount.
  const HTML_TAG = /^<(?:\/[a-z][a-z\d-]*[ \t\n]*|[a-z][a-z\d-]*(?:[ \t\n]+[a-z_:][\w.:-]*(?:[ \t\n]*=[ \t\n]*(?:"[^"]*"|'[^']*'|[^\s"'=<>\x60]+))?)*[ \t\n]*\/?)>/i;
  const rawInline = (source, dialect) => {
    if (source.startsWith("<!--")) {
      // The published GFM grammar predates CommonMark's short comments and relaxed interior hyphens.
      const comment = dialect === "gfm" ? /^<!--(?!>|->)(?:(?!--)[\s\S])*?(?<!-)-->/ : /^<!--(?:-?>|[\s\S]*?-->)/;
      return comment.exec(source)?.[0];
    }
    if (source.startsWith("<?")) return /^<\?[\s\S]*?\?>/.exec(source)?.[0];
    if (source.startsWith("<![CDATA[")) return /^<!\[CDATA\[[\s\S]*?\]\]>/.exec(source)?.[0];
    if (source.startsWith("<!")) return (dialect === "gfm" ? /^<![A-Z]+(?:[ \t\n]+[^>]*)?>/ : /^<![A-Za-z][^>]*>/).exec(source)?.[0];
    return HTML_TAG.exec(source)?.[0];
  };

  const INLINE_TAGS = new Set(["kbd", "sub", "sup", "b", "strong", "i", "em", "ins", "del", "s", "mark", "code", "a", "p", "div", "pre", "table", "thead", "tbody", "tr", "th", "td", "blockquote"]);
  const IMAGE_SIZES = ["original", "xs", "small", "regular", "large", "xl"];
  const HTML_ATTRIBUTES = {
    a: ["href", "title"],
    img: ["src", "alt", "title", "width", "height"],
    pre: ["language"],
    p: ["align"],
    div: ["align"],
    th: ["align"],
    td: ["align"]
  };

  /** Accept only README formatting elements and their supported attributes. */
  const readInlineHTML = (source, withImages, withLinks) => {
    // Capture the optional closing slash and tag name before checking the allowed elements.
    const simple = /^<(\/?)([a-z]+)[ \t]*>/i.exec(source);
    const tag = simple?.[2].toLowerCase();
    if (INLINE_TAGS.has(tag) && (tag !== "a" || withLinks)) {
      return { length: simple[0].length, type: simple[1] ? "htmlClose" : "htmlOpen", tag };
    }
    const br = /^<br[ \t]*\/?>/i.exec(source);
    if (br) return { length: br[0].length, type: "br" };
    // An attribute must be separated from its tag by whitespace.
    const name = /^<([a-z]+)(?=[ \t\n])/i.exec(source)?.[1].toLowerCase();
    if (!Object.hasOwn(HTML_ATTRIBUTES, name) || (name === "img" && !withImages) || (name === "a" && !withLinks)) return null;
    // Read one attribute at the current offset, keeping the value from its double-quoted, single-quoted or unquoted capture.
    const ATTRIBUTE = /[ \t\n]+([a-z]+)[ \t\n]*=[ \t\n]*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>\x60]+))/iy;
    const allowed = HTML_ATTRIBUTES[name];
    const attrs = Object.create(null);
    let end = name.length + 1;
    for (;;) {
      ATTRIBUTE.lastIndex = end;
      const match = ATTRIBUTE.exec(source);
      if (!match) break;
      const key = match[1].toLowerCase();
      if (!allowed.includes(key) || Object.hasOwn(attrs, key)) return null;
      attrs[key] = (match[2] ?? match[3] ?? match[4]).replace(/&(?:\w+|#\d+|#x[\da-f]+);/gi, (value) => decodeEntity(value) ?? value);
      end = ATTRIBUTE.lastIndex;
    }
    const close = source.slice(end).match(/^[ \t]*\/?>/);
    if (!close) return null;
    if (name !== "a" && name !== "img") {
      if (attrs.align && !["left", "center", "right"].includes(attrs.align.toLowerCase())) return null;
      return { length: end + close[0].length, type: "htmlOpen", tag: name, align: attrs.align, language: attrs.language };
    }
    if (name === "a") {
      if (attrs.href !== undefined && !isSafeUrl(attrs.href)) return null;
      return { length: end + close[0].length, type: "htmlOpen", tag: name, url: attrs.href, title: attrs.title };
    }
    if (!isSafeUrl(attrs.src, true)) return null;
    if ([attrs.width, attrs.height].some((value) => value !== undefined && !/^\d+$/.test(value))) return null;
    return { length: end + close[0].length, type: "image", rawHTML: true, url: attrs.src, text: attrs.alt, title: attrs.title, width: attrs.width, height: attrs.height };
  };

  /**
   * One inline grammar serves rendering and editing. Ranges include delimiters; body ranges exclude them.
   * UTF-16 offsets stay relative to the original argument, including recursively parsed children.
   * Viewer-only HTML leaves the editor's public source ranges unchanged.
   */
  const inlineTokens = (text, options = {}, renderHTML = false, rawBlock = false) => {
    const { withImages = true, withLinks = true, withStrikethrough = true } = options;
    const tokens = [];
    const brackets = [];
    let lastLink = -1;
    let start = 0;
    const literal = (end) => {
      if (end > start)
        tokens.push({
          type: "text",
          from: start,
          to: end,
          text: text.slice(start, end)
        });
    };
    // After recognizing a destination, the viewer and editor retain the literal source for blocked schemes.
    const destinationToken = (token) => (options[RAW_SOURCE] || isSafeUrl(token.url, token.type === "image") ? token : { type: "text", from: token.from, to: token.to, text: text.slice(token.from, token.to) });
    const formatted = (type, from, to, bodyFrom, bodyTo, extra = {}) => {
      literal(from);
      // Carry absolute UTF-16 ranges through nested tokens so the editor can map visible text back to source.
      const token = {
        type,
        from,
        to,
        bodyFrom,
        bodyTo,
        ...extra
      };
      tokens.push(type === "link" ? destinationToken(token) : token);
      start = to;
      return to;
    };
    for (let i = 0; i < text.length;) {
      const char = text[i];
      if (renderHTML && char === "<") {
        const raw = rawInline(text.slice(i), options.dialect);
        if (raw) {
          let token;
          if (options[RAW_SOURCE]) token = { type: "raw", text: raw };
          else if (raw.startsWith("<!--")) token = { type: "comment", text: raw.slice(4, -3) };
          else token = readInlineHTML(raw, withImages, withLinks) || { type: "text", text: raw };
          literal(i);
          tokens.push({ ...token, from: i, to: i + raw.length });
          i += raw.length;
          start = i;
          continue;
        }
      }
      if (rawBlock && char !== "&") {
        i++;
        continue;
      }
      if (renderHTML && (char === "\\" || char === " " || char === "\n")) {
        const spaces = char === " " ? markerRun(text, i) : 0;
        if (spaces && text[i + spaces] !== "\n") {
          i += spaces;
          continue;
        }
        // Capture a trailing backslash or the spaces before the newline so the parser can distinguish hard and soft breaks.
        const newline = /^(\\| *)\n/.exec(text.slice(i));
        if (newline) {
          literal(i);
          if (newline[1] === "\\" || newline[1].length >= 2 || options.breaks) tokens.push({ type: "br", from: i, to: i + newline[0].length });
          i += newline[0].length;
          start = i - 1;
          continue;
        }
      }
      if (char === "\\" && i + 1 < text.length && ESCAPABLE.test(text[i + 1])) {
        i = formatted("escape", i, i + 2, i + 1, i + 2, { text: text[i + 1] });
        continue;
      }
      if (char === "`") {
        const run = markerRun(text, i),
          close = findClosingCodeRun(text, i + run, run);
        if (close !== -1) {
          let value = text.slice(i + run, close).replaceAll("\n", " ");
          if (value.startsWith(" ") && value.endsWith(" ") && /[^ ]/.test(value)) value = value.slice(1, -1);
          i = formatted("code", i, close + run, i + run, close, { text: value });
          continue;
        }
        i += run;
        continue;
      }
      const image = withImages && text.startsWith("![", i);
      if (image || (withLinks && char === "[")) {
        literal(i);
        const open = image ? i + 1 : i;
        brackets.push({ i, open, image, index: tokens.length, lastLink });
        tokens.push({ type: "text", from: i, to: open + 1, text: text.slice(i, open + 1) });
        start = i = open + 1;
        continue;
      }
      if (char === "]" && brackets.length) {
        const opener = brackets.pop();
        if ((opener.image || lastLink < opener.i) && brackets.length < 32) {
          let end = i,
            destination;
          if (text[i + 1] === "(") {
            end = findClosingParen(text, i + 1);
            if (end !== -1) destination = parseDestination(text.slice(i + 2, end));
          }
          if (!destination && options[REFERENCES]?.size) {
            // Read the bracketed reference label in one bounded scan. A backslash can quote a bracket that would otherwise end the label.
            const explicit = text[i + 1] === "[" ? /^\[((?:\\.|[^\[\]\\]){0,999})\]/.exec(text.slice(i + 1)) : null;
            const label = explicit?.[1] || text.slice(opener.open + 1, i);
            destination = options[REFERENCES].get(referenceKey(label));
            end = i + (explicit?.[0].length || 0);
          }
          if (destination) {
            literal(i);
            const label = tokens.splice(opener.index + 1);
            // A bare address inside an explicit link is its visible label.
            for (const child of label) {
              if (child.auto && child.from === child.bodyFrom) child.type = "text";
            }
            const children = resolveEmphasis(label, brackets.length + 1);
            // Only consume a size comment immediately after an image with a supported size.
            const hint = !options[RAW_SOURCE] && opener.image && /^<!--[ \t]*bymd:size=([a-z]+)[ \t]*-->/.exec(text.slice(end + 1));
            const size = hint && IMAGE_SIZES.includes(hint[1]) ? hint : null;
            const to = end + 1 + (size ? size[0].length : 0);
            tokens[opener.index] = destinationToken({
              type: opener.image ? "image" : "link",
              from: opener.i,
              to: to,
              bodyFrom: opener.open + 1,
              bodyTo: i,
              ...destination,
              text: labelText(children),
              ...(opener.image ? {} : { children }),
              ...(size ? { size: size[1], sizeFrom: end + 1 } : {})
            });
            lastLink = opener.image ? opener.lastLink : opener.i;
            start = i = to;
            continue;
          }
        }
      }
      if (withLinks && char === "<") {
        const close = text.indexOf(">", i + 1);
        if (close !== -1) {
          const value = text.slice(i + 1, close);
          const url = /^[a-z][a-z\d+.-]{1,31}:[^ <>\x00-\x1f\x7f]*$/i.test(value);
          const email = /^[a-z\d.!#$%&'*+/=?^_\x60{|}~-]+@[a-z\d](?:[a-z\d.-]*[a-z\d])?$/i.test(value);
          if (url || email) {
            lastLink = i;
            i = formatted("link", i, close + 1, i + 1, close, {
              text: value,
              url: email ? `mailto:${value}` : value,
              auto: true
            });
            continue;
          }
        }
      }
      if (withLinks && options.dialect !== "commonmark" && options.withAutolinks !== false) {
        const previous = text[i - 1];
        const boundary = !previous || /[\s*_~(]/.test(previous);
        const rest = text.slice(i);
        // A bare URL must start at a GFM delimiter. The final two domain labels cannot contain underscores.
        const url = boundary && /^(?:https?:\/\/|www\.)(?:[\w-]+\.)*[a-z\d-]+\.[a-z\d-]+(?![\w.-]*[\w-])[^\s<]*/i.exec(rest);
        const email = boundary && /^(?:(?:mailto|xmpp):)?[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z0-9]+(?![\w-])/i.exec(rest);
        const address = email?.[0];
        const resource = address?.slice(0, 5).toLowerCase() === "xmpp:" ? /^\/[a-z\d@._-]+/i.exec(rest.slice(address.length))?.[0] || "" : "";
        // Inside an open label, stop the bare URL before the bracket that starts an inline destination or reference.
        const raw = url && (brackets.length ? url[0].split(/\](?=\(|\[)/, 1)[0] : url[0]);
        const value = raw ? trimBareUrl(raw.replace(/&[a-z\d]+;$/i, "")) : address && address + resource;
        if (value) {
          // Autolink labels keep their literal spelling.
          const prefix = value.slice(0, 7).toLowerCase();
          let destination = value;
          if (email && !prefix.startsWith("mailto:") && !prefix.startsWith("xmpp:")) destination = `mailto:${value}`;
          if (!email && prefix.startsWith("www.")) destination = `http://${value}`;
          literal(i);
          tokens.push({
            type: "link",
            from: i,
            to: i + value.length,
            bodyFrom: i,
            bodyTo: i + value.length,
            url: destination,
            auto: true,
            text: value
          });
          i += value.length;
          start = i;
          continue;
        }
      }
      if (char === "*" || char === "_" || (char === "~" && withStrikethrough && options.dialect !== "commonmark")) {
        const length = markerRun(text, i);
        if (char === "~" && length > 2) {
          i += length;
          continue;
        }
        const before = text[i - 1] || " ",
          after = text[i + length] || " ";
        // Use Unicode punctuation and symbols on either side to decide whether the delimiter run can open or close emphasis.
        const beforePunct = /[\p{P}\p{S}]/u.test(before),
          afterPunct = /[\p{P}\p{S}]/u.test(after);
        const left = !/\s/.test(after) && (!afterPunct || beforePunct || /\s/.test(before));
        const right = !/\s/.test(before) && (!beforePunct || afterPunct || /\s/.test(after));
        const canOpen = left && (char !== "_" || !right || beforePunct);
        const canClose = right && (char !== "_" || !left || afterPunct);
        literal(i);
        tokens.push({ type: "delimiter", from: i, to: i + length, char, length, canOpen, canClose });
        i += length;
        start = i;
        continue;
      }
      if (char === "&") {
        ENTITY_PATTERN.lastIndex = i;
        const match = ENTITY_PATTERN.exec(text);
        const value = match?.index === i ? decodeEntity(match[0]) : null;
        if (value !== null && value !== undefined) {
          i = formatted("entity", i, i + match[0].length, i, i + match[0].length, { text: value });
          continue;
        }
      }
      i += 1;
    }
    literal(text.length);
    return resolveEmphasis(tokens, 0);
  };

  /** Pair delimiter runs after links and code have claimed their content and punctuation. */
  const resolveEmphasis = (input, depth) => {
    const tokens = [],
      openers = [],
      floors = new Map(),
      heights = new WeakMap();
    for (const token of input) {
      if (token.type !== "delimiter") {
        tokens.push(token);
        continue;
      }
      const { char, length, canClose, canOpen } = token;
      const key = char + (canOpen ? "+" : "-") + (char === "~" ? length : length % 3);
      let remaining = length;
      for (let j = openers.length - 1; canClose && remaining; j--) {
        if (j < 0 || openers[j].from < (floors.get(key) ?? -1)) {
          floors.set(key, token.from);
          break;
        }
        const opener = openers[j];
        if (opener.char !== char || (char === "~" && opener.length !== remaining)) continue;
        if (char !== "~" && (canOpen || opener.canClose) && (opener.length + length) % 3 === 0 && (opener.length % 3 || length % 3)) continue;
        const marker = tokens[opener.index];
        const count = char === "~" ? length : Math.min(2, marker.text.length, remaining);
        const children = tokens.splice(opener.index + 1);
        let height = 1;
        for (const child of children) height = Math.max(height, 1 + (heights.get(child) || 0));
        if (depth + height > 32) {
          for (const child of children) tokens.push(child);
          break;
        }
        const bodyFrom = marker.to,
          bodyTo = token.to - remaining;
        let type = count === 2 ? "strong" : "em";
        if (char === "~") type = "del";
        const wrapper = { type, from: bodyFrom - count, to: bodyTo + count, bodyFrom, bodyTo, children };
        if (type === "em" && children.length === 1 && children[0].type === "strong" && children[0].from === bodyFrom && children[0].to === bodyTo) {
          Object.assign(wrapper, { type: "strongEm", children: children[0].children, bodyFrom: bodyFrom + 2, bodyTo: bodyTo - 2 });
        }
        heights.set(wrapper, height);
        remaining -= count;
        marker.to -= count;
        marker.text = marker.text.slice(0, -count);
        openers.length = j + 1;
        if (marker.text) j++;
        else {
          tokens.pop();
          openers.pop();
        }
        tokens.push(wrapper);
      }
      if (remaining) {
        if (canOpen) openers.push({ ...token, index: tokens.length });
        tokens.push({ type: "text", from: token.to - remaining, to: token.to, text: char.repeat(remaining) });
      }
    }
    return tokens;
  };

  /**
   * Matches a fenced-code opening line.
   *
   * @param {string} line
   * @return {RegExpMatchArray|null}
   */
  const matchFence = (line) => {
    // A fence begins with at least three identical backticks or tildes. Capture the rest of the line as its info string.
    const match = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    return match && (match[1][0] !== "`" || !match[2].includes("`")) ? match : null;
  };

  // Preserve only metadata owned by a parsed image; unrelated comments keep their usual behavior.
  const imageSizeComments = (text, options = {}) => {
    const ranges = new Map();
    if (!text.includes("bymd:size=")) return ranges;
    const pending = inlineTokens(text, options);
    while (pending.length) {
      const token = pending.pop();
      if (token.type === "image" && token.size) ranges.set(token.sizeFrom, token.to);
      if (token.children) for (const child of token.children) pending.push(child);
    }
    return ranges;
  };

  // Keep multiline inline comments together so block markers inside them stay hidden.
  // Fenced code, indented code and container contents are handled at their own level.
  const commentLines = (lines, options) => {
    const output = [];
    for (let index = 0; index < lines.length; index++) {
      let line = lines[index];
      let next = index + 1;
      const fence = matchFence(line);
      if (fence) {
        const close = new RegExp("^ {0,3}" + fence[1][0] + "{" + fence[1].length + ",}[ \\t]*$");
        while (next < lines.length && !close.test(lines[next])) next++;
        if (next < lines.length) next++;
      } else if (/^ {0,3}<!--/.test(line) && !/^ {0,3}<!---?>/.test(line)) {
        while (!lines[next - 1].includes("-->") && next < lines.length) next++;
      } else if (/^ {0,3}>/.test(line)) next = readBlockquote(lines, index, options).next;
      else if (!isHorizontalRule(line) && matchListItem(line)) next = readListItem(lines, index, options).next;
      if (fence || next > index + 1 || getIndent(line) >= 4 || /^ {0,3}<!--/.test(line)) {
        for (let i = index; i < next; i++) output.push(lines[i]);
        index = next - 1;
        continue;
      }
      for (let i = 0; i < line.length;) {
        if (line[i] === "\\") {
          i += 2;
          continue;
        }
        if (line[i] === "`") {
          const run = markerRun(line, i);
          const end = findClosingCodeRun(line, i + run, run);
          i = end < 0 ? i + run : end + run;
          continue;
        }
        if (!line.startsWith("<!--", i)) {
          i++;
          continue;
        }
        if (line.startsWith("<!-->", i) || line.startsWith("<!--->", i)) {
          i += line[i + 4] === ">" ? 5 : 6;
          continue;
        }
        let end = line.indexOf("-->", i + 4);
        if (end < 0) {
          let close = index + 1;
          while (close < lines.length && !lines[close].includes("-->") && !isBlank(lines[close])) close++;
          if (close === lines.length || !lines[close].includes("-->")) break;
          const rest = lines.slice(index + 1, close + 1);
          index = close;
          const offset = line.length;
          line += "\n" + rest.join("\n");
          end = line.indexOf("-->", offset);
        }
        i = end < 0 ? line.length : end + 3;
      }
      output.push(line);
    }
    return output;
  };

  /**
   * Checks whether a line is a Markdown horizontal rule.
   * @param {string} line One source line.
   * @returns {boolean}
   */
  const isHorizontalRule = (line) => {
    if (getIndent(line) > 3) return false;
    const value = line.replace(/^[ \t]+|[ \t]+$/g, "");
    if (!value) return false;
    return /^(?:\*[ \t]*){3,}$/.test(value) || /^(?:-[ \t]*){3,}$/.test(value) || /^(?:_[ \t]*){3,}$/.test(value);
  };

  /**
   * Parses a list-item opener.
   *
   * @param {string} line
   * @return {{indent:number,ordered:boolean,start:number,contentIndent:number,content:string}|null}
   */
  const matchListItem = (line) => {
    // Capture indent, marker, padding and item text separately. Ordered markers allow one to nine digits followed by a period or parenthesis.
    const match = /^( {0,3})([-+*]|(\d{1,9})[.)])(?=[ \t]|$)([ \t]*)(.*)$/.exec(line);
    if (!match) return null;
    const indent = getIndent(match[1]);
    const marker = match[2];
    const ordered = /^\d/.test(marker);
    const offset = indent + marker.length;
    const padding = getIndent(" ".repeat(offset) + match[4]) - offset;
    const width = !match[5] || padding > 4 ? 1 : padding;
    return {
      indent,
      ordered,
      start: ordered ? Number(match[3]) : 1,
      marker: marker.at(-1),
      contentIndent: offset + width,
      content: " ".repeat(Math.max(0, padding - width)) + match[5]
    };
  };

  /**
   * Splits a GFM table row while respecting
   * escaped pipes and inline code.
   *
   * @param {string} line
   * @return {{from: number, to: number, text: string}[]}
   */
  const tableCells = (line) => {
    let source = line.trim();
    let base = line.length - line.trimStart().length;
    if (source.startsWith("|")) {
      source = source.slice(1);
      base++;
    }
    if (source.endsWith("|") && !source.endsWith("\\|")) source = source.slice(0, -1);
    const cells = [];
    let cell = "",
      start = 0;
    // Trim displayed cells without losing their positions in the unmodified source line.
    const push = (end) => {
      const leading = cell.length - cell.trimStart().length;
      const from = base + start + leading;
      cells.push({ from, to: Math.max(from, base + start + cell.trimEnd().length), text: cell.trim() });
      start = end + 1;
    };
    for (let i = 0; i < source.length; i++) {
      if (source[i] === "\\" && i + 1 < source.length) {
        cell += source[i] + source[i + 1];
        i += 1;
        continue;
      }
      // A pipe inside a code span belongs to that cell and must not split the table row.
      if (source[i] === "`") {
        const run = markerRun(source, i);
        const close = findClosingCodeRun(source, i + run, run);
        if (close !== -1) {
          cell += source.slice(i, close + run);
          i = close + run - 1;
          continue;
        }
        cell += "`".repeat(run);
        i += run - 1;
        continue;
      }
      if (source[i] === "|") {
        push(i);
        cell = "";
        continue;
      }
      cell += source[i];
    }
    push(source.length);
    return cells;
  };

  const splitTableRow = (line) => tableCells(line).map((cell) => cell.text.replaceAll("\\|", "|"));

  /**
   * Parses a Markdown table separator row.
   *
   * @param {string} line
   * @return {(string|null)[]|null}
   */
  const parseTableDelimiter = (line) => {
    if (!line.includes("|")) return null;
    const cells = splitTableRow(line);
    if (!cells.length) return null;
    const alignments = [];
    for (const cell of cells) {
      const value = cell.trim();
      // A delimiter cell contains only dashes with optional colons at its edges. The colons set the column alignment.
      if (!/^:?-+:?$/.test(value)) return null;
      if (value.startsWith(":") && value.endsWith(":")) alignments.push("center");
      else if (value.endsWith(":")) alignments.push("right");
      else if (value.startsWith(":")) alignments.push("left");
      else alignments.push(null);
    }
    return alignments;
  };

  // HTML block types 1–5 end at a delimiter, even across blank lines. Types 6–7 end at a blank line.
  const BLOCK_TAGS = new Set([
    "address",
    "article",
    "aside",
    "base",
    "basefont",
    "blockquote",
    "body",
    "caption",
    "center",
    "col",
    "colgroup",
    "dd",
    "details",
    "dialog",
    "dir",
    "div",
    "dl",
    "dt",
    "fieldset",
    "figcaption",
    "figure",
    "footer",
    "form",
    "frame",
    "frameset",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "head",
    "header",
    "hr",
    "html",
    "iframe",
    "legend",
    "li",
    "link",
    "main",
    "menu",
    "menuitem",
    "nav",
    "noframes",
    "ol",
    "optgroup",
    "option",
    "p",
    "param",
    "search",
    "section",
    "summary",
    "table",
    "tbody",
    "td",
    "tfoot",
    "th",
    "thead",
    "title",
    "tr",
    "track",
    "ul"
  ]);
  const PARAGRAPH_TAGS = ["p", "h1", "h2", "h3", "h4", "h5", "h6", "pre"];
  const isBlank = (line) => /^[ \t]*$/.test(line);
  const htmlBlockEnd = (line, dialect, interrupt = false) => {
    if (!/^ {0,3}</.test(line)) return;
    const source = line.trimStart();
    const raw = /^<(pre|script|style|textarea)(?=[ \t>]|$)/i.exec(source);
    if (raw && (dialect !== "gfm" || raw[1].toLowerCase() !== "textarea")) return dialect === "gfm" ? /<\/(?:pre|script|style)>/i : /<\/(?:pre|script|style|textarea)>/i;
    if (source.startsWith("<!--")) return /-->/;
    if (source.startsWith("<?")) return /\?>/;
    if (source.startsWith("<![CDATA[")) return /\]\]>/;
    if ((dialect === "gfm" ? /^<![A-Z]/ : /^<![A-Za-z]/).test(source)) return />/;
    // Match a complete tag name. The older GFM grammar treats search as an ordinary tag.
    const block = /^<\/?([a-z][a-z\d]*)(?=[ \t]|\/?>|$)/i.exec(source)?.[1].toLowerCase();
    if (BLOCK_TAGS.has(block) && !(dialect === "gfm" && block === "search")) return null;
    // A complete tag (type 7) cannot interrupt an existing paragraph.
    if (!interrupt) {
      // Closing tags always qualify. The older GFM grammar includes textarea among ordinary open tags.
      if (/^<(?:script|style|pre)(?=[ \t/>]|$)/i.test(source) || (dialect !== "gfm" && /^<textarea(?=[ \t/>]|$)/i.test(source))) return;
      const tag = HTML_TAG.exec(source);
      if (tag && isBlank(source.slice(tag[0].length))) return null;
    }
  };

  /** GFM requires the header and delimiter rows to have equal cell counts. */
  const isTableHeader = (line, next, options) => options.dialect !== "commonmark" && options.withTables && next && line.includes("|") && parseTableDelimiter(next)?.length === tableCells(line).length;

  /**
   * Determines whether a line begins a new
   * block that should terminate a paragraph.
   *
   * @param {string[]} lines
   * @param {number} index
   * @param {Object} options
   * @return {boolean}
   */
  const startsBlock = (lines, index, options) => {
    const line = lines[index] || "";
    if (isBlank(line) || (!options[RAW_SOURCE] && /^\s*\[\/\/\]:/.test(line))) return true;
    if (matchFence(line)) return true;
    if (htmlBlockEnd(line, options.dialect, true) !== undefined) return true;
    if (/^ {0,3}#{1,6}(?:\s+|$)/.test(line)) return true;
    if (/^ {0,3}>/.test(line)) return true;
    if (isHorizontalRule(line)) return true;
    const item = matchListItem(line);
    if (item && !isBlank(item.content) && (!item.ordered || item.start === 1)) return true;
    if (isTableHeader(line, lines[index + 1], options)) return true;
    return false;
  };

  /**
   * Reads a blockquote and removes one level of quote prefixes.
   * @param {string[]} lines - Source lines.
   * @param {number} start - Opening line index.
   * @return {{lines: string[], next: number}} Quote content and first following line.
   */
  const readBlockquote = (lines, start, options) => {
    const quoteLines = [],
      lazy = new Set();
    let next = start;
    while (next < lines.length) {
      const line = lines[next];
      const match = /^( {0,3})>([ \t]*)(.*)$/.exec(line);
      if (match) {
        const offset = match[1].length + 1;
        const padding = getIndent(" ".repeat(offset) + match[2]) - offset;
        quoteLines.push(" ".repeat(Math.max(0, padding - 1)) + match[3]);
      } else {
        if (isBlank(line) || !canContinueParagraph(quoteLines) || startsBlock(lines, next, options)) break;
        lazy.add(quoteLines.length);
        quoteLines.push(line);
      }
      next++;
    }
    return { lines: quoteLines, next, lazy };
  };

  /** Only paragraph text can continue a quote or item without its container prefix. */
  const canContinueParagraph = (lines) => {
    const last = lines.at(-1) || "";
    const leaf = last.replace(/^(?: {0,3}>[ \t]?)+/, "");
    return !isBlank(leaf) && getIndent(leaf) < 4 && !matchFence(leaf) && !isHorizontalRule(leaf) && !/^ {0,3}#{1,6}(?:\s|$)/.test(leaf);
  };

  /**
   * Reads one list item's continuations and nested blocks.
   * @param {string[]} lines - Source lines.
   * @param {number} start - Opening line index.
   * @param {Object} options - Renderer options used to detect block boundaries.
   * @return {{lines: string[], next: number}} Item content and first following line.
   */
  const readListItem = (lines, start, options) => {
    const item = matchListItem(lines[start]);
    const itemLines = [item.content];
    let next = start + 1,
      blank = isBlank(item.content),
      separated = false;
    while (next < lines.length) {
      const line = lines[next];
      if (isBlank(line)) {
        if (next === start + 1 && blank) {
          next++;
          separated = true;
          break;
        }
        itemLines.push("");
        blank = true;
      } else if (getIndent(line) >= item.contentIndent) {
        itemLines.push(removeIndent(line, item.contentIndent));
        blank = false;
      } else {
        if (blank || matchListItem(line) || startsBlock(lines, next, options) || !canContinueParagraph(itemLines)) {
          separated = blank && next > start + 1;
          break;
        }
        itemLines.push(line);
      }
      next++;
    }
    while (itemLines.length && isBlank(itemLines.at(-1))) itemLines.pop();
    return { lines: itemLines, next, separated };
  };

  /**
   * Scan one physical line; the caller carries the previous result's state forward.
   * Look ahead only for table headers. This is an editing classifier, not the full block renderer.
   */
  const scanLine = (text, context = {}, next = "", options = {}) => {
    const gfm = options.dialect !== "commonmark";
    const result = {
      type: "paragraph",
      bodyFrom: 0,
      bodyTo: text.length,
      state: { fence: null, table: 0 }
    };
    if (context.fence) {
      const fence = context.fence;
      const closing = new RegExp(`^ {0,3}${fence.marker}{${fence.length},}\\s*$`).test(text);
      result.type = closing ? "fenceClose" : "code";
      result.state.fence = closing ? null : fence;
      return result;
    }
    const fence = matchFence(text);
    if (fence) {
      result.type = "fenceOpen";
      result.language = fence[2].trim().split(/\s+/)[0] || "plain";
      result.state.fence = { marker: fence[1][0], length: fence[1].length };
      return result;
    }
    if (isBlank(text)) {
      result.type = "blank";
      return result;
    }
    // Complex containers retain exact source until visual editing can map them safely.
    const imageSizes = text.includes(`<!--`) ? imageSizeComments(text) : null;
    const otherComment = imageSizes && [...text.matchAll(/<!--/g)].some((match) => !imageSizes.has(match.index));
    if (otherComment || /^\s*\[\/\/\]:/.test(text) || /^(?: {4}|\t)/.test(text) || /^ {0,3}>\s*>/.test(text)) {
      result.type = "source";
      return result;
    }
    const heading = text.match(/^ {0,3}(#{1,6})(?:\s+|$)/);
    if (heading) {
      result.type = "heading";
      result.level = heading[1].length;
      result.bodyFrom = heading[0].length;
      result.bodyTo = Math.max(result.bodyFrom, text.replace(/\s+#+\s*$/, "").length);
      return result;
    }
    if (isHorizontalRule(text)) {
      result.type = "rule";
      return result;
    }
    if (/^ {0,3}>/.test(text)) {
      result.type = "quote";
      result.bodyFrom = text.match(/^ {0,3}> ?/)[0].length;
      return result;
    }
    if (gfm && context.table && parseTableDelimiter(text)) {
      result.type = "tableDelimiter";
      result.state.table = context.table;
      return result;
    }
    // The editor also needs cell ranges for incomplete tables while the source is being typed.
    if (gfm && text.includes("|") && parseTableDelimiter(next)) {
      result.type = "tableHeader";
      result.cells = tableCells(text);
      result.state.table = result.cells.length;
      return result;
    }
    if (gfm && context.table && text.includes("|") && !startsBlock([text], 0, { withTables: false })) {
      result.type = "tableRow";
      result.cells = tableCells(text);
      result.state.table = context.table;
      return result;
    }
    const list = matchListItem(text);
    if (list) {
      if (list.indent > 0) {
        result.type = "source";
        return result;
      }
      result.type = list.ordered ? "ordered" : "bullet";
      result.number = list.start;
      result.bodyFrom = text.length - list.content.length;
      const task = gfm && list.content.match(/^\[([ xX])\]\s+/);
      if (task) {
        result.type = "task";
        result.checked = task[1].toLowerCase() === "x";
        result.checkFrom = result.bodyFrom + 1;
        result.bodyFrom += task[0].length;
      }
    }
    return result;
  };

  // ===== RENDERING =====
  /**
   * Appends a text node to an element.
   * @param {Node} parent - Parent DOM node.
   * @param {string} text - Text to append.
   * @returns {void}
   */
  const appendText = (parent, text) => {
    if (text) parent.appendChild(document.createTextNode(text));
  };

  /**
   * Adds target/rel behavior to external links. Same-document anchor links remain in the current tab.
   *
   * @param {HTMLAnchorElement} anchor
   * @param {Object} options
   * @returns {void}
   */
  const configureAnchor = (anchor, options) => {
    if (!options.linkTarget || anchor.getAttribute("href")?.startsWith("#")) return;
    anchor.target = options.linkTarget;
    if (options.linkTarget === "_blank") anchor.rel = "noopener noreferrer";
  };

  // Render the shared inline tokens with DOM methods; source is never interpreted as HTML.
  const appendInline = (parent, text, options, rawBlock = false) => {
    if (!rawBlock && options[INLINE_QUEUE]) {
      options[INLINE_QUEUE].push([parent, text]);
      return;
    }
    const base = options[SOURCE_BASE] || (typeof options.baseURL === "string" && ["http://", "https://"].some((prefix) => options.baseURL.toLowerCase().startsWith(prefix)) ? options.baseURL : undefined);
    const append = (target, tokens) => {
      for (const token of tokens) {
        if (token.type === "raw") {
          options[RAW_SOURCE].set(target.appendChild(document.createComment("")), token.text);
          continue;
        }
        if (token.type === "htmlOpen" || token.type === "htmlClose") {
          const marker = target.appendChild(document.createComment(""));
          if (token.type === "htmlClose") {
            options[HTML_TAGS].set(marker, token.tag);
          } else {
            const element = document.createElement(token.tag);
            if (token.align) element.setAttribute("align", token.align);
            if (token.language !== undefined) element.setAttribute("language", token.language);
            if (token.tag === "a" && token.url !== undefined) {
              element.className = "byMDlink";
              element.setAttribute("href", resolveDestination(token.url, base, true));
              configureAnchor(element, options);
            }
            if (token.title !== undefined) element.title = token.title;
            options[HTML_TAGS].set(marker, element);
          }
          continue;
        }
        if (token.type === "comment") {
          target.appendChild(document.createComment(token.text));
          continue;
        }
        if (["text", "escape", "entity"].includes(token.type)) {
          appendText(target, token.text);
          continue;
        }
        const tag = { strongEm: "em", image: "img", link: "a" }[token.type] || token.type;
        if (tag === "a" && target.closest("a")) {
          if (token.auto) appendText(target, token.text);
          else append(target, token.children);
          continue;
        }
        const element = target.appendChild(document.createElement(tag));
        if (token.type === "code") {
          element.className = "byMDinlineCode";
          element.textContent = token.text;
        } else if (token.type === "image") {
          element.className = "byMDimage";
          // A serialization-only image never receives a live source URL.
          element.setAttribute(options[RAW_SOURCE] ? "data-src" : "src", resolveDestination(token.url, base, token.rawHTML));
          if (token.text !== undefined) element.alt = token.text;
          element.loading = "lazy";
          if (token.title) element.title = token.title;
          if (token.size) element.dataset.size = token.size;
          if (token.width !== undefined) element.setAttribute("width", token.width);
          if (token.height !== undefined) element.setAttribute("height", token.height);
        } else if (token.type === "link") {
          element.className = "byMDlink";
          element.setAttribute("href", resolveDestination(token.url, base));
          if (token.title) element.title = token.title;
          configureAnchor(element, options);
          if (token.auto) element.textContent = token.text ?? text.slice(token.bodyFrom, token.bodyTo);
          else append(element, token.children);
        } else if (token.type === "strongEm") {
          append(element.appendChild(document.createElement("strong")), token.children);
        } else if (token.children) append(element, token.children);
      }
    };
    append(parent, inlineTokens(text, options, true, rawBlock));
  };

  /**
   * Let the browser balance allowed README tags across Markdown blocks. Only viewer-created tag
   * names, numeric slots, and escaped text enter the template. Attributes and comments stay in DOM.
   */
  const balanceHTML = (content, tags) => {
    const nodes = [],
      markup = [];
    const slot = (node) => nodes.push(node) - 1;
    const write = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        markup.push(node.data.replaceAll("&", "&amp;").replaceAll("<", "&lt;"));
        return;
      }
      const tag = tags.get(node);
      if (typeof tag === "string") {
        markup.push("</" + tag + ">");
        return;
      }
      if (!tag && node.nodeType === Node.COMMENT_NODE) {
        markup.push("<!--" + slot(node) + "-->");
        return;
      }
      const element = tag || node;
      const name = element.localName;
      markup.push("<" + name + (element.hasAttributes() ? ' data-md-node="' + slot(element) + '"' : "") + ">");
      if (!tag && !["br", "img", "input", "hr"].includes(name)) {
        // CODE.view owns its highlighted nodes. Put the original pre back after HTML balancing.
        if (!element.classList.contains("byMDcodeBlock")) for (const child of element.childNodes) write(child);
        markup.push("</" + name + ">");
        if (PARAGRAPH_TAGS.includes(name) || ["blockquote", "ol", "ul", "table"].includes(name)) markup.push("\n");
      }
    };
    for (const child of content.childNodes) write(child);
    const template = document.createElement("template");
    template.innerHTML = markup.join("");
    const comments = document.createTreeWalker(template.content, NodeFilter.SHOW_COMMENT);
    for (let comment = comments.nextNode(); comment; comment = comments.nextNode()) comment.data = nodes[comment.data].data;
    for (const element of template.content.querySelectorAll("[data-md-node]")) {
      const original = nodes[element.getAttribute("data-md-node")];
      if (original.classList.contains("byMDcodeBlock")) element.replaceWith(original);
      else {
        element.removeAttribute("data-md-node");
        for (const attr of original.attributes) element.setAttribute(attr.name, attr.value);
      }
    }
    content.replaceChildren(template.content);
  };

  /** Normalize reference labels using Unicode case folding and Markdown whitespace. */
  const referenceKey = (label) => label.trim().replace(/\s+/g, " ").toLowerCase().toUpperCase();

  /** Remove leading definitions from a paragraph and register their first document-wide targets. */
  const consumeDefinitions = (source, references) => {
    while (source[0] === "[") {
      // Read the reference label through its colon, allowing escaped brackets and at most one line break before the destination.
      const label = /^\[((?:\\[^\n]|[^\[\]\\]){1,999})\]:[ \t]*(?:\n[ \t]*)?/.exec(source);
      if (!label || !label[1].trim()) break;
      const rest = source.slice(label[0].length);
      const target = /^(<(?:\\.|[^<>\n\\])*>|(?:\\.|[^\s\\])+)/.exec(rest);
      if (!target) break;
      const after = rest.slice(target[0].length);
      const title = /^[ \t\n]+("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\((?:\\.|[^()\\])*\))[ \t]*(?:\n|$)/.exec(after);
      const end = title || /^[ \t]*(?:\n|$)/.exec(after);
      if (!end) break;
      const dest = parseDestination(target[0] + (title ? " " + title[1] : ""));
      if (!dest) break;
      const key = referenceKey(label[1]);
      if (!references.has(key)) references.set(key, dest);
      source = after.slice(end[0].length);
    }
    return source;
  };

  /**
   * Renders a Markdown table.
   *
   * @param {Node} parent
   * @param {string[]} lines
   * @param {number} start
   * @param {Object} options
   * @return {number}
   */
  const appendTable = (parent, lines, start, options) => {
    const headers = splitTableRow(lines[start]);
    const alignments = parseTableDelimiter(lines[start + 1]);
    if (!alignments) return start;
    const table = document.createElement("table");
    table.className = "byMDtable";
    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    for (let column = 0; column < headers.length; column++) {
      const th = document.createElement("th");
      if (alignments[column]) th.classList.add(`byMDalign-${alignments[column]}`);
      appendInline(th, headers[column], options);
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);
    const tbody = document.createElement("tbody");
    const blockOptions = { ...options, withTables: false };
    let remainingPadding = 65536;
    let index = start + 2;
    while (index < lines.length && !isBlank(lines[index])) {
      if (startsBlock(lines, index, blockOptions)) break;
      const cells = splitTableRow(lines[index]);
      // Bound the number of empty DOM cells a short, uneven source table can generate.
      remainingPadding -= Math.max(0, headers.length - cells.length);
      if (remainingPadding < 0) break;
      const row = document.createElement("tr");
      for (let column = 0; column < headers.length; column++) {
        const td = document.createElement("td");
        if (alignments[column]) td.classList.add(`byMDalign-${alignments[column]}`);
        appendInline(td, cells[column] || "", options);
        row.appendChild(td);
      }
      tbody.appendChild(row);
      index += 1;
    }
    if (tbody.childNodes.length) table.appendChild(tbody);
    parent.appendChild(table);
    return index;
  };

  /**
   * Renders a fenced code block, optionally enhanced by CODE.view.
   *
   * @param {Node} parent
   * @param {string[]} lines
   * @param {number} start
   * @param {Object} options
   * @return {number}
   */
  const appendFencedCode = (parent, lines, start, options) => {
    const opening = matchFence(lines[start]);
    const marker = opening[1][0];
    const minimumLength = opening[1].length;
    const info = unescapeMarkdown(opening[2].trim());
    const language = info.split(/[ \t]+/)[0];
    // A closing fence must use the same marker and be at least as long as the opening run.
    const closePattern = new RegExp(`^ {0,3}${marker === "`" ? "`" : "~"}{${minimumLength},}\\s*$`);
    const body = [];
    let index = start + 1;
    while (index < lines.length && !closePattern.test(lines[index])) {
      body.push(removeIndent(lines[index], lines[start].indexOf(opening[1])));
      index += 1;
    }
    if (index < lines.length) index += 1;
    appendCodeBlock(parent, body, language, options);
    return index;
  };

  /** Render literal code with the same optional presentation for fenced and indented blocks. */
  const appendCodeBlock = (parent, body, language, options) => {
    const pre = document.createElement("pre");
    pre.className = "byMDcodeBlock";
    const code = document.createElement("code");
    if (language && !/\s/.test(language)) {
      code.classList.add(`language-${language}`);
      code.dataset.language = language;
    }
    code.textContent = body.length ? body.join("\n") + "\n" : "";
    if (options.codeHighlighting || options.codeLineNumbers || options.codeStatusBar) {
      if (typeof global.byCODEviewer?.highlight !== "function") {
        // console.warn("MD.view: Code highlighting and code-block details require CODE.view. https://byuwur.github.io/code.view/");
        console.warn("MD.view: Code highlighting and code-block details require CODE.view. https://code.byuwur.co/");
        // These options belong to this render; avoid repeating the warning for each fence.
        options.codeHighlighting = options.codeLineNumbers = options.codeStatusBar = false;
      } else {
        try {
          code.replaceChildren(
            global.byCODEviewer.highlight(code.textContent, language || "plain", {
              highlighting: options.codeHighlighting,
              lineNumbers: options.codeLineNumbers,
              statusBar: options.codeStatusBar
            })
          );
        } catch {
          // Optional code presentation must not interrupt Markdown or discard the source.
        }
      }
    }
    const status = options.codeStatusBar && code.querySelector(".byCODEstatus");
    if (status && status.dataset.label) {
      // CODE.view supplies the count even when the declared language has no syntax highlighter.
      const detail = status.dataset.label.split(" · ").at(-1);
      const label = options.showCodeLanguage && language ? language + " · " + detail : detail;
      status.dataset.label = label;
      status.parentElement.setAttribute("aria-label", label);
    } else if (options.showCodeLanguage && code.dataset.language) {
      pre.classList.add("byMDshowLanguage");
      pre.setAttribute("role", "group");
      pre.setAttribute("aria-label", language);
    }
    pre.appendChild(code);
    parent.appendChild(pre);
  };

  /**
   * Renders a blockquote recursively.
   *
   * @param {Node} parent
   * @param {string[]} lines
   * @param {number} start
   * @param {Object} options
   * @return {number}
   */
  const appendBlockquote = (parent, lines, start, options) => {
    const { lines: quoteLines, next, lazy } = readBlockquote(lines, start, options);
    const quote = document.createElement("blockquote");
    quote.className = "byMDblockquote";
    renderBlocks(quote, quoteLines, options, lazy);
    parent.appendChild(quote);
    return next;
  };

  /**
   * Renders ordered/unordered lists,
   * nested lists and task lists.
   *
   * @param {Node} parent
   * @param {string[]} lines
   * @param {number} start
   * @param {Object} options
   * @return {number}
   */
  const appendList = (parent, lines, start, options) => {
    const first = matchListItem(lines[start]);
    if (!first) return start;
    const ordered = first.ordered;
    const list = document.createElement(ordered ? "ol" : "ul");
    list.className = "byMDlist";
    if (ordered && first.start !== 1) list.start = first.start;
    let index = start,
      loose = false,
      betweenItems = false;
    while (index < lines.length) {
      const item = matchListItem(lines[index]);
      if (!item || item.marker !== first.marker || isHorizontalRule(lines[index])) break;
      if (betweenItems) loose = true;
      const { lines: itemLines, next, separated } = readListItem(lines, index, options);
      betweenItems = separated;
      const li = document.createElement("li");
      li.className = "byMDlistItem";
      const taskMatch = options.dialect !== "commonmark" && options.withTasks ? itemLines[0]?.match(/^\[([ xX])\]\s+(.*)$/) : null;
      if (taskMatch) {
        li.classList.add("byMDtask");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.disabled = true;
        checkbox.defaultChecked = taskMatch[1].toLowerCase() === "x";
        checkbox.className = "byMDtaskCheckbox";
        checkbox.setAttribute("aria-label", checkbox.checked ? "Completed task" : "Incomplete task");
        li.append(checkbox, " ");
        const content = options[RAW_SOURCE] ? li : document.createElement("div");
        if (content !== li) content.className = "byMDtaskContent";
        itemLines[0] = taskMatch[2];
        if (renderBlocks(content, itemLines, options)) loose = true;
        if (content !== li) li.appendChild(content);
      } else if (renderBlocks(li, itemLines, options)) loose = true;
      list.appendChild(li);
      index = next;
    }
    if (!loose) options[TIGHT_LISTS].push(list);
    parent.appendChild(list);
    return index;
  };

  /**
   * Renders block-level Markdown.
   *
   * @param {Node} parent
   * @param {string[]} lines
   * @param {Object} options
   * @returns {boolean} Whether direct children were separated by a blank line.
   */
  function renderBlocks(parent, lines, options, lazy) {
    if (!options[RAW_SOURCE] && lines.some((line) => line.includes("<!--"))) lines = commentLines(lines, options);
    let loose = false;
    const disclosureParents = [];
    for (let index = 0; index < lines.length;) {
      const line = lines[index];
      // Skip blank lines.
      if (isBlank(line) || (!options[RAW_SOURCE] && /^ {0,3}\[\/\/\]:\s*#\s*(?:\(.*\)|".*"|'.*')\s*$/.test(line))) {
        index += 1;
        continue;
      }
      if (index && isBlank(lines[index - 1]) && parent.firstChild) loose = true;
      // Render fenced code.
      if (matchFence(line)) {
        index = appendFencedCode(parent, lines, index, options);
        continue;
      }
      if (getIndent(line) >= 4) {
        const body = [];
        while (index < lines.length && (isBlank(lines[index]) || getIndent(lines[index]) >= 4)) body.push(removeIndent(lines[index++], 4));
        while (body.length && isBlank(body.at(-1))) body.pop();
        appendCodeBlock(parent, body, "", options);
        continue;
      }
      const opening = !options[RAW_SOURCE] && line.match(DETAILS_OPEN);
      if (opening) {
        const details = document.createElement("details");
        details.open = !!opening[1];
        disclosureParents.push(parent);
        parent.appendChild(details);
        parent = details;
        index++;
        continue;
      }
      if (disclosureParents.length && DETAILS_CLOSE.test(line)) {
        parent = disclosureParents.pop();
        index++;
        continue;
      }
      if (disclosureParents.length && !parent.firstChild) {
        const label = line.match(/^ {0,3}<summary[ \t]*>(.*?)<\/summary[ \t]*>[ \t]*$/i);
        if (label) {
          const summary = document.createElement("summary");
          appendInline(summary, label[1], options);
          parent.appendChild(summary);
          index++;
          continue;
        }
      }
      const end = htmlBlockEnd(line, options.dialect);
      if (end !== undefined) {
        const start = index++;
        while (index < lines.length) {
          if (end ? end.test(lines[index - 1]) : isBlank(lines[index])) break;
          if (!end && !options[RAW_SOURCE] && (DETAILS_OPEN.test(lines[index]) || DETAILS_CLOSE.test(lines[index]))) break;
          index++;
        }
        const raw = lines.slice(start, index).join("\n") + "\n";
        if (options[RAW_SOURCE]) options[RAW_SOURCE].set(parent.appendChild(document.createComment("")), raw);
        else if (/^ {0,3}<(?:script|style|textarea|title)(?=[ \t>]|$)/i.test(line)) parent.appendChild(node("p", "byMDparagraph", raw.slice(0, -1)));
        else appendInline(parent, raw, options, true);
        continue;
      }
      // Render ATX headings from H1 through H6.
      const heading = line.match(/^ {0,3}(#{1,6})(?=[ \t]|$)(.*)$/);
      if (heading) {
        const element = document.createElement(`h${heading[1].length}`);
        element.className = "byMDheading";
        // Closing heading hashes need preceding whitespace, so a heading ending in C# keeps its final hash.
        const content = heading[2].replace(/[ \t]+#+[ \t]*$/, "").trim();
        appendInline(element, content, options);
        parent.appendChild(element);
        index += 1;
        continue;
      }
      // Render horizontal rules before lists because --- is ambiguous.
      if (isHorizontalRule(line)) {
        parent.appendChild(document.createElement("hr"));
        index += 1;
        continue;
      }
      // Render blockquotes.
      if (/^ {0,3}>/.test(line)) {
        index = appendBlockquote(parent, lines, index, options);
        continue;
      }
      // Render GFM tables.
      if (isTableHeader(line, lines[index + 1], options)) {
        index = appendTable(parent, lines, index, options);
        continue;
      }
      // Render ordered and unordered lists.
      if (matchListItem(line)) {
        index = appendList(parent, lines, index, options);
        continue;
      }
      // Render paragraphs until a blank line or another recognized block begins.
      const paragraphLines = [line.replace(/^[ \t]+/, "")];
      let next = index + 1;
      let underline;
      while (next < lines.length && !isBlank(lines[next])) {
        // A setext underline contains only one kind of marker, equals signs or dashes, after up to three spaces of indent.
        underline = !lazy?.has(next) && /^ {0,3}(=+|-+)[ \t]*$/.exec(lines[next]);
        if (underline || startsBlock(lines, next, options)) break;
        paragraphLines.push(lines[next++].replace(/^[ \t]+/, ""));
      }
      let source = paragraphLines.join("\n");
      // Reference definitions belong to the whole document, even when nested in a container.
      source = consumeDefinitions(source, options[REFERENCES]);
      if (source) {
        const element = underline ? node(underline[1][0] === "=" ? "h1" : "h2", "byMDheading") : node("p", "byMDparagraph");
        appendInline(element, source.replace(/[ \t]+$/, ""), options);
        parent.appendChild(element);
        if (underline) next++;
      }
      index = next;
    }
    return loose;
  }

  // Normalize line endings and remove the BOM.
  const normalize = (text) => {
    if (text.startsWith("\uFEFF")) text = text.slice(1);
    return text.replace(/\r\n?/g, "\n").replaceAll("\0", "\ufffd");
  };

  function parseBlocks(content, normalized, options) {
    options[REFERENCES] = new Map();
    options[HTML_TAGS] = new Map();
    options[TIGHT_LISTS] = [];
    options[INLINE_QUEUE] = normalized.includes("]:") ? [] : null;
    const lines = normalized.split("\n");
    if (lines.at(-1) === "") lines.pop();
    renderBlocks(content, lines, options);
    const pending = options[INLINE_QUEUE];
    options[INLINE_QUEUE] = null;
    if (pending) for (const [parent, text] of pending) appendInline(parent, text, options);
    for (const list of options[TIGHT_LISTS]) {
      for (const p of list.querySelectorAll(":scope > li > p, :scope > li > .byMDtaskContent > p")) {
        while (p.firstChild) p.before(p.firstChild);
        p.remove();
      }
    }
    options[TIGHT_LISTS] = [];
  }

  // ===== PUBLIC API =====
  const sourceURL = (input, options) => {
    if (options?.sourceType === "text") return;
    // Recognize whitespace-free HTTP(S) URLs and explicit paths. Excluding // and /* from the root-path case keeps source comments from triggering a fetch.
    if (typeof input === "string") return /^(?:https?:\/\/|\.{1,2}\/|\/(?![/*]))[^\s]+$/i.test(input) ? input : undefined;
    if (input && Object.hasOwn(input, "url") && typeof input.url === "string" && Object.keys(input).length === 1) return input.url.trim() || undefined;
  };
  /**
   * Decode a response as UTF-8 and enforce limitMiB on the bytes read.
   * Compressed or missing headers cannot establish the decoded body size.
   */
  const readSource = async (response, limitMiB) => {
    if (!response.ok) {
      response.body?.cancel().catch(() => {});
      throw new Error(`Unable to load source: HTTP ${response.status}.`);
    }
    if (!response.body) return "";
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let bytes = 0;
    let text = "";
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) return text + decoder.decode();
        bytes += value.byteLength;
        if (bytes > limitMiB * 1024 * 1024) {
          reader.cancel().catch(() => {});
          throw new RangeError(`Source exceeds ${limitMiB} MiB.`);
        }
        text += decoder.decode(value, { stream: true });
      }
    } finally {
      reader.releaseLock();
    }
  };
  const fetchSource = async (url, signal) => {
    const response = await fetch(url, { signal });
    return { text: await readSource(response, 32), url: response.url };
  };

  const sourceRequests = new WeakMap();

  /**
   * Main API.
   * Renders Markdown into an HTMLElement.
   * The Markdown source can be:
   * 1. A string.
   * 2. Another HTMLElement's textContent.
   * 3. The target element's own textContent
   *    when the second argument is omitted.
   *
   * @param {HTMLElement} element
   * @param {string|HTMLElement} [markdown]
   * @param {Object} [options]
   *
   * @param {string} [options.baseURL] - Absolute HTTP(S) document URL for links and images in supplied text.
   * @param {"gfm"|"commonmark"} [options.dialect="gfm"]
   * @param {boolean} [options.withLinks=true]
   * @param {boolean} [options.withImages=true]
   * @param {boolean} [options.withTables=true]
   * @param {string} [options.unorderedListStyle="auto"] - Native bullets by depth, disc, circle, square, none, star, diamond, arrow, check, tick or a single symbol.
   * @param {boolean} [options.withTasks=true]
   * @param {boolean} [options.withStrikethrough=true]
   * @param {boolean} [options.codeHighlighting=true] - Highlights fences when CODE.view is loaded.
   * @param {boolean} [options.showCodeLanguage=true] - Show the language declared on a code fence.
   * @param {boolean} [options.codeLineNumbers=false] - Adds non-copying line-number gutters to fences.
   * @param {boolean} [options.codeStatusBar=false] - Shows the language and line count above fences.
   * @param {boolean} [options.breaks=false]
   * @param {string} [options.headingIdPrefix=""] Prefix for this viewer's headings and matching fragment links.
   * @param {string|false} [options.linkTarget="_blank"]
   * @param {boolean} [options.toolbar=true] - Show the viewer header.
   * @param {boolean} [options.credits=true] - Show attribution in the header.
   * @param {"light"|"dark"} [options.theme] - Initial mode; overrides the container.
   * @param {string} [options.palette] - Named CSS palette for data-theme.
   * @param {number|string} [options.fontSize] - Number in rem or CSS size, bounded to 0.5rem through 3rem.
   * @param {boolean} [options.themeToggle=true] - Adds the theme toggle.
   * @param {boolean} [options.fontSizeControls=true] - Adds viewer-local text size controls.
   * @param {boolean} [options.copyButton=true] - Adds a clipboard copy button.
   * @param {"xs"|"small"|"regular"|"large"|"xl"} [options.controlsSize="regular"] - Sets the control size; invalid values use regular.
   * @param {boolean} [options.controlsCompact=true] - Places attribution beside the controls, wrapping as needed.
   * @param {"top"|"bottom"} [options.controlsPosition="top"] - Keeps the toolbar at the scroll area's top or bottom while the viewer is visible; invalid values use top.
   * @returns {{setOptions: Function}} Mounted viewer.
   * @throws {TypeError|RangeError}
   */
  function byMDviewer(element, markdown, options = {}) {
    if (!(element instanceof HTMLElement)) throw new TypeError("byMDviewer: element must be an HTMLElement.");
    const url = sourceURL(markdown, options);
    let source = url ? "" : markdown;
    // Pull Markdown from another element when supplied, otherwise use the target element's own text content.
    if (source instanceof HTMLElement) source = source.textContent;
    else if (source === undefined || source === null) source = element.textContent;
    if (typeof source !== "string") throw new TypeError("byMDviewer: markdown must be a string or HTMLElement.");
    const {
      withLinks = true,
      withImages = true,
      withTables = true,
      withTasks = true,
      withStrikethrough = true,
      codeHighlighting = true,
      showCodeLanguage = true,
      codeLineNumbers = false,
      codeStatusBar = false,
      breaks = false,
      toolbar = true,
      credits = true,
      themeToggle = true,
      fontSizeControls = true,
      copyButton = true,
      controlsCompact = true,
      animations = true,
      appearAnimation = false,
      ...otherOptions
    } = options ?? {};
    options = {
      dialect: "gfm",
      headingIdPrefix: "",
      linkTarget: "_blank",
      controlsSize: "regular",
      controlsPosition: "top",
      ...otherOptions,
      withLinks,
      withImages,
      withTables,
      withTasks,
      withStrikethrough,
      codeHighlighting,
      showCodeLanguage,
      codeLineNumbers,
      codeStatusBar,
      breaks,
      toolbar,
      credits,
      themeToggle,
      fontSizeControls,
      copyButton,
      controlsCompact,
      animations,
      appearAnimation,
      // Allocate slug ownership per render so duplicate headings never depend on another viewer's content.
      [HEADING_IDS]: Object.create(null)
    };
    if (typeof options.headingIdPrefix !== "string") throw new TypeError("headingIdPrefix must be a string.");
    const content = document.createElement("div");
    content.className = "byMDcontent";
    content.style.setProperty("--_md-bullet", bulletStyle(options.unorderedListStyle));
    let headingScroll;
    content.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest('a[href^="#"]');
      if (!link?.hash) return;
      let id;
      try {
        id = decodeURIComponent(link.hash.slice(1));
      } catch {
        return;
      }
      const heading = content.ownerDocument.getElementById(id);
      if (!heading?.classList.contains("byMDheading") || !content.contains(heading)) return;

      event.preventDefault();
      headingScroll?.abort();
      const toolbar = element.querySelector(":scope > .byVIEWtoolbar:first-child");
      content.style.setProperty("--_md-heading-inset", (toolbar?.getBoundingClientRect().height ?? 0) + "px");
      heading.dataset.byMdScroll = "";
      const positions = [];
      for (let parent = heading.parentElement; parent; parent = parent.parentElement) {
        if (parent.tagName === "DETAILS" && content.contains(parent)) parent.open = true;
        if (options.animations && (parent.scrollHeight > parent.clientHeight || parent.scrollWidth > parent.clientWidth)) {
          positions.push({ parent, left: parent.scrollLeft, top: parent.scrollTop });
        }
      }
      // Let the browser set the hash, focus and exact landing position, including in srcdoc.
      global.location.assign(global.location.href.split("#")[0] + link.hash);
      requestAnimationFrame(() => delete heading.dataset.byMdScroll);
      const moves = [];
      for (const { parent, left, top } of positions) {
        const dx = parent.scrollLeft - left,
          dy = parent.scrollTop - top;
        if (dx || dy) moves.push({ parent, left, top, dx, dy });
      }
      if (!moves.length) return;
      const scrollToProgress = (progress) => {
        for (const { parent, left, top, dx, dy } of moves) {
          parent.scrollTo({ left: left + dx * progress, top: top + dy * progress, behavior: "instant" });
        }
      };
      // Rewind before the first paint and ease to the measured destination independently of browser smooth-scroll settings.
      scrollToProgress(0);
      const interaction = new AbortController();
      headingScroll = interaction;
      const stop = () => interaction.abort();
      for (const type of ["wheel", "pointerdown", "keydown", "popstate", "pagehide"]) {
        global.addEventListener(type, stop, { capture: true, passive: true, signal: interaction.signal });
      }
      const start = performance.now();
      const step = (now) => {
        if (interaction.signal.aborted) return;
        if (!heading.isConnected || !heading.matches(":target")) return stop();
        const t = options.animations ? Math.min(1, Math.max(0, (now - start) / 320)) : 1;
        scrollToProgress(t * t * (3 - 2 * t));
        if (t < 1) requestAnimationFrame(step);
        else stop();
      };
      requestAnimationFrame(step);
    });
    applyContentAppearance(element, options, content);
    sourceRequests.get(element)?.abort();
    sourceRequests.delete(element);
    // Clear the target safely.
    element.textContent = "";
    element.classList.add(DOCUMENT_CLASS);
    const appear = syncMotion(element, options);
    // Paint opacity 0 before starting each requested fade.
    if (appear) element.classList.remove("byVIEWready");
    if (!element.classList.contains("byVIEWready")) {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          // A replaced render must not finish the new render's fade.
          if (content.parentNode === element) element.classList.add("byVIEWready");
        })
      );
    }
    let normalized = url ? undefined : normalize(source);
    element.appendChild(content);
    const renderContent = () => {
      content.replaceChildren();
      options[HEADING_IDS] = Object.create(null);
      parseBlocks(content, normalized, options);
      if (options[HTML_TAGS].size) balanceHTML(content, options[HTML_TAGS]);
      options[HTML_TAGS].clear();
      for (const heading of content.querySelectorAll(".byMDheading")) heading.id = options.headingIdPrefix + headingId(heading.textContent, options);
      // Resolve forward links after every heading has its final slug. Host-page anchors stay intact.
      if (options.headingIdPrefix) {
        for (const anchor of content.querySelectorAll('a[href^="#"]')) {
          let id = anchor.hash.slice(1);
          try {
            id = decodeURIComponent(id);
          } catch {
            continue;
          }
          if (Object.hasOwn(options[HEADING_IDS], id)) anchor.setAttribute("href", "#" + encodeURIComponent(options.headingIdPrefix + id));
        }
      }
    };
    let ready;
    if (url) {
      const request = new AbortController();
      sourceRequests.set(element, request);
      content.textContent = "Loading source...";
      ready = fetchSource(url, request.signal)
        .then(({ text, url: fetchedURL }) => {
          if (request.signal.aborted || content.parentNode !== element) return false;
          source = text;
          options[SOURCE_BASE] = fetchedURL;
          normalized = normalize(text);
          renderContent();
          updateControls.setCopyReady(true);
          return true;
        })
        .catch((error) => {
          if (!request.signal.aborted && content.parentNode === element) {
            content.setAttribute("role", "alert");
            content.textContent = error.message;
          }
          return false;
        })
        .finally(() => {
          if (sourceRequests.get(element) === request) sourceRequests.delete(element);
        });
    } else {
      renderContent();
      ready = Promise.resolve(true);
    }
    // Copy uses the caller's original source, preserving line endings that were normalized only for display.
    const updateControls = mountControls(element, content, options, (shiftPressed) => (shiftPressed ? source : getPlainText(element)), byMDviewer.VERSION);
    updateControls.setCopyReady(!url);
    return {
      ready,
      setOptions(changes) {
        if (content.parentNode !== element) return;
        if ("headingIdPrefix" in changes && typeof changes.headingIdPrefix !== "string") throw new TypeError("headingIdPrefix must be a string.");
        const bullet = "unorderedListStyle" in changes ? bulletStyle(changes.unorderedListStyle) : null;
        const redraw = [
          "baseURL",
          "dialect",
          "withLinks",
          "withImages",
          "withTables",
          "withTasks",
          "withStrikethrough",
          "codeHighlighting",
          "showCodeLanguage",
          "codeLineNumbers",
          "codeStatusBar",
          "breaks",
          "headingIdPrefix",
          "linkTarget"
        ].some((key) => key in changes && changes[key] !== options[key]);
        updateControls(options, changes);
        if (bullet !== null) content.style.setProperty("--_md-bullet", bullet);
        if (redraw && normalized !== undefined) renderContent();
      }
    };
  }
  /** Serialize the shared block and inline grammar without mounting raw markup or resolving URLs against the host. */
  byMDviewer.toHTML = (source, { dialect = "gfm", extensions = dialect === "gfm" } = {}) => {
    if (typeof source !== "string") throw new TypeError("byMDviewer.toHTML: source must be a string.");
    if (!byMDviewer.dialects.includes(dialect)) throw new TypeError("Unknown Markdown dialect.");
    const gfm = dialect === "gfm" && extensions;
    const raw = new Map();
    const root = document.createDocumentFragment();
    parseBlocks(root, normalize(source), { dialect, withLinks: true, withImages: true, withTables: gfm, withTasks: gfm, withAutolinks: gfm, withStrikethrough: gfm, [RAW_SOURCE]: raw });
    const escape = (value) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
    const attr = (name, value) => (value === null ? "" : " " + name + '="' + escape(value) + '"');
    const write = (node) => {
      if (raw.has(node)) {
        const source = raw.get(node);
        // GFM's tagfilter escapes the opening angle of these nine tags, including closing tags.
        if (!gfm) return source;
        const FILTERED = /<(\/?(?:title|textarea|style|xmp|iframe|noembed|noframes|script|plaintext))(?=[\t\n\f\r />])/gi;
        return source.replace(FILTERED, (match, name, offset) => (!offset || source.endsWith("\n") ? "&lt;" + name : match));
      }
      if (node.nodeType === Node.TEXT_NODE) return escape(node.data);
      const tag = node.localName;
      let body = "";
      for (const child of node.childNodes) {
        // A tight item can mix inline content and blocks, including a verbatim HTML block.
        if (tag === "li" && !body.endsWith("\n") && (raw.get(child)?.endsWith("\n") || child.matches?.("p,ol,ul,blockquote,pre,hr,h1,h2,h3,h4,h5,h6,table"))) body += "\n";
        body += write(child);
      }
      if (!tag) return body;
      const title = attr("title", node.getAttribute("title"));
      switch (tag) {
        case "a":
          return "<a" + attr("href", node.getAttribute("href")) + title + ">" + body + "</a>";
        case "img":
          return "<img" + attr("src", node.getAttribute("data-src")) + attr("alt", node.alt) + title + " />";
        case "input":
          return "<input" + (node.defaultChecked ? ' checked=""' : "") + ' disabled="" type="checkbox">';
        case "br":
          return "<br />";
        case "hr":
          return "<hr />\n";
        case "code":
          return "<code" + (node.dataset.language ? attr("class", "language-" + node.dataset.language) : "") + ">" + body + "</code>";
        case "td":
        case "th": {
          const align = Array.from(node.classList).find((name) => name.startsWith("byMDalign-"));
          return "<" + tag + attr("align", align ? align.slice(10) : null) + ">" + body + "</" + tag + ">\n";
        }
        case "li":
          return "<li>" + body + "</li>\n";
        case "ul":
        case "ol":
        case "blockquote":
        case "table":
        case "thead":
        case "tbody":
        case "tr":
          return "<" + tag + attr("start", node.getAttribute("start")) + ">\n" + body + "</" + tag + ">\n";
        default:
          return "<" + tag + ">" + body + "</" + tag + ">" + (PARAGRAPH_TAGS.includes(tag) ? "\n" : "");
      }
    };
    return write(root);
  };

  /**
   * Return inline tokens with UTF-16 source ranges without mounting a viewer.
   * @param {string} source At most 65,536 characters; this limit does not cap full-document rendering.
   * @param {Object} [options] Inline link, image, and strikethrough flags, enabled unless false.
   * @returns {Object[]} Tokens with source/body ranges and nested children where applicable.
   * @throws {TypeError|RangeError} Invalid source type or excessive length.
   */
  byMDviewer.parseInline = (source, options = {}) => {
    if (typeof source !== "string") throw new TypeError("byMDviewer.parseInline: source must be a string.");
    if (source.length > 65536) throw new RangeError("Inline parsing is limited to 65,536 characters; edit longer lines as source.");
    return inlineTokens(source, options);
  };
  /**
   * Classify one physical line for incremental editing without creating DOM.
   * @param {string} source Current source line.
   * @param {Object} [context] Previous scan result's state, or an empty object for a fresh document.
   * @param {string} [next] Next source line, used to recognize table headers.
   * @param {Object} [options] A dialect shared with the renderer and inline parser.
   * @returns {Object} Line type, source ranges, and state for the following line.
   * @throws {TypeError} A supplied line is not a string.
   */
  byMDviewer.scanLine = (source, context = {}, next = "", options = {}) => {
    if (typeof source !== "string" || typeof next !== "string") throw new TypeError("byMDviewer.scanLine: lines must be strings.");
    return scanLine(source, context, next, options);
  };
  // ===== EXPORT =====
  byMDviewer.dialects = Object.freeze(["gfm", "commonmark"]);
  global.byMDviewer = byMDviewer;
  byMDviewer.initialized = true;
})(typeof window !== "undefined" ? window : this);
