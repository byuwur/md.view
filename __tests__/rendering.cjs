/*
 * File: __tests__/rendering.cjs
 * Desc: Bounded, offline checks for the public MD renderer contract.
 * Deps: node:assert/strict, node:fs, node:path, node:url, node:test, playwright.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const test = require("node:test");
const { chromium, firefox, webkit } = require("playwright");
const engine = process.env.BROWSER_ENGINE || "chromium";
assert.ok(["chromium", "firefox", "webkit"].includes(engine), "Unsupported BROWSER_ENGINE");

test("MD library", { timeout: 30000 }, async (t) => {
  const browser = await { chromium, firefox, webkit }[engine].launch({
    timeout: 10000,
    ...(engine === "chromium" ? { channel: process.env.BROWSER_CHANNEL, executablePath: process.env.CHROMIUM_EXECUTABLE_PATH } : {})
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // Load authored files directly; CDN availability is not part of this contract.
  await page.route("**/*", (route) => route.abort());
  // ===== BROWSER FIXTURE =====
  await page.setContent(/* HTML */ `
    <!doctype html>
    <meta charset="UTF-8" />
    <div id="viewer"></div>
  `);
  await page.addStyleTag({ path: path.join(__dirname, "../md.css") });
  await page.addScriptTag({ path: path.join(__dirname, "../md.js") });
  await page.evaluate(() => {
    window.root = document.getElementById("viewer");
  });

  // ===== RENDERING BEHAVIOR =====
  await t.test("renders headings, lists, emphasis, and fenced source", async () => {
    const source = "# Core\n\n**strong**\n\n- first\n- second\n\n```js\nconst n = 1;\n```";
    await page.evaluate((source) => byMDviewer(root, source, { animations: false }), source);
    assert.equal(await page.locator(".byMDcontent h1").textContent(), "Core");
    assert.equal(await page.locator(".byMDcontent strong").textContent(), "strong");
    assert.equal(await page.locator(".byMDcontent li").count(), 2);
    assert.match(await page.locator(".byMDcontent pre").textContent(), /const n = 1;/);
  });

  await t.test("list markers survive host resets and change only in the selected viewer", async (t) => {
    const reset = await page.addStyleTag({ content: "ul, ol, li { list-style: none; padding: 0 } li { display: block }" });
    t.after(() => reset.evaluate((node) => node.remove()));
    const result = await page.evaluate(() => {
      const other = document.body.appendChild(document.createElement("div"));
      byMDviewer(other, "- independent", { unorderedListStyle: "square" });
      const view = byMDviewer(root, "- first\n  - nested\n- [x] done\n\n4. fourth");
      const first = root.querySelector("li");
      const markers = () => [...root.querySelectorAll("li")].map((item) => getComputedStyle(item).listStyleType);
      const initial = markers();
      view.setOptions({ unorderedListStyle: "check" });
      const checks = markers();
      view.setOptions({ unorderedListStyle: "none" });
      const hidden = markers();
      view.setOptions({ unorderedListStyle: "auto" });
      const independent = getComputedStyle(other.querySelector("li")).listStyleType;
      other.remove();
      return {
        initial, checks, hidden, restored: markers(), independent,
        same: first === root.querySelector("li"),
        display: getComputedStyle(first).display,
        start: root.querySelector("ol").start
      };
    });
    assert.deepEqual(result.initial, ["disc", "circle", "none", "decimal"]);
    assert.match(result.checks[0], /✓/);
    assert.equal(result.checks[1], result.checks[0]);
    assert.deepEqual(result.checks.slice(2), ["none", "decimal"]);
    assert.deepEqual(result.hidden, ["none", "none", "none", "decimal"]);
    assert.deepEqual(result.restored, result.initial);
    assert.equal(result.independent, "square");
    assert.equal(result.same, true);
    assert.equal(result.display, "list-item");
    assert.equal(result.start, 4);
    await assert.rejects(page.evaluate(() => byMDviewer(root, "invalid", { unorderedListStyle: "url(bullet)" })), /unorderedListStyle/);
    assert.equal(await page.locator(".byMDtaskCheckbox").isChecked(), true);
  });

  await t.test("named bullets and their aliases render like literal symbols", async () => {
    const names = { star: "✦", diamond: "❖", "cross diamond": "❖", "cross-diamond": "❖", arrow: "➢", "pointing arrow": "➢", "pointing-arrow": "➢", check: "✓", tick: "✓", checkmark: "✓" };
    const styles = await page.evaluate((names) => {
      const view = byMDviewer(root, "- item", { unorderedListStyle: "tick" });
      const marker = () => getComputedStyle(root.querySelector("li")).listStyleType;
      const initial = marker();
      const rendered = {};
      for (const unorderedListStyle of [...Object.keys(names), ...Object.values(names), "★"]) {
        view.setOptions({ unorderedListStyle });
        rendered[unorderedListStyle] = marker();
      }
      return { initial, rendered };
    }, names);
    assert.match(styles.initial, /✓/);
    for (const [name, symbol] of Object.entries(names)) assert.equal(styles.rendered[name], styles.rendered[symbol], name);
    assert.match(styles.rendered["★"], /★/);
  });

  await t.test("code language labels follow the fence and can be switched independently of highlighting", async () => {
    const source = ["```JavaScript extra", "run();", "```", "", "~~~~custom-lang", "two", "~~~~", "", "```", "three", "```", "", "    four"].join("\n");
    const result = await page.evaluate((source) => {
      const api = byMDviewer(root, source, { codeHighlighting: false });
      const labels = () => Array.from(root.querySelectorAll("pre.byMDshowLanguage"), (pre) => pre.getAttribute("aria-label"));
      const initial = labels();
      const painted = getComputedStyle(root.querySelector("pre code"), "::before").content;
      api.setOptions({ showCodeLanguage: false });
      const hidden = labels();
      api.setOptions({ showCodeLanguage: true });
      return [initial, painted, hidden, labels(), root.querySelector("pre").textContent];
    }, source);
    assert.deepEqual(result[0], ["JavaScript", "custom-lang"]);
    assert.ok(result[1] && !["none", "normal"].includes(result[1]));
    assert.deepEqual(result.slice(2), [[], ["JavaScript", "custom-lang"], "run();\n"]);
  });

  await t.test("prefixed documents keep their own heading links and preserve host links", async () => {
    const anchors = await page.evaluate(() => {
      const markdown = "[First](#install) [Again](#install-1) [Host](#contact)\n\n## Install\n\n## Install";
      const other = document.body.appendChild(document.createElement("section"));
      byMDviewer(other, markdown);
      byMDviewer(root, markdown, { headingIdPrefix: "guide-" });
      const ids = [...root.querySelectorAll("h2")].map((heading) => heading.id);
      const links = [...root.querySelectorAll(".byMDlink")].map((link) => link.getAttribute("href"));
      const original = other.querySelector("h2").id;
      other.remove();
      return { ids, links, original };
    });
    assert.deepEqual(anchors, {
      ids: ["guide-install", "guide-install-1"],
      links: ["#guide-install", "#guide-install-1", "#contact"],
      original: "install"
    });
  });

  await t.test("heading links clear live controls and reveal nested sections in a scrolling embed", async (t) => {
    const page = await browser.newPage({ reducedMotion: "no-preference" });
    t.after(() => page.close());
    page.setDefaultTimeout(5000);
    await page.route("https://guide.test/", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><main></main>" }));
    await page.goto("https://guide.test/");
    await page.addStyleTag({ path: path.join(__dirname, "../md.css") });
    await page.addScriptTag({ path: path.join(__dirname, "../md.js") });
    await page.evaluate(() => {
      const box = document.createElement("section");
      box.id = "anchor-box";
      box.style.cssText = "width: 260px; height: 320px; overflow: auto";
      document.body.prepend(box);
      const host = box.appendChild(document.createElement("div"));
      const paragraphs = "Paragraph.\n\n".repeat(30);
      const source = "[Jump](#caf%C3%A9)\n\n" + paragraphs + "<details>\n<summary>Outer</summary>\n\n<details>\n<summary>Inner</summary>\n\n## Café\n\n</details>\n\n</details>\n\n" + paragraphs;
      window.anchorViewer = byMDviewer(host, source, { headingIdPrefix: "guide-" });
      box.addEventListener(
        "click",
        () => {
          window.headingPositions = [box.scrollTop];
        },
        true
      );
      box.addEventListener("scroll", () => window.headingPositions?.push(box.scrollTop));
    });
    const jump = page.locator("#anchor-box .byMDlink");
    const checkLanding = async (animated) => {
      await page.locator("#anchor-box").evaluate((box) => box.scrollTo({ top: 0, behavior: "instant" }));
      await jump.press("Enter");
      await page.waitForFunction(() => {
        const box = document.getElementById("anchor-box");
        const target = box.querySelector(".byMDheading:target");
        const toolbar = box.querySelector(".byVIEWtoolbar:first-child");
        const expected = box.getBoundingClientRect().top + (toolbar?.getBoundingClientRect().height ?? 0);
        return target && box.scrollTop > 0 && Math.abs(target.getBoundingClientRect().top - expected) < 2;
      });
      const movedInSteps = await page.locator("#anchor-box").evaluate((box) => window.headingPositions.some((y) => y > window.headingPositions[0] && y < box.scrollTop));
      assert.equal(movedInSteps, animated, "Only animated jumps should pass through intermediate positions");
    };
    await checkLanding(true);
    assert.equal(await page.locator("#anchor-box details[open]").count(), 2);
    await page.evaluate(() => anchorViewer.setOptions({ controlsCompact: false, controlsSize: "xl" }));
    await page.emulateMedia({ reducedMotion: "reduce" });
    await checkLanding(true);
    await page.evaluate(() => anchorViewer.setOptions({ animations: false, controlsPosition: "bottom" }));
    await checkLanding(false);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.evaluate(() => anchorViewer.setOptions({ toolbar: false }));
    await checkLanding(false);
  });

  await t.test("switches dialects on the mounted document and keeps feature options", async () => {
    const snapshot = await page.evaluate(() => {
      const source = "Setext\n======\n\nwww.example.org ~~gone~~\n\n- [x] task\n\nA | B\n--- | ---\nx | y\n\n\tlet n = 1;\n";
      const viewer = byMDviewer(root, source, { codeHighlighting: false });
      const count = () => Array.from(["h1", "table", "input", "del", "p a", "pre code"], (selector) => root.querySelectorAll(selector).length);
      const gfm = count();
      viewer.setOptions({ dialect: "commonmark" });
      const commonmark = count();
      viewer.setOptions({ dialect: "gfm", withTables: false });
      return [gfm, commonmark, count(), root.querySelector("pre code").textContent];
    });
    assert.deepEqual(snapshot, [[1, 1, 1, 1, 1, 1], [1, 0, 0, 0, 0, 1], [1, 0, 1, 1, 1, 1], "let n = 1;\n"]);
  });

  await t.test("forward references share document scope and preserve text in code", async () => {
    const source = ["# [Guide][doc]", "", "[![Icon][icon]][doc]", "", "    [doc]: /wrong", "", '> [DOC]: /guide "Guide title"', "", "[doc]: /duplicate", "[icon]: /icon.svg", "", "[unused]"].join("\n");
    await page.evaluate((source) => byMDviewer(root, source, { codeHighlighting: false }), source);
    assert.deepEqual(await page.locator(".byMDcontent a").evaluateAll((links) => links.map((a) => [a.getAttribute("href"), a.title])), [
      ["/guide", "Guide title"],
      ["/guide", "Guide title"]
    ]);
    assert.equal(await page.locator("a img").getAttribute("src"), "/icon.svg");
    assert.equal(await page.locator("pre code").textContent(), "[doc]: /wrong\n");
    assert.equal(await page.locator(".byMDcontent p").last().textContent(), "[unused]");
  });

  await t.test("renders a linked README badge, literal HTML blocks and inline formatting", async () => {
    const source = [
      '<p align="center"><a href="/project"><img src="./badge.svg" alt="Badge"></a></p>',
      "",
      "Press <kbd>Ctrl</kbd> + <kbd>S</kbd> for H<sub>2</sub>O.",
      "",
      "<div>",
      "*literal*",
      "",
      "**Markdown**",
      "",
      "</div>",
      "",
      '<kbd class="foreign">Label</kbd>',
      "",
      "<details>",
      "<summary>Icon</summary>",
      '<img src="./logo.svg">',
      "</details>",
      "# After"
    ].join("\n");
    await page.evaluate((source) => byMDviewer(root, source), source);
    const content = page.locator(".byMDcontent");
    assert.equal(await content.locator("p[align=center] a img").getAttribute("alt"), "Badge");
    assert.equal(await content.locator("kbd").count(), 2);
    assert.equal(await content.locator("sub").textContent(), "2");
    assert.match(await content.locator("div:has(> p strong)").textContent(), /\*literal\*/);
    assert.equal(await content.locator("div > p > strong").textContent(), "Markdown");
    assert.equal(await content.locator('[class="foreign"]').count(), 0);
    assert.equal(await content.locator("details img").count(), 1);
    assert.equal(await content.locator(":scope > h1").textContent(), "After");
  });

  await t.test("balanced HTML preserves code presentation, comments and text that looks like markup", async () => {
    const result = await page.evaluate(() => {
      const source = ["Use <kbd>Enter</kbd>. <!-- <img src='comment.png'> -->", "", '`<template data-md-node="0"></template>`', "", "```txt", "<img src='code.png'>", "```", "", "<script>", "<img src='literal.png'>", "</script>", ""].join(
        "\n"
      );
      const highlighter = window.byCODEviewer;
      const span = document.createElement("span");
      try {
        window.byCODEviewer = {
          highlight(text) {
            span.textContent = text;
            return span;
          }
        };
        byMDviewer(root, source);
        const content = root.querySelector(".byMDcontent");
        return [content.querySelector("pre span") === span, content.querySelectorAll("img,template,script").length, content.querySelector("p code").textContent, document.createTreeWalker(content, NodeFilter.SHOW_COMMENT).nextNode().data];
      } finally {
        if (highlighter) window.byCODEviewer = highlighter;
        else delete window.byCODEviewer;
      }
    });
    assert.deepEqual(result, [true, 0, '<template data-md-node="0"></template>', " <img src='comment.png'> "]);
  });

  await t.test("bare links retain balanced delimiters and leave trailing punctuation in the text", async () => {
    const url = "https://example.test/a(b)[c]";
    for (const suffix of ["))", "]]!"]) {
      const tokens = await page.evaluate((source) => byMDviewer.parseInline(source), url + suffix);
      assert.equal(tokens[0].url, url);
      assert.equal(tokens[0].to, url.length);
      assert.equal(tokens[1].text, suffix);
    }
    const links = await page.evaluate(() => byMDviewer.parseInline("[www.example.org](./guide) [unclosed www.example.org").filter((token) => token.type === "link"));
    assert.deepEqual(
      links.map((token) => token.url),
      ["./guide", "http://www.example.org"]
    );
    assert.equal(links[0].children[0].type, "text");
  });

  await t.test("keeps HTML and unsafe links inert", async () => {
    await page.evaluate(() =>
      byMDviewer(
        root,
        `<img src=x onerror="window.injected=1">

[bad](javascript:alert(1))`
      )
    );
    assert.equal(await page.locator("#viewer img, #viewer script, #viewer a[href^='javascript:']").count(), 0);
    assert.equal(await page.evaluate(() => window.injected), undefined);
  });

  await t.test("renders the project's README with native keyboard-operable disclosures and inline icons", async () => {
    const readme = fs.readFileSync(path.join(__dirname, "../README.md"), "utf8");
    await page.evaluate((source) => byMDviewer(root, source, { animations: false, codeHighlighting: false }), readme);
    const section = page.locator(".byMDcontent details").filter({ has: page.locator("summary", { hasText: /^\s*React\s*$/ }) });
    const summary = section.locator("summary");
    assert.equal(await summary.locator("img").getAttribute("width"), "18");
    assert.equal(await summary.locator("img").getAttribute("alt"), "");
    assert.equal(await section.locator("pre").first().isVisible(), false);
    await summary.focus();
    await page.keyboard.press("Enter");
    assert.equal(await section.locator("pre").first().isVisible(), true);
    assert.equal(await page.locator("h3 img").first().getAttribute("width"), "18");
  });

  await t.test("nests Markdown disclosures, preserves literal tags in code, and respects image options", async () => {
    const source = [
      "<details open>",
      "<summary>Outer **label**</summary>",
      "<details>",
      "<summary>Inner</summary>",
      "```html",
      "</details>",
      "```",
      "- item",
      "</details>",
      "Still inside",
      "</details>",
      "After<br />break",
      "`<br>`",
      "<img alt='A &amp; B' title='x > y' height=12 src='./ok.png'>"
    ].join("\n");
    await page.evaluate((source) => {
      window.disclosureView = byMDviewer(root, source, { codeHighlighting: false });
    }, source);
    const content = page.locator(".byMDcontent");
    assert.equal(await content.locator("details[open] > summary strong").textContent(), "label");
    assert.equal(await content.locator("details > details pre code").textContent(), "</details>\n");
    assert.equal(await content.locator("details > details li").count(), 1);
    assert.equal(await content.locator("details[open] > p").textContent(), "Still inside");
    assert.equal(await content.locator(":scope > p br").count(), 1);
    assert.equal(await content.locator(":scope > p code").textContent(), "<br>");
    assert.equal(await content.locator("img").getAttribute("alt"), "A & B");
    assert.equal(await content.locator("img").getAttribute("title"), "x > y");
    assert.equal(await content.locator("img").getAttribute("height"), "12");
    await page.evaluate(() => window.disclosureView.setOptions({ withImages: false }));
    assert.equal(await content.locator("img").count(), 0);
    assert.equal(await page.evaluate(() => byMDviewer.parseInline("<img src='./ok.png'>")[0].type), "text");
  });

  await t.test("serializes the published CommonMark and GFM examples before the browser interprets HTML", async () => {
    for (const [dialect, file, count] of [
      ["commonmark", "commonmark-0.31.2.json", 652],
      ["gfm", "gfm-0.29.json", 677]
    ]) {
      const cases = JSON.parse(fs.readFileSync(path.join(__dirname, file), "utf8"));
      assert.deepEqual(
        cases.map((item) => item.example),
        Array.from({ length: count }, (_, i) => i + 1)
      );
      const failures = await page.evaluate(
        ({ cases, dialect }) => cases.filter(({ markdown, html, section }) => byMDviewer.toHTML(markdown, { dialect, extensions: section.endsWith("(extension)") }) !== html).map(({ example, section }) => [example, section]),
        { cases, dialect }
      );
      assert.deepEqual(failures, [], dialect);
    }
  });

  await t.test("keeps standards output inert and preserves the viewer and editor policies", async () => {
    const result = await page.evaluate(() => {
      const source = 'Before <local-widget title="**label**"> after <irc://example.org>';
      const strict = (text) => byMDviewer.toHTML(text, { dialect: "commonmark" });
      byMDviewer(root, source);
      return [
        strict(source),
        root.querySelector(".byMDcontent").textContent,
        root.querySelectorAll("local-widget,a[href^='irc:']").length,
        strict("one\n\u00a0\ntwo"),
        strict("left <!--unfinished"),
        byMDviewer.toHTML("prefixwww.example.org www.bad_name.example"),
        strict("<details>\n*literal*\n</details>"),
        byMDviewer.parseInline("x **ok**")[1].bodyFrom
      ];
    });
    assert.deepEqual(result, [
      '<p>Before <local-widget title="**label**"> after <a href="irc://example.org">irc://example.org</a></p>\n',
      'Before <local-widget title="**label**"> after <irc://example.org>',
      0,
      "<p>one\n\u00a0\ntwo</p>\n",
      "<p>left &lt;!--unfinished</p>\n",
      "<p>prefixwww.example.org www.bad_name.example</p>\n",
      "<details>\n*literal*\n</details>\n",
      4
    ]);
  });

  await t.test("Compatibility runner compares serialized HTML, counts every case, filters and retries", async () => {
    const runner = await browser.newPage();
    runner.setDefaultTimeout(5000);
    try {
      const examples = [
        { example: 1, section: "Headings", markdown: "# Hello", html: "<h1>Hello</h1>\n" },
        { example: 2, section: "Code", markdown: "`a  b`", html: "<p><code>a b</code></p>\n" },
        { example: 3, section: "Raw HTML", markdown: "Text", html: "<img src='/example-image'>" }
      ];
      let unavailable = true;
      const requests = [];
      runner.on("request", (request) => requests.push(request.url()));
      await runner.route("https://spec.commonmark.org/0.31.2/spec.json", (route) =>
        route.fulfill({ status: unavailable ? 503 : 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify(examples) })
      );
      await runner.goto(pathToFileURL(path.join(__dirname, "commonmark.html")).href);
      await runner.getByText(/Could not run the suite.*503/).waitFor();
      const expand = runner.getByRole("button", { name: "Expand all" });
      const collapse = runner.getByRole("button", { name: "Collapse all" });
      const openRows = runner.locator("#results > details[open]");
      assert.ok((await expand.isDisabled()) && (await collapse.isDisabled()));
      unavailable = false;
      await runner.getByRole("button", { name: "Run again" }).click();
      await runner.getByText("1 passed · 2 failed · 3 examples").waitFor();
      await expand.click();
      assert.equal(await openRows.count(), 3);
      await runner.getByLabel("Failures only").check();
      assert.equal(await runner.locator("#results details:visible").count(), 2);
      await collapse.click();
      assert.deepEqual(await openRows.locator("summary").allTextContents(), ["✓ Pass · #1 · Headings"]);
      await runner.getByRole("combobox", { name: "Section" }).selectOption("Raw HTML");
      const row = runner.locator("#results details:visible");
      await expand.click();
      assert.equal(await openRows.count(), 2);
      await collapse.click();
      await row.locator("summary").click();
      const cells = row.locator(".comparison > figure");
      await cells.last().waitFor();
      assert.deepEqual(await cells.locator("figcaption").allTextContents(), ["Raw Markdown", "Expected HTML", "Parser HTML", "MD.view Render"]);
      assert.deepEqual(await cells.locator(":scope > pre").allTextContents(), ["Text", examples[2].html, "<p>Text</p>\n"]);
      assert.equal(await cells.last().locator(".byMDcontent p").textContent(), "Text");
      assert.equal(await row.locator("img").count(), 0);
      assert.equal(
        requests.some((url) => url.endsWith("/example-image")),
        false
      );
      const positions = () => cells.evaluateAll((items) => items.map((item) => [item.offsetLeft, item.offsetTop]));
      const [raw, expected, actual, preview] = await positions();
      assert.ok(raw[0] < expected[0] && raw[1] === expected[1]);
      assert.ok(actual[0] === raw[0] && actual[1] > raw[1]);
      assert.deepEqual(preview, [expected[0], actual[1]]);
      await runner.setViewportSize({ width: 390, height: 844 });
      const narrow = await positions();
      assert.ok(narrow.every(([x, y], index) => x === narrow[0][0] && (!index || y > narrow[index - 1][1])));
      await runner.route("https://github.github.com/gfm/", (route) =>
        route.fulfill({
          contentType: "text/html",
          headers: { "Access-Control-Allow-Origin": "*" },
          body: '<h2>6. Strikethrough (extension)</h2><div class="example" id="example-491"><code class="language-markdown">~~ok~~</code><code class="language-html">&lt;p&gt;&lt;del&gt;ok&lt;/del&gt;&lt;/p&gt;\n</code></div>'
        })
      );
      await runner.getByRole("combobox", { name: "Suite" }).selectOption("gfm");
      await runner.getByText("1 passed · 0 failed · 1 example").waitFor();
      assert.ok((await expand.isDisabled()) && (await collapse.isDisabled()));
      await runner.getByLabel("Failures only").uncheck();
      const extension = runner.locator("#results details:visible");
      await extension.locator("summary").click();
      assert.equal(await extension.locator(".byMDcontent del").textContent(), "ok");
      assert.equal(await extension.getByRole("link").getAttribute("href"), "https://github.github.com/gfm/#example-491");
    } finally {
      await runner.close();
    }
  });

  await t.test("the header previews and copies rendered text or the current Markdown", async (t) => {
    t.after(() => page.evaluate(() => root.style.removeProperty("width")));
    await page.evaluate(() => {
      root.style.width = "18rem";
      byMDviewer(root, "# stale");
      byMDviewer(root, "# current\r\n");
      window.copied = null;
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (text) => {
            window.copied = text;
          }
        }
      });
    });
    assert.equal(await page.locator(".byMDcontent h1").textContent(), "current");
    const copy = page.locator(".byVIEWcopy");
    // Layout offsets exclude the button's press animation.
    const layout = () =>
      copy.evaluate((button) => ({
        top: button.offsetTop,
        height: button.offsetHeight,
        width: button.offsetWidth
      }));
    const idle = await layout();
    await copy.hover();
    assert.equal(await copy.innerText(), "Copy");
    await copy.click();
    assert.equal(await page.evaluate(() => window.copied), "current");
    assert.equal(await copy.innerText(), "Copied!");
    const feedback = await layout();
    assert.equal(feedback.top, idle.top);
    assert.equal(feedback.height, idle.height);
    assert.ok(feedback.width > idle.width);
    await page.keyboard.down("Shift");
    assert.equal(await copy.innerText(), "Copy MD");
    assert.equal(await copy.getAttribute("title"), "Copy text (Shift+click for Markdown)");
    await copy.click();
    assert.equal(await page.evaluate(() => window.copied), "# current\r\n");
    await page.keyboard.up("Shift");
    assert.equal(await copy.innerText(), "Copy");
  });

  await t.test("loads a source URL through the public API", async () => {
    const url = "https://files.test/sample";
    await page.route(url, (route) =>
      route.fulfill({
        contentType: "text/plain",
        headers: { "Access-Control-Allow-Origin": "*" },
        body: "# Rendered file\n\n[Guide](guide.md) ![Logo](img/logo.svg) [Here](#rendered-file)"
      })
    );
    const displayed = await page.evaluate(async (url) => {
      const viewer = byMDviewer(root, url);
      const copy = root.querySelector(".byVIEWcopy");
      if (!copy.disabled) throw new Error("Copy enabled before loading");
      const ready = await viewer.ready;
      if (copy.disabled) throw new Error("Copy disabled after loading");
      return ready && root.textContent;
    }, url);
    assert.match(displayed, /Rendered file/);
    assert.equal(await page.getByRole("link", { name: "Guide" }).getAttribute("href"), "https://files.test/guide.md");
    assert.equal(await page.getByRole("img", { name: "Logo" }).getAttribute("src"), "https://files.test/img/logo.svg");
    assert.equal(await page.getByRole("link", { name: "Here" }).getAttribute("href"), "#rendered-file");
  });

  await t.test("synchronous Markdown can replace a pending URL", async () => {
    const rendered = await page.evaluate(async () => {
      const old = byMDviewer(root, "./pending.md");
      byMDviewer(root, "# Current");
      return old.ready;
    });
    assert.equal(rendered, false);
    assert.equal(await page.getByRole("heading", { name: "Current" }).count(), 1);
  });

  await t.test("copy stays unavailable after a failed load and a toolbar rebuild", async () => {
    const url = "https://files.test/missing";
    await page.route(url, (route) => route.fulfill({ status: 404, headers: { "Access-Control-Allow-Origin": "*" } }));
    const ready = await page.evaluate(async (url) => {
      const viewer = byMDviewer(root, url, { copyButton: false });
      const result = await viewer.ready;
      viewer.setOptions({ copyButton: true });
      return result;
    }, url);
    assert.equal(ready, false);
    assert.equal(await page.locator(".byVIEWcopy").isDisabled(), true);
  });

  assert.deepEqual(errors, [], "No uncaught browser errors");
});
