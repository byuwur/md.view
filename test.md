# MD.view and MD.edit Markdown benchmark

Use this file to compare the rendered document in MD.view with MD.edit's **Preview**. Switch to **Source** in the editor to inspect the exact Markdown, including literal tabs, trailing spaces and hidden comments. The examples use the default GitHub Flavored Markdown (GFM) dialect. In MD.edit, select CommonMark to compare the same source.

## Index

**Feature showcase**

1. [Text, line breaks and heading levels](#text-and-line-breaks)
2. [Nested lists and quotes](#lists-and-quotes)
3. [GFM tasks, tables, strike and autolinks](#release-checklist)
4. [Fenced and indented code](#code-blocks)
5. [Links, references and image sizes](#links-and-images)
6. [README HTML and disclosures](#readme-html)
7. [Literal and hidden text](#literal-and-hidden-text)

**Benchmark and edge cases**

1. [List termination](#lists-stop-before-the-next-block)
2. [Comments around blocks](#comments-around-blocks)
3. [Literal Markdown in nested fences](#literal-markdown-in-nested-fences)
4. [Pipes and table boundaries](#pipes-and-table-boundaries)
5. [URL punctuation](#url-punctuation)
6. [Nested formatting and Unicode](#nested-formatting-and-unicode)
7. [Whitespace and dividers](#whitespace-and-dividers)
8. [Incomplete and disallowed input](#incomplete-and-disallowed-input)
9. [Mixed block boundaries](#mixed-block-boundaries)
10. [100-item ordering check](#ordering-check)
11. [End marker](#end-marker)

## Text and line breaks

Use _asterisks_ or _underscores_ for emphasis, **two asterisks** or **two underscores** for strong emphasis, and **_three for both_**. Formatting can nest, as in **save the _original_ file**. The underscores in `release_candidate_1` also stay literal in plain text: release_candidate_1.

A soft break sits between this line and this one. Try the viewer's soft line breaks setting to see the difference.

This line ends with two spaces.  
This should be a hard line break.

This line ends with a backslash.\
This should also be a hard line break.

Use \*literal asterisks\*, \[brackets\], or ``a span with a ` backtick``. Compare AT&amp;T, &#169; and &#x2605; with the literal code `&amp;`. Unicode text works directly too: café, こんにちは, مرحبًا, 🦋.

<details>
<summary>Heading levels and duplicate anchors</summary>

# A Setext level one heading

## A Setext level two heading

### Checkpoint

#### Review the copy

##### Read it aloud

###### Check the punctuation

### Checkpoint

[First checkpoint](#checkpoint) · [Second checkpoint](#checkpoint-1)

</details>

---

## Lists and quotes

- Prepare the guide.
  1. Draft the text.
  2. Add the examples.
     - Keep the source next to the result.
- Open it in Preview.

5. Review the draft.

   This second paragraph belongs to step five.

6. Sign off on the copy.

> A reader asked whether a quote can contain other blocks. This line continues the same quotation.
>
> > Yes. A quote can have another voice inside it.
>
> - It can also hold a list.
> - A blank quoted line separates the blocks.

The paragraph after the quote belongs to the document again.

## Release checklist

These examples use the GFM additions. In MD.edit, try checking the last task or using Tab to move between table cells. Switch dialects and return to GFM to compare the same source.

- [x] Draft the guide.
  - [x] Check the examples.
  - [ ] Review the image captions.
- [ ] Publish the guide.

1. [x] Read the draft.
2. [ ] Approve the release.

| Change                           | Review state | Pages |
| :------------------------------- | :----------: | ----: |
| ~~First draft~~ **Revised copy** |   Approved   |    12 |
| Separate A \| B                  |  In review   |     3 |
| The expression `a \| b`          |   Pending    |     1 |

Bare addresses become links in GFM: https://example.com/guide, www.example.com and editor@example.com. In (https://example.com/guide_(draft)), the parentheses belonging to the address stay in the link.

## Code blocks

Try **Show language** on the JavaScript fence, then compare the unlabeled block below. In MD.edit's Clean mode, focus the JavaScript block and change its language.

```javascript
const labels = ["draft", "review"];
console.log(labels.join(" → "));
```

```
**Unformatted text**
<!-- A comment inside a fence stays visible. -->
```

Four leading spaces make an indented code block:

    if (ready) {
        publish();
    }

A leading tab works too:

    publish("tab-indented");

A four-backtick fence can display a three-backtick example intact:

````markdown
```js
console.log("shorter fence");
```
````

> A fence inside a quote keeps its contents literal:
>
> ```html
> <!-- This comment is part of the sample code. -->
> <kbd>Enter</kbd>
> ```

## Links and images

[MD.view](https://github.com/byuwur/md.view "Viewer repository") is an inline link. [Open the editor repository][editor], [CommonMark][] and [GFM spec] use full, collapsed and shortcut references. Their definitions are at the end of the source.

Angle autolinks work in either dialect: <https://example.com> and <editor@example.com>. A [local heading](#readme-html) jumps within the document. A [relative README](./README.md) resolves against the source URL when the library fetches the file.

Other supported link destinations include [email](mailto:editor@example.com), [phone](tel:+12025550123), [chat](xmpp:editor@example.com), [FTP](ftp://example.com/guide.txt) and [FTPS](ftps://example.com/guide.txt).

![Branch diagram at the small preset](https://raw.githubusercontent.com/byuwur/md.view/main/test.png "Small · 160 px")<!-- bymd:size=small -->

In MD.edit, select the image to try another size. In Source, the size is a `bymd:size` comment immediately after the image. Choosing **Default** removes the comment.

<details>
<summary>Compare the other image sizes</summary>

Default sizing, using a reference image that also links to the viewer repository:

[![Branch diagram at the default size][diagram]](https://github.com/byuwur/md.view)

Original uses the image's natural width:

![Original branch diagram](https://raw.githubusercontent.com/byuwur/md.view/main/test.png)<!-- bymd:size=original -->

The remaining presets are XS (96 px), Regular (320 px), Large (480 px) and XL (720 px). Each shrinks to fit the document.

![XS branch diagram](https://raw.githubusercontent.com/byuwur/md.view/main/test.png)<!-- bymd:size=xs -->

![Regular branch diagram](https://raw.githubusercontent.com/byuwur/md.view/main/test.png)<!-- bymd:size=regular -->

![Large branch diagram](https://raw.githubusercontent.com/byuwur/md.view/main/test.png)<!-- bymd:size=large -->

![XL branch diagram](https://raw.githubusercontent.com/byuwur/md.view/main/test.png)<!-- bymd:size=xl -->

</details>

## README HTML

<details open>
<summary><img src="https://raw.githubusercontent.com/byuwur/md.view/main/test.png" alt="" title="Branch diagram" width="20" height="20"> **Installation**</summary>

This disclosure starts open. Its summary has an icon and a bold label. The body accepts ordinary Markdown and nested disclosures.

<details>
<summary>Vanilla JavaScript example</summary>

```js
byMDviewer(document.getElementById("guide"), "# Hello");
```

</details>

</details>

Press <kbd>Ctrl</kbd> + <kbd>S</kbd> to save. Write H<sub>2</sub>O or x<sup>2</sup>. A revision can <del>remove a word</del>, <ins>insert its replacement</ins> or <mark>highlight a question</mark>.

Compare <b>bold</b> with <strong>strong importance</strong>, <i>italics</i> with <em>emphasis</em>, and <s>outdated text</s> with <code>literal code</code>.<br>This line starts after an HTML break.

<p align="center">Centered caption with a <a href="https://github.com/byuwur/md.edit" title="Editor repository">link to MD.edit</a>.</p>

<div align="right">Right-aligned credit</div>

<blockquote><p>A quotation written entirely in HTML.</p></blockquote>

<table>
<thead><tr><th align="left">Format</th><th align="right">Pages</th></tr></thead>
<tbody><tr><td align="left">Print edition</td><td align="right">12</td></tr></tbody>
</table>

<pre language="text">Column A    Column B
First       Second</pre>

## Literal and hidden text

A custom element such as <sample-card>Draft</sample-card> appears as text. Compare it with the rendered keyboard shortcut above and the literal code `<kbd>Ctrl</kbd>`.

Visible before <!-- sampler-inline-note --> and after the comment.

<!--
sampler-block-note
## This heading belongs only to the source.
-->

[//]: # "OPTIONAL:SAMPLER BEGIN"

This paragraph stays visible between the hidden document markers.

[//]: # "OPTIONAL:SAMPLER END"

A missing [reference][undefined-label] stays readable.

## Regression cases

Use the expected result under each heading to check where a block ends, what stays literal, and which characters belong to a link. Inspect the same passage in Source if something looks wrong.

### Lists stop before the next block

- Unordered item A
- Unordered item B

#### Outside the unordered list

This heading and paragraph should start at the document margin.

1. Ordered item A
2. Ordered item B

#### Outside the ordered list

This heading and paragraph should also start at the document margin. Three lines below use different bullet markers and should produce three separate lists.

- Dash item

* Asterisk item

- Plus item

### Comments around blocks

<!-- benchmark-note: this note before the heading is source-only -->

#### Visible after a comment

Before <!-- benchmark-note: hidden inline --> and after belong to the same paragraph.

- First visible item
- Second visible item

<!--
### Hidden benchmark heading
- Hidden benchmark item
-->

[//]: # "OPTIONAL:COMMENT CHECK BEGIN"

- Third visible item

[//]: # "OPTIONAL:COMMENT CHECK END"

Expect one visible heading and three visible items in this case. The two document markers hide only their own lines.

### Literal Markdown in nested fences

Inside the quote and list below, the comment delimiters, marker, headings and task syntax are part of the code. The paragraph after the list should render as ordinary prose.

> > ```html
> > <!-- quoted sample comment -->
> > [//]: # "MARKER INSIDE QUOTED CODE"
> > ```

- Parent
  - Child

    ```markdown
    # A source heading

    - [ ] A source task

    <!-- nested list sample -->
    ```

Outside both fences, **this phrase is bold**.

### Pipes and table boundaries

A pipe in prose (red | blue) and one in inline code (`x | y`) should stay on this line.

| Expression    |       Display |
| :------------ | ------------: |
| tea \| coffee |      One cell |
| `x \| y`      | One code span |

The two-column table should have two body rows. The next three lines deliberately have three separator cells for two headers. In GFM they should stay text.

| Left | Right |
| ---- | ----- |
| one  | two   |

This paragraph is outside both examples.

### URL punctuation

In GFM, inspect where each bare link ends. The period, comma and closing bracket in the prose stay outside the link. The balanced parentheses and the fragment in the final address belong to it.

- End of sentence: https://example.com/period.
- Two entries: https://example.com/first, https://example.com/second.
- In brackets: [https://example.com/brackets]
- Parenthesized by the author: (https://example.com/wiki/Notes_(draft)#review).

Escaped punctuation should stay visible: \#heading, \-item, \>quote, \_word\_, \[label\], and a backslash \\.

### Nested formatting and Unicode

**Bold with _emphasis and `inline code`_ inside** ends here. In GFM, ~~a change with **a bold word** inside~~ ends here too. [**Follow the _editor_ link**][editor] uses the forward reference defined at the end.

> A quoted list can mix scripts, a link and emphasis:
>
> - **Español** · Ελληνικά · 日本語
> - [한국어][editor] · Привет · العربية · 🦋

Compare composed `é` with decomposed `é`. Both should survive switching editor modes, including the combining accent. A combining accent and a right-to-left word also appear in ordinary prose: café · مرحبًا.

### Whitespace and dividers

The indented block has an internal tab between the words and a blank line before the last word. Copy the block to check the whitespace.

    left	right

    last

The following three thematic breaks use asterisks, underscores and spaced dashes. Each should render as a divider.

---

---

---

The dividers end above this paragraph.

### Incomplete and disallowed input

Each of the following paragraphs has unfinished syntax. The visible words should survive, and the next heading should still render at document level.

\*\*Unclosed strong

\_Unclosed emphasis

`unclosed code span

[unfinished label

[unfinished link](

![unfinished image](

<sample-element>custom element text</sample-element>

The next label and alt text use a disallowed destination. Inspect the preview: there should be no active link or loaded image for either one.

[Unavailable download](data:text/plain,draft) · ![Unavailable thumbnail](data:text/plain,draft)

### Mixed block boundaries

> **Release note** with [a link][editor] and `code`.
>
> - [x] Draft reviewed
> - [ ] Translation pending
>
> | Edition | State |
> | :------ | ----: |
> | **Web** | Ready |

1. First item after the quote.
   - Nested item with a [local link](#ordering-check).
2. Final item before the ordering check.

The table and tasks belong inside the quote in GFM. The numbered list and this paragraph belong outside it.

## Ordering check

<details>
<summary>Expand the 100-item ordering check</summary>

Each value from `000` through `099` should appear once in the list, in order.

- `000`
- `001`
- `002`
- `003`
- `004`
- `005`
- `006`
- `007`
- `008`
- `009`
- `010`
- `011`
- `012`
- `013`
- `014`
- `015`
- `016`
- `017`
- `018`
- `019`
- `020`
- `021`
- `022`
- `023`
- `024`
- `025`
- `026`
- `027`
- `028`
- `029`
- `030`
- `031`
- `032`
- `033`
- `034`
- `035`
- `036`
- `037`
- `038`
- `039`
- `040`
- `041`
- `042`
- `043`
- `044`
- `045`
- `046`
- `047`
- `048`
- `049`
- `050`
- `051`
- `052`
- `053`
- `054`
- `055`
- `056`
- `057`
- `058`
- `059`
- `060`
- `061`
- `062`
- `063`
- `064`
- `065`
- `066`
- `067`
- `068`
- `069`
- `070`
- `071`
- `072`
- `073`
- `074`
- `075`
- `076`
- `077`
- `078`
- `079`
- `080`
- `081`
- `082`
- `083`
- `084`
- `085`
- `086`
- `087`
- `088`
- `089`
- `090`
- `091`
- `092`
- `093`
- `094`
- `095`
- `096`
- `097`
- `098`
- `099`

</details>

## End marker

This heading and paragraph should sit outside every list, quote, table, fence and disclosure. [Back to the index](#index).

**End of the shared Markdown benchmark.**

[editor]: https://github.com/byuwur/md.edit "Editor repository"
[CommonMark]: https://commonmark.org/
[GFM spec]: https://github.github.com/gfm/
[diagram]: https://raw.githubusercontent.com/byuwur/md.view/main/test.png "Branch diagram"
