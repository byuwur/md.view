# MD.view

<!--
  File: README.md
  Desc: Introduces MD.view and documents its usage and setup.
  Deps: None.
  Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
-->

Render Markdown with GFM tables, task lists and fenced code.

The parser passes 652 CommonMark 0.31.2 and 677 GitHub Flavored Markdown 0.29-gfm examples. [Run the compatibility benchmark](https://md.byuwur.co/__tests__/commonmark.html).

[Live playground](https://md.byuwur.co/) · [HTML quick start](#quick-start) · [npm and frameworks](#npm-and-frameworks)

![MD.view preview](prev.jpg)

## Index

1. [Quick start](#quick-start)
2. [Try it](#try-it)
3. [Downloads](#downloads)
4. [API and options](#api-and-options)
5. [Themes](#themes)
6. [Checks and releases](#checks-and-releases)
7. [Related projects](#related-projects)
8. [License](#license)

## Quick start

### <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/html5/html5-original.svg" width="18" alt="" /> HTML

```html
<link href="https://cdn.jsdelivr.net/npm/@byuwur/md.view@latest/md.min.css" rel="stylesheet" />
<script src="https://cdn.jsdelivr.net/npm/@byuwur/md.view@latest/md.min.js" defer></script>

<div id="byMDrenderer" class="light" data-theme="github"></div>
<script>
  document.addEventListener("DOMContentLoaded", () => {
    const markdown = "# Release notes\n\n- [x] Run tests\n\n| Feature | Status |\n| --- | --- |\n| Preview | Ready |\n\n~~~js\nconst ready = true;\n~~~";
    byMDviewer(document.getElementById("byMDrenderer"), markdown, { codeHighlighting: false });
  });
</script>
```

The CDN loads the latest npm releases. CODE.view adds highlighting for fenced code. Load it before the viewer when you need highlighted output.

### Offline use and Content Security Policy

The renderer loads no remote scripts, fonts, or styles. Code highlighting is optional: host `code.js` and `code.css` locally and load them before rendering; otherwise fences remain plain text. Markdown images need local URLs for offline display. Local library files work without a CDN, including in a `file://` host. Host optional `md.themes.css` locally for extra palettes. The online playground and exported CDN starter still require internet access; a local starter requires all referenced files beside it. Playground fetches and clipboard permissions remain subject to browser restrictions.

Allow the script and style origins in your CSP. Authorize inline initialization and custom theme CSS separately, or move them into local files. The controls use static HTML templates and do not support enforced Trusted Types. Allow Markdown image origins in `img-src`.

### npm and frameworks

Use plain JavaScript, a web component or an adapter for React, Vue, Svelte, Angular or Solid.

```sh
npm install @byuwur/md.view@latest
```

The examples import the base stylesheet. Add `@byuwur/md.view/themes.css` for optional palettes. The package uses modern ES modules with top-level await. Mount it on the client. The browser uses the first loaded copy of this library's classic global.

| Entry                                 | Verified consumer versions                                               |
| ------------------------------------- | ------------------------------------------------------------------------ |
| Vanilla JS and native custom elements | Modern browsers with ES modules and top-level await. No framework peer.  |
| React                                 | 16.8.0 through 19.x (hooks)                                              |
| Vue                                   | 2.7.16, or 3.0.3 through 3.x (component instance exposure)               |
| Svelte                                | 5.59.0 through 5.x (component source and compiled client/server entries) |
| Solid                                 | 1.5.0 through 1.x (typed package exports)                                |
| Angular core                          | 21.2.26 through 22.x (partially compiled with Angular 21.2.26)           |

Optional peers use minimum versions only. Check the table for Vue 3 compatibility. Solid 2.0.5 lacks the required exports. TypeScript consumers need a resolver that understands package exports and `.d.mts`. The early React, Vue and Solid boundaries were checked with TypeScript 4.7.4 and NodeNext resolution. Preact/compat, Next.js, Nuxt, SvelteKit and Astro are application recipes.

MD.view renders fenced code on its own. Load CODE.view and its stylesheet before rendering to add syntax highlighting.

For code highlighting, install and import `@byuwur/code.view` in the browser before mounting Markdown.

<details>
<summary><img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/javascript/javascript-original.svg" width="18" alt="" /> Vanilla JS</summary>

`src/main.js`

```javascript
import { createInstance } from "@byuwur/md.view";
import "@byuwur/md.view/style.css";

const host = document.createElement("div");
document.body.append(host);
const view = createInstance(host, "# Example");
await view.ready;
// Call view.update(value, options) for changes and view.destroy() on unmount.
```

</details>

<details>
<summary><img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/react/react-original.svg" width="18" alt="" /> React</summary>

`src/App.jsx`

```jsx
import React from "react";
import MDview from "@byuwur/md.view/react";
import "@byuwur/md.view/style.css";

export default function App() {
  const value = "# Example";
  return <MDview value={value} />;
}
```

</details>

<details>
<summary><img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/angular/angular-original.svg" width="18" alt="" /> Angular</summary>

`src/main.ts`

```typescript
import { Component } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import MDview from "@byuwur/md.view/angular";
import "@byuwur/md.view/style.css";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [MDview],
  template: '<MDview [value]="value" />'
})
class App {
  value = "# Example";
}

bootstrapApplication(App).catch(console.error);
```

</details>

<details>
<summary><img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/vuejs/vuejs-original.svg" width="18" alt="" /> Vue</summary>

`src/App.vue`

```vue
<script setup>
import MDview from "@byuwur/md.view/vue";
import "@byuwur/md.view/style.css";

const value = "# Example";
</script>

<template>
  <MDview :value="value" />
</template>
```

</details>

<details>
<summary><img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/svelte/svelte-original.svg" width="18" alt="" /> Svelte</summary>

`src/App.svelte`

```svelte
<script>
  import MDview from "@byuwur/md.view/svelte";
  import "@byuwur/md.view/style.css";

  const value = "# Example";
</script>

<MDview {value} />
```

</details>

<details>
<summary><img src="https://github.com/solidjs.png?size=48" width="18" alt="" /> Solid</summary>

`src/App.jsx`

```jsx
import MDview from "@byuwur/md.view/solid";
import "@byuwur/md.view/style.css";

export default function App() {
  const value = "# Example";
  return <MDview value={value} />;
}
```

</details>

<details>
<summary><img src="https://cdn.jsdelivr.net/gh/preactjs/preact-www@latest/src/assets/app-icon.png" width="18" alt="" /> Preact</summary>

Use a Preact project with `@preact/preset-vite`, which aliases React to `preact/compat`.

`src/app.jsx`

```jsx
import React from "react";
import MDview from "@byuwur/md.view/react";
import "@byuwur/md.view/style.css";

export function App() {
  const value = "# Example";
  return <MDview value={value} />;
}

export default App;
```

</details>

<details>
<summary><img src="https://assets.vercel.com/image/upload/v1662130559/nextjs/Icon_dark_background.png" width="18" alt="" /> Next.js</summary>

`app/page.jsx`

```jsx
"use client";

import React from "react";
import MDview from "@byuwur/md.view/react";
import "@byuwur/md.view/style.css";

export default function App() {
  const value = "# Example";
  return <MDview value={value} />;
}
```

</details>

<details>
<summary><img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/nuxtjs/nuxtjs-original.svg" width="18" alt="" /> Nuxt</summary>

`app/app.vue`

```vue
<script setup>
import MDview from "@byuwur/md.view/vue";
import "@byuwur/md.view/style.css";

const value = "# Example";
</script>

<template>
  <MDview :value="value" />
</template>
```

</details>

<details>
<summary><img src="https://cdn.jsdelivr.net/gh/sveltejs/svelte.dev@latest/apps/svelte.dev/static/favicon.png" width="18" alt="" /> SvelteKit</summary>

`src/routes/+page.svelte`

```svelte
<script>
  import MDview from "@byuwur/md.view/svelte";
  import "@byuwur/md.view/style.css";

  const value = "# Example";
</script>

<MDview {value} />
```

</details>

<details>
<summary><img src="https://github.com/withastro.png?size=48" width="18" alt="" /> Astro</summary>

`src/pages/index.astro`

```astro
---
import { MDview } from "@byuwur/md.view/element";
import "@byuwur/md.view/style.css";
---

<MDview value={"# Example"} />
<script>
  import { defineElement } from "@byuwur/md.view/element";
  defineElement();
</script>
```

</details>

<details>
<summary><img src="https://cdn.jsdelivr.net/gh/webcomponents/webcomponents-icons@latest/logo/logo_48x48.png" width="18" alt="" /> Web Components</summary>

The native HTML tag is `<by-md-view>`. `defineElement()` registers it and returns its constructor.

`src/main.js`

```javascript
import { defineElement } from "@byuwur/md.view/element";
import "@byuwur/md.view/style.css";

const MDview = defineElement();
const element = new MDview();
element.value = "# Example";
document.body.append(element);
```

</details>

## Try it

[Playground](https://md.byuwur.co/)

The library contains no tracking. The [privacy policy](https://byuwur.co/privacy/dotview) and [cookie policy](https://byuwur.co/cookies/dotview) apply only to the hosted landing page and playground.

Open [index.html](index.html) locally. Its host assets use the network. Exported starters use the default settings.

## Downloads

[ZIP](https://github.com/byuwur/md.view/releases/latest/download/md.view.zip) · [Minified ZIP](https://github.com/byuwur/md.view/releases/latest/download/md.view.minified.zip)

## API and options

The second argument also accepts an `HTMLElement` whose text contains Markdown:

```javascript
const target = document.getElementById("byMDrenderer");
byMDviewer(target, document.getElementById("markdownSource"));
```

Use `byMDviewer(target)` instead when the target itself contains Markdown.

A source string beginning with `https://`, `http://`, `/`, `./`, or `../` and containing no whitespace loads a file. Use `{ url: "example.md" }` for a bare filename. To display a URL string literally, pass `{ sourceType: "text" }` in the options.

```javascript
const viewer = byMDviewer(target, "./example.md");
await viewer.ready;
```

Inline Markdown resolves relative links and images against the host page. Set `baseURL` to an absolute HTTP(S) document URL to render text loaded by your application. Fetched Markdown resolves them against the file's final URL, including after redirects. Fragment links stay on the viewer page. Cross-origin files require CORS. A failed or superseded load resolves `ready` to `false`. Remote files are limited to 32 MiB each.

`byMDviewer(target, markdown?, options?)` renders inline Markdown synchronously and returns a controller with `ready` and `setOptions(changes)`. Invalid targets or source types throw `TypeError`. To replace the document, call the viewer again with the new Markdown source.

### Options

Pass options as the third argument, such as `byMDviewer(target, markdown, { breaks: true })`.

| Option              | Default             | Meaning                                                                                                                             |
| ------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `dialect`           | `"gfm"`             | Use `"commonmark"` for core syntax or `"gfm"` to also enable GitHub Flavored Markdown extensions.                                   |
| `withLinks`         | `true`              | Render links, autolinks, bare URLs, and email addresses.                                                                            |
| `withImages`        | `true`              | Render supported images.                                                                                                            |
| `withTables`        | `true`              | Render GFM-style tables.                                                                                                            |
| `unorderedListStyle` | `"auto"`           | Choose bullets for all unordered lists in this viewer. Numbering and task checkboxes stay unchanged.                                |
| `withTasks`         | `true`              | Render task checkboxes.                                                                                                             |
| `withStrikethrough` | `true`              | Render `~~strikethrough~~`.                                                                                                         |
| `codeHighlighting`  | `true`              | Highlight fenced code when CODE.view is loaded; `false` keeps plain code.                                                           |
| `codeLineNumbers`   | `false`             | Show a framed code block with a line-number gutter.                                                                                 |
| `showCodeLanguage`  | `true`              | Display the first word of a labeled code fence above its code. Also controls the language in the optional status row.               |
| `codeStatusBar`     | `false`             | Show a framed code block with its language and line count.                                                                          |
| `breaks`            | `false`             | Convert paragraph line breaks to `<br>`.                                                                                            |
| `headingIdPrefix`   | `""`                | Prefix for heading IDs and matching local Markdown links. Use a different prefix for each document sharing a page.                  |
| `linkTarget`        | `"_blank"`          | Link target; `false` omits it. Same-document anchors stay in this tab.                                                              |
| `animations`        | `true`              | Animate controls, disclosures and theme switches. Overrides the system motion preference.                                           |
| `appearAnimation`   | `false`             | Fade the viewer in on each render when `animations` is enabled. Initial rendering remains immediate by default.                     |
| `toolbar`           | `true`              | Show the viewer header; secondary tools are configured separately.                                                                  |
| `credits`           | `true`              | Show attribution in the header.                                                                                                     |
| `theme`             | Container           | Initial `"light"` or `"dark"` mode class.                                                                                           |
| `palette`           | Container or GitHub | Initial `data-theme` palette, including custom CSS names.                                                                           |
| `fontSize`          | Container           | Number in rem or a CSS size such as `"1.25em"` or `"20px"`; bounded to `0.5rem`-`3rem`.                                             |
| `themeToggle`       | `true`              | Show the theme toggle.                                                                                                              |
| `fontSizeControls`  | `true`              | Show text-size controls.                                                                                                            |
| `copyButton`        | `true`              | Show Copy: click for rendered plain text; Shift+click for original Markdown.                                                        |
| `controlsSize`      | `"regular"`         | `"xs"` (0.5rem), `"small"` (0.7rem), `"regular"` (0.875rem), `"large"` (1rem), or `"xl"` (1.25rem); invalid values use `"regular"`. |
| `controlsCompact`   | `true`              | Keep credits beside controls; `false` stacks them. Wraps as needed.                                                                 |
| `controlsPosition`  | `"top"`             | Sticky `"top"` or `"bottom"` toolbar; invalid values use `"top"`.                                                                   |

Plain-text copying preserves paragraph and code line breaks, excluding controls and credits. While the header's **Copy** button is hovered or focused, holding Shift changes its label to **Copy MD**. Shift+click copies the original Markdown. Copy requires clipboard permission in a secure context.

Read the library version with `byMDviewer.VERSION`.

Controls stick to the selected edge of the page or nearest scrolling container.

The playground disables header-only settings while Viewer header is off, preserving their values. Appearing animation is disabled while Animations is off.

Use `toolbar: false` to hide the header, or disable `credits`, `themeToggle`, `fontSizeControls`, and `copyButton` individually.

Controls use monospace by default; override `--by-view-controls-font` to change it.

Use `viewer.setOptions({ unorderedListStyle: "check" })` to change bullets without rebuilding the document. Choose `"star"` (✦), `"diamond"` (❖), `"arrow"` (➢) or `"check"` (✓). The aliases `"tick"` and `"checkmark"` also give ✓. For ❖ and ➢, you can also use `"cross diamond"` and `"pointing arrow"` with spaces or hyphens.

Use `"disc"`, `"circle"`, `"square"`, `"none"` or a single Unicode symbol or punctuation mark for other styles. Use `"auto"` to restore the browser's nested markers.

### Supported Markdown

Both modes support ATX and Setext headings, thematic breaks, nested quotes and lists, indented and fenced code, code spans, emphasis, links and images (including reference definitions), escapes, character references, and hard and soft line breaks. A leading tab can start an indented code block. Tabs inside a paragraph stay in the text.

The default adds aligned GFM tables, read-only task checkboxes, strikethrough, and bare URL and email links. Both modes use the viewer's README HTML and URL rules below. The compatibility runner compares serialized parser output with each published example.

Rendering normalizes CR/LF/CRLF and removes a leading BOM; Shift+Copy retains the original Markdown. Full-document rendering is synchronous and has no document-size limit. Bound large documents in the calling application; the inline parser's limit below does not cap the renderer.

#### Images

Images without size metadata keep their existing dimensions and responsive `max-width: 100%`. Append an optional size comment immediately after an inline image, on the same line:

```markdown
![A logo](logo.png "Original title")
```

Presets are `xs` (96px), `small` (160px), `regular` (320px), `large` (480px), and `xl` (720px). `original` uses the image's natural width. All preserve aspect ratio and shrink to fit the document. Default sizing has no comment; unknown values are ignored. Alt text, URL, and title retain their normal meanings. Code spans and fenced code keep the metadata literal.

The image remains standard Markdown. Other engines supporting HTML comments render it normally and ignore the size hint; engines that escape raw HTML may display the comment. The selected size is specific to renderers supporting this extension.

#### Code blocks

For syntax highlighting, load [CODE.view](https://github.com/byuwur/code.view)'s CSS and JavaScript before rendering Markdown:

```html
<link href="https://cdn.jsdelivr.net/npm/@byuwur/code.view@latest/code.min.css" rel="stylesheet" />
<script src="https://cdn.jsdelivr.net/npm/@byuwur/code.view@latest/code.min.js" defer></script>
```

Keep the Markdown files too. For offline use, save all four files beside your HTML and use local paths.

Label fences with `js`, `javascript`, or another language supported by the code viewer; aliases work too. Blocks inherit the document's palette, mode, and text size, including High Contrast. Custom palettes can override `--by-code-comment`, `--by-code-keyword`, `--by-code-string`, `--by-code-number`, `--by-code-property`, and `--by-code-tag` on `.byMDdocument`.

Labeled fences show the author's language identifier even without CODE.view. Omit the language for an unlabeled block, or use `setOptions({ showCodeLanguage: false })` to hide language labels. Code copying preserves the source. Inline code stays plain. Unknown languages stay uncolored; missing libraries or highlighting limits/errors leave the original code readable. No assets are fetched by the renderer. Loading the library later takes effect on the next render. Set `codeHighlighting: false` to opt out.

Set `codeLineNumbers: true` and `codeStatusBar: true` for the code viewer's compact frame, gutter, and status row. Both are off by default and can be switched independently. They also work with `codeHighlighting: false` for uncolored source. These options use the code viewer's fragment API, without mounting a nested viewer; copy excludes the presentation labels.

```javascript
byMDviewer(document.getElementById("document"), markdown, {
  codeLineNumbers: true,
  codeStatusBar: true
});
```

If highlighting or code-block details are enabled but the library is missing, the first fence logs a console warning with the CODE.view landing link, once per render.

The quick start sets `codeHighlighting: false` for standalone use. Remove that option after adding both CODE.view files. Exported starters also work standalone.

#### Heading anchors

`## Installation` gets `installation`; repeated headings get suffixes such as `example-1`. Nested headings also receive IDs. Link with `[Installation](#installation)`. With `{ headingIdPrefix: "guide-" }`, both the heading and its local link use `guide-installation`. Links to other page anchors keep their original targets.

Heading links scroll smoothly when `animations` is on and jump immediately when it is off. The heading lands below the top toolbar, including when its controls wrap.

#### Links and raw HTML

Links accept relative paths, anchors, and `http`, `https`, `ftp`, `ftps`, `mailto`, `tel`, or `xmpp`. Links/images reject executable schemes including `javascript:` and `data:`.

The viewer supports native collapsible sections. Put `<details>` (or `<details open>`) and `</details>` on their own lines. An optional first `<summary>…</summary>` line supplies the label. Both the label and body support Markdown, including fenced code in the body. Sections can nest.

Use `<br>` for an inline break or `<img>` for a sized image, including an icon in a heading or summary. Images accept `src`, `alt`, `title`, and integer pixel `width` and `height`. They follow the same URL and `withImages` rules as Markdown images. Links written as `<a>` accept `href` and `title`. Inline formatting supports `kbd`, `sub`, `sup`, `b`, `strong`, `i`, `em`, `ins`, `del`, `s`, `mark`, and `code`. Common block elements include `p`, `div`, `blockquote`, `pre`, `table`, `thead`, `tbody`, `tr`, `th`, and `td`. Use `align="left"`, `"center"`, or `"right"` on `p`, `div`, `th`, or `td`. A raw `pre` also accepts `language`. Unsupported opening tags appear as text. HTML inside code stays literal. Comments and document markers such as `[//]: # "OPTIONAL:SECTION"` are hidden except inside code.

#### HTML output

`byMDviewer.toHTML(markdown, { dialect: "commonmark" })` returns an HTML string in a browser without mounting a viewer. The default dialect is `"gfm"`. This output preserves raw HTML and link schemes from the source. Use the mounted viewer to display untrusted Markdown with the README element and URL rules above. The native disclosure, image-size comment and code-label presentation belong to the mounted viewer.

#### Source ranges for editing

`byMDviewer.parseInline(source, options = {})` exposes the renderer's inline tokens without mounting a viewer or changing the source. Token types are `text`, `escape`, `entity`, `code`, `image`, `link`, `strong`, `em`, `strongEm`, and `del`. Every token has `from` and `to`; formatted tokens also provide `bodyFrom`, `bodyTo`, and nested `children` where applicable. Ranges are half-open UTF-16 indexes into the supplied string, matching JavaScript slicing and DOM selections. `withLinks`, `withImages`, and `withStrikethrough` default to `true`, with the renderer's URL checks.

An image with recognized size metadata also has `size` (the preset name) and `sizeFrom` (the comment's starting offset); its `to` includes that comment. Images without metadata retain their existing token shape. `scanLine()` keeps lines with attached image-size metadata visually editable; unrelated comments still use its source fallback.

Non-string source throws `TypeError`; more than 65,536 characters throws `RangeError`. Inline nesting beyond 32 levels stays literal, in both parsing and rendering.

```javascript
const tokens = byMDviewer.parseInline("A **small** document.");
// The strong token covers [2, 11), with its body at [4, 9).
```

`byMDviewer.scanLine(line, context = {}, nextLine = "", options = {})` classifies an editing line and returns `type`, `bodyFrom`, `bodyTo`, and `state`. Pass the preceding result's `state` as `context`; `nextLine` enables table-header detection. Pass `{ dialect: "commonmark" }` as the fourth argument to scan with core list and paragraph rules. Fences carry their marker and length; tables expose trimmed cell ranges. Complex nested constructs return `source` so an editor can preserve them literally. This lightweight scanner supports incremental editing; use `byMDviewer()` for complete document rendering.

```javascript
const opening = byMDviewer.scanLine("~~~js");
const code = byMDviewer.scanLine("const answer = 42;", opening.state);
const closing = byMDviewer.scanLine("~~~", code.state);
// Types: fenceOpen, code, fenceClose. closing.state.fence is null.
```

Both line arguments must be strings or `scanLine()` throws `TypeError`. Omit `context` for the first line; otherwise use a preceding scanner result's `state`. Scanning creates no DOM and does not parse the whole document.

[MD.edit](https://github.com/byuwur/md.edit) uses these APIs to keep Markdown as its source of truth and this viewer for exact, read-only Preview.

## Themes

Use `theme` for light or dark mode and `palette` for the color scheme. GitHub is the default palette. Monokai, Solarized and High Contrast are also built in. Load [md.themes.css](md.themes.css) after the base stylesheet for the other palettes.

Options override container settings. Omit an option or pass `null` to keep its current value. Call `setOptions(changes)` on the returned viewer to apply settings immediately. Presentation changes preserve the displayed document. The text controls resize content in `0.125rem` steps. Content padding stays fixed. The document frame and toolbar keep their size. Reset restores the configured or inherited size. Numeric `fontSize` uses rem. CSS sizes such as `20px` also work within the `0.5rem` to `3rem` range. Invalid appearance values throw `RangeError` before replacing the document.

```html
<div id="viewer" class="dark" data-theme="github"></div>
```

Use **Copy CSS** in the playground to export appearance settings. Set `--by-view-document-bg` for the outer background and `--by-view-container-bg` for panels and controls. Define custom palette variables on the component's mode class and `[data-theme]` selector. For example:

```css
.byMDdocument.dark[data-theme="my-ocean"] {
  --by-view-bg: #102a43;
  --by-view-text: #f0f6fc;
}
```

### Palette names

`github`, `monokai`, `solarized`, `high-contrast`, `dracula`, `darcula`, `nord`, `catppuccin`, `catppuccin-frappe`, `catppuccin-macchiato`, `rose-pine`, `rose-pine-moon`, `gruvbox`, `gruvbox-material`, `tokyo-night`, `tokyo-storm`, `tokyo-moon`, `one`, `material`, `material-ocean`, `night-owl`, `synthwave`, `ayu`, `everforest`, `kanagawa`, `selenized`, `vscode`, `monokai-dimmed`, `discord`, `slack`, `bonyur`, `sakura`, `bubblegum`, `candy`, `rose-gold`, `lavender`, `cyberpunk`, `sunset`, `volcano`, `amber`, `terminal`, `paper`, `ink`, `ocean`, `forest`, `mint`, `ice`, `sepia`.

High Contrast text colors target at least [7:1 contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html), with [3:1 contrast for control boundaries and focus cues](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html). Check contrast again when you override colors.

Legacy integrations can use `#byVIEWtheme` or a detected `md.light.css` / `md.dark.css` link. The toggle keeps its path, query, and hash and updates viewers sharing the link. Explicit container themes stay independent. Separate theme files are no longer shipped; retain your hosted legacy files to use this alternative.

## Checks and releases

The [compatibility runner](__tests__/commonmark.html) and automated browser tests compare exact serialized HTML against all 652 CommonMark and 677 GFM examples. The GFM core sections use the published core grammar (`extensions: false`), and its extension sections exercise GFM with extensions enabled. Expand an example to see the source, expected HTML, parser output, and the live README viewer. The HTTP playground and automated tests use local fixtures. Opening the HTML file directly fetches the published corpora.

The test fixtures adapt John MacFarlane's [CommonMark 0.31.2 examples](https://spec.commonmark.org/0.31.2/) and GitHub's [0.29-gfm examples](https://github.github.com/gfm/) under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). They contain the example number, section, Markdown, and expected HTML, with the GFM page's visible tab markers restored to tabs.

Use Node.js 24 LTS and run these commands from the repository root. For playground checks, check out the companion repositories beside this repository using the tags in [the rendering workflow](.github/workflows/rendering.yml).

```sh
npm ci
npx playwright install chromium
npm run test:core
node .github/scripts/build.mjs --tag v0.0.0-local
npm run release:test
```

[CI](.github/workflows/rendering.yml) runs Chromium, Firefox and WebKit by default. Manual runs can target one browser.

The [release workflow](.github/workflows/release.yml) tests the regular and minified ZIPs. Both contain the runtime files, README and license. The build manifest records the version and source commit. The local build writes `dist/assets/` and `dist/RELEASE_NOTES.md`. Use `--offline` for local minification. Publish by pushing a version tag matching the library's `VERSION` (for example, `v2` for version 2).

Run `npm run verify:package` to pack, install and check this package in a fresh consumer. It prints the tested tarball path and SHA-512. For the first public npm release, verify that the tag and its commit on `main` both passed the release checks before running `npm publish <verified-tarball-path> --access public --ignore-scripts`. For subsequent releases, configure the npm trusted publisher for this repository, workflow `release.yml`, environment `npm`. A matching tag waits for the same commit to pass the release workflow on `main` before publishing the GitHub release and then the verified npm tarball. To retry an unpublished npm version, dispatch the workflow on that tag. The retry requires the same passing checks and a published GitHub release for that commit.

## Related projects

[CODE.view](https://github.com/byuwur/code.view) · [CSV.view](https://github.com/byuwur/csv.view) · [DIFF.view](https://github.com/byuwur/diff.view) · [JSON.view](https://github.com/byuwur/json.view) · [LOG.view](https://github.com/byuwur/log.view) · [MD.edit](https://github.com/byuwur/md.edit) · [XML.view](https://github.com/byuwur/xml.view) · [YAML.view](https://github.com/byuwur/yaml.view)

## License

[MIT](LICENSE.md) (c) Andrés Trujillo [Mateus] @byUwUr
