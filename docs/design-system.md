# Design system

Developers often arrive on a tool URL with a task in mind. Start with the task, keep the result in reach, then offer examples, docs and related tools. Use the same names and icons in the directory, palette and workspace.

## Visual language

Use [system.css](../apps/web/styles/system.css) for semantic values and [globals.css](../apps/web/app/globals.css) to expose utilities. The light and dark palettes follow the class set by the theme menu. Respect a manual choice even when the system appearance is different.

| Purpose         | Use                                                                                                                                |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Page and panels | `bg-background` on the page, `.surface` for a distinct work area and `bg-canvas` for editable space                                |
| Text            | `text-foreground` for content and `text-muted-foreground` for metadata, hints and placeholders                                     |
| Actions         | Teal `primary` for text, `brand` for a filled primary action, `accent` for selection, `ring` for keyboard focus                    |
| Feedback        | Pair `success`, `warning` and `destructive` text with a label or icon. Reserve orange `signal` for the decorative terminal cursor. |
| Lines           | Use `border` between regions and `input` for control boundaries. Use the panel shadow sparingly.                                   |

Geist Sans carries the interface. Use Geist Mono for code, literal values, keyboard chords and short section labels. Use `.page-title`, `.section-title` and `.section-label` for hierarchy. Keep prose in sentence case and preserve language names and file extensions. Use a four-pixel spacing scale, 8–12px between neighboring controls, 16–24px inside groups and more room between sections. Use `.site-width` once per page region for the 78rem maximum width and responsive gutters.

The terminal mark and [home illustration](../apps/web/public/terminal.svg) share the prompt and cursor. Use [ToolIcon](../apps/web/components/shared/tool-icon.tsx) with the registry ID for tool and category identity. Keep icons decorative when a text label exists. Give icon buttons a specific accessible name and a tooltip or title.

## Working patterns

- Keep tool links navigable before hydration. Make actions such as pinning siblings of links. Preserve the user's keyboard focus when the pin changes.
- Use the catalog for search, category filters and actual counts. Show a retry path on a failed request and a clear action on empty results. Resolve stored IDs through the catalog. Keep user input out of navigation history.
- Use the shared button, field, dialog and command components. Group controls by what they affect. Use text for the primary action, leave room for translations and make the active state programmatic.
- On phones, keep the input and live result in a single reading order. Offer a full-screen editor for extended work. Keep horizontal scrolling inside code or wide data tables.
- Provide a working example for each tool. Keep copy, download and preview actions close to the corresponding value. Provide text alternatives for visual results.

## Tool workspace

[Workspace](../apps/web/components/editor/workspace.tsx) keeps the options, editors and actions together. The expanded desktop view preserves both panes and their edit history. Keep the toolbar visible above the panes. The separator supports pointer capture, arrow keys, Home, End and reset with Enter or a double-click. Mobile editing keeps the original editor in place when switching to full screen.

Let CSS choose the layout before scripts arrive. Render one set of editor panels so rotating a phone preserves the text, selection and undo stack. Save the split only after the user changes it. Keep published samples in the exported page and disable actions until their event handlers are ready.

Put actions that provide input in the input header. Only read the clipboard in response to a Paste action. A late clipboard result must never replace a newer edit. Label examples as such and wait for an explicit action to load one. Reserve the filled Copy action for a real output. Show byte counts only for a matching execution. Use text and an icon for a validation verdict.

The shared preferences include only text size, line numbers and wrapping. They apply to live editors. The code editor uses the pinned Monaco package and matching workers, copied to versioned public assets by the web package’s predev and prebuild scripts. Run the package scripts for development and production builds. Keep the textarea usable during loading or if a request fails. Never replace it while it has focus.

## Examples, documentation and guides

For a large output, feed the full text directly to the code editor. A temporary plain-text view can use bounded parts, with a visible position and keyboard-accessible controls, to avoid laying out a second copy of the entire document. Keep the full result behind Copy and Download even if the editor fails to start.

Use [CodeSnippet](../apps/web/components/shared/code-snippet.tsx) for read-only examples and guide fences. Keep text readable in the static HTML. Guides receive token markup at build time. Tool snippets use an optional grammar chunk near the viewport. Large examples have a bounded preview, a way to expand it and a copy action for the original text. Do not initialize another editor for a label or a documentation example.

Use the example’s declared input and options for a reproducible run. Keep saved preferences intact. Ask before replacing existing work, including a single side of an unfinished comparison. Link from the tool header to examples and documentation. Describe file limits and option semantics using the registry.

Keep Quick help reachable at the top of the workspace, including at phone widths. Show a practical tip when available. View example should select the published example without changing the draft. Load Example uses the same replacement confirmation as the main workspace. Keep direct links to documentation, examples and relevant guides in the page.

Save JSON fixture produces a local file with a version number, tool ID, example title, public URL, input, options and output kind. Only exact text has an `expectedOutput` assertion. Variable results, excerpts and descriptions use `sampleOutput`. Image examples carry their source and options so a developer can rerun the operation. Do not read a visitor’s current URL, files, editor or saved preferences when building a fixture.

The expected result should match the text copied from the workspace, including line breaks, whitespace and field order. Use a complete sample to illustrate a value that varies per run and mark it `outputKind: "variable"`. For a partial document, use `"excerpt"` so the reader knows it continues. For a format explanation, use `"description"` and avoid including a plausible secret. Neither an excerpt nor a description should offer Copy. See the [comparison test](../apps/web/__tests__/lib/published-results.test.ts) for output formats and browser-only reports.

Use the [field reference](../apps/web/components/tools/field-reference.tsx) to explain inputs, options and the result. Generate it from the same schemas as the controls. Use real field names, show ranges and false or zero defaults, and group nested keys under their parent. Include field names for JSON reports and a concise summary for plain text or files. Keep examples and reference values independent of the visitor’s editor contents and saved settings.

Keep match positions and capture groups next to the matching text. Give short examples enough space to show the captured values without scrolling. For long matches, let the text and the capture list scroll independently. Keep the original text report available.

Give guide sections meaningful level-two headings. The [outline](../apps/web/lib/blog/outline.ts) builds section links from those headings and skips fenced code. List matching tools in the guide’s metadata so their pages link back. Check code colors and the contents menu on a narrow screen.

## Form controls and builders

A single free-form document belongs in an editor. For multi-field inputs, use the [form panel](../apps/web/components/tools/generator-options-panel.tsx) and let people switch to JSON for the complete document, including upload. Both views share one draft. Keep invalid JSON in the editor and require an explicit edit to fix it. Never save a user's raw input or pasted credentials as preferences.

Put a single switch or choice with a usable default in the [workspace toolbar](../apps/web/components/tools/compact-option.tsx). Keep the label and current choice visible, including on a phone. On open, focus the search field or the options list. Support arrow keys, Enter and Escape. Keep the description available to assistive technology and in the documentation. Offer reset and undo after a change.

Use the [field renderer](../apps/web/components/tools/schema-field-renderer.tsx) for schema forms. Pair related fields when the pane has room, label numeric ranges and offer a precise value alongside the slider. An asterisk indicates a value that needs attention. Leave controls with usable defaults unmarked. Use the registry's actual enum values. Mask passwords and keys by default. The full JSON source and generated commands can contain sensitive values.

Use editable rows for lists, with a separate JSON action for bulk changes and unusual shapes. Keep the previous value until the draft is accepted. Limit how many controls a single pasted structure can mount. Keep the output below configuration on phones and remove stale results as soon as someone edits a value.

## Source, preview and downloads

Use the tool’s actual source language and the result’s own format. Define format-specific exceptions in [workspace formats](../apps/web/lib/tools/workspace-formats.ts) at export time. Use the same artifact for preview, Source, Copy and Download. A validation report can be JSON for an XML input. Show a generated file directly even when the engine returns it alongside counts and diagnostics.

Offer [OutputView](../apps/web/components/editor/output-view.tsx) for preview and source or two useful representations. Keep the user’s choice through edits. Expanding a result should keep the editor mounted and support Escape and Back. Never mix user markup with the host document. Keep generated HTML in the sandbox, fit single SVGs in the preview and use the appropriate extension on export. Give source and rendered diagram exports distinct names. Fit the whole diagram to the pane on first render and resize. Use the [preview controls](../apps/web/components/renderers/preview-zoom.tsx) to zoom images and diagrams. Make scrollable previews keyboard focusable.

The live editor registers [supplementary grammars](../apps/web/components/editor/format-tokens.ts) only when Monaco lacks them. Syntax coloring must never transform input, decide validity or change the bytes the user downloads.

## Reviewing a change

Check narrow phones at 320px, larger phones, tablets and a wide desktop. Check both themes, manual theme overrides, keyboard navigation, reduced motion and visible focus. Aim for at least 4.5:1 text contrast and 44px touch targets. Keep the notification close target inside the banner. Use synthetic inputs for screenshots. Check empty, waiting, valid, error and recovery states.

Run the relevant tests in [e2e](../apps/web/e2e), then build the static export and run `python3 scripts/check-export.py` from `apps/web`. Keep the export size limits intact. Verify the deployed preview and production release against their respective commit IDs.

## Browser coverage

After building the site, run these commands from the repository root. Install Playwright's Chromium, Firefox and WebKit binaries for the engines you use. Keep the generated export unchanged for the duration of a run.

- `PLAYWRIGHT_STATIC_EXPORT=1 pnpm --filter @utils-live/web test:e2e` runs the Chromium workflow suite, including ten representative routes in desktop light and narrow-screen dark mode. Pull requests run this suite on the export.
- `pnpm --filter @utils-live/web test:e2e:catalog` reads every route from the local sitemap. It checks the HTTP response, hydration, first example or intended validation feedback, uncaught errors, missing messages, page width, clipped tool descriptions and axe findings in both layouts. Prefix the command with `CATALOG_EXTENDED=1` for all five combinations, including a 768px tablet and both themes on phone and desktop. Use `-g 'tools/css/'` to narrow a run. This audit accepts a loopback server only.
- `pnpm --filter @utils-live/web test:e2e:engines` exercises selected interactions, file imports, downloads, failure recovery, keyboard input and theme changes in Firefox and WebKit. Chromium checks the native clipboard. A local text clipboard records copy payloads in the other two engines.

Keep manual checks for keyboard order, touch input, focus return, visual hierarchy, useful alt text, screen reader announcements and physical devices. Automated scans can only check the states they reach.

## Color controls and results

A color belongs in an editable field beside a swatch. Offer the [same parser](../packages/tools/src/tools/color/color-utils.ts) to the tool and controls, preserve incomplete text, and round only for presentation. Keep a keyboard path through presets and channels. For paired colors provide independent fields and a swap action. Keep the source text or JSON in reach.

For results, pair each value with its own copy button. Keep the complete report as a second view and the default download. Render palettes in order, including repeated stops. Only paint validated values and generated gradients. Compare unrounded contrast against each threshold and label the outcome in text outside the preview colors.

## Image workspaces

Start with an [image field](../apps/web/components/tools/picture-inputs.tsx) for each source. Keep the file picker, drop target and keyboard paste in the same region. Preview only local data. For text input such as a Base64 decoder, keep the text editor and read text files as text. When a new file is selected, invalidate any download from the previous run.

Show the output’s pixel dimensions, format and actual byte size next to the download. Compare and zoom change only the view. Position measurements and labels outside the exported image. Multi-image results should expose each image and a single download for the set. Keep the source available separately.

For color sampling use coordinates in the original image. Map the pointer through the onscreen image bounds, offer arrow keys for precise movement and keep the selected coordinates visible. Pair visualizations with copyable measurements and the complete report.

For photo examples, put the source and result side by side on wide screens. Show pixel dimensions and format under each image. Keep transparency confined to the image bounds. A raster caption in the static page becomes a real result when the example enters view. Render only the small published fixture in [ExampleImageResult](../apps/web/components/tools/example-raster.tsx). Never run a visitor’s draft in the documentation. The copy action must use the complete data URL or collection of tile URLs.

Check the actual output in each engine. Include alpha when testing a blur and verify the size and corner pixels after quarter turns. Canvas implementations without native filters use [the pixel fallback](../packages/tools/src/tools/image/canvas-effects.ts).

## Delimited data

Use the [table preview](../apps/web/components/renderers/csv-table.tsx) first for CSV Viewer. For conversions, lead with the source and put the table alongside it as an alternate view. Search and column sort apply to the preview only. Keep the original row numbers, paged columns, exact selected value and full download accessible. Always label a partial preview.

Treat column names as positions for display. Preserve duplicate headings, empty cells, whitespace and long IDs. Use a distinct mark for a missing cell in a short row. A filter changes the actual result, so expose the active expression and row count. Quote literal equality to distinguish IDs with leading zeros. Keep the advanced expression field in Options.

## Paired editors

For comparisons, validation and merges, label the inputs by role. Use the [shared input panel](../apps/web/components/editor/input-panel.tsx) for both sides. Keep the result below them in the same reading order on mobile. Show which inputs have values and preserve each editor through rotation. Cancel stale reads after a swap, clear, sample or other edit. Let the user try a sample in one step and protect a draft in either panel.

When a user selects a short piece of text in a paired editor, mark matching text in the other document. The count button jumps to the first match and reveals its tab on phones. Keep the selected text out of storage and analytics. A jump never changes either value. Refresh the count on focus as well as on selection changes. The return trip can restore an identical selection.

Use literal, case-sensitive matching, independent of the comparison options. Limit this aid to one nonblank single-line selection of up to 128 UTF-16 code units and a target of at most 1,048,576 units. Mark the first 100 occurrences and display 100+ if there are more. Leave regular editor search available. Use selection highlighting in paired editors because the delayed cursor highlighter in Monaco 0.55.1 can reject during rapid Back navigation. Single editors keep their usual cursor highlighting.

Show separate, copyable examples for both inputs in their native syntax. When the tool produces a usable file, make that the primary download. Give a summary or alternate format its own name, syntax and extension.

## Comparing versions

Align shared lines across a single scrolling grid. Preserve line numbers, context and both source texts. On narrow screens start with a single column. Pair change colors with signs and labels, highlight changed spans, and offer keyboard controls to jump between groups. Limit alignment work for large inputs and fall back to the originals when the comparison is too large.

Use the most useful result first. Text comparisons start with changed words, similarity with its individual metrics, and structured comparisons with copyable paths and values. Keep raw reports available. Label a generated migration as a draft and give it its own SQL download. A Git patch must preserve line endings, omit unrelated context and apply to the original file.

## Dates, durations and clocks

Keep timestamp units visible near the input. Offer a deliberate Now action, a calendar with a named source zone and Undo after inserting a value. On phones, collapse the picker so a short input and its live result fit together. Retain free text for ISO offsets, fractional seconds and pasting logs.

Use [copyable values](../apps/web/components/tools/time-values.tsx) for instants and durations. Copy decimal strings at the input precision. Changing the display zone only changes that row. Label ambiguous clock times, estimated input units, approximate calendar units and inclusive day counts. Keep the plain-text report available.

For an interval, show both endpoints together and preserve text mode for offset-bearing dates. Duration fields must accept hours beyond 24. Use the focused editor’s own Select All command when multiple editors share a page.

Treat calendar dates as dates, without converting a local midnight to another time zone. Preserve the user's local calendar day for relative words. Show written dates in source order and keep impossible dates visible for correction. For ambiguous dates, show both choices and make the preferred order explicit. Include only resolved values in the ISO clipboard list. Retain the complete output when the preview is filtered.

Use the [holiday controls](../apps/web/components/tools/holiday-fields.tsx) for year steps, calendar selection and the month overview. The day numbers open the matching entries in the [calendar list](../apps/web/components/tools/calendar-list.tsx). Keep these controls disabled until they can accept edits. Check both the list and the downloaded files on opposite sides of UTC.

## Deployment and connectivity

A tab can outlive the files that first loaded it. Keep the user's draft in its original tab. If a view fails to load, show its source with the normal copy and download actions. A missing editor module should leave a labelled textarea. Offer a fresh tab for recovery, using only the path with no referrer, query string, fragment or opener. Never auto-reload a working session or persist its contents for error recovery.

If an initial stylesheet fails, retry just that same-origin file once, in its original position in the cascade. Include both shared Next.js styles and the individual tool styles emitted by `next/dynamic`. Check that the converter presets recover their size while a typed amount keeps focus. A failed link can still have a stylesheet object with no readable rules. Do not reload the document or expose the page URL. If the retry also fails, show the recovery link using inline styles.

During a deployment, a new visitor may receive HTML that needs a retired script. Show the recovery link even when the stylesheet is available. For an untouched, visible page that has never hydrated, check the same route once. Retry once when a newer document drops the missing scripts or all the scripts it still references respond to a same-origin HEAD check with a successful JavaScript response. Limit those checks to four distinct files. Stop on a redirect, a missing file, a changed script list under the same build or a non-script response. Never retry a reload, a shared URL with a query or fragment, a hidden page, or a page that someone has begun to use. Verify the build ID on the actual HTML as well as the release marker.

When typing over a full selection, replace the document even if the first character is a bracket or quote. Keep the usual wrapping behavior for a smaller selection.

## Matching the result to the file

Derive highlighting and downloads from the actual result. A valid input in one language can produce a diagnostic in plain text or a configuration in another language. Use [workspace formats](../apps/web/lib/tools/workspace-formats.ts) for static choices and [result formats](../apps/web/lib/tools/result-format.ts) for a choice that changes at runtime. Keep markup as source when a preview would obscure the literal value.

Show the artifact that a user can paste into a project. Only unpack an example response when the tool is known to wrap it. Keep user keys such as `output` and `original` intact. Treat descriptions of random results as prose. Check a representative download in the browser as well as the serialized output from the tool.

## Generators and repeated values

When settings change, hide stale download actions and offer Update result inside the result panel. Keep the original sample action beside the form. Preserve a user's entered fields when hiding irrelevant options.

For identifiers, render a short value directly, offer per-row copy and page large batches. Copy and download always include the full result in the selected format. The list, plain text and JSON array represent the same generation. Keep numeric IDs as strings and disclose duplicate counts. If a custom alphabet makes splitting ambiguous, leave the original text intact.

## Reports and diagnostics

Use the same searchable [JSON explorer](../apps/web/components/tools/json-explorer.tsx) for an object returned by a tool and a JSON document opened by the user. Show the selected pointer, let people inspect the complete value and keep the original source available. Copying a single value and downloading the full report are separate actions.

Keep Markdown tables, code blocks and the preview keyboard scrollable. Label read-only task boxes with the task text and show image descriptions locally. Pasting Markdown should never load a linked image. Preserve the complete document in Source.

Explain errors in one place, with a copyable message. When the parser returns a valid position in the current input, use it to focus and reveal that line and column. Discard coordinates when the input changes. Preserve the user's text for the next edit.

## Search and lookup

Show the action that follows a selection. A [unit search](../apps/web/lib/tools/unit-query.ts) such as `512 MiB to GB` names both units and preserves the number as typed. Use the same suggestion in home search, the directory, categories and the command palette. Pass values in memory during same-tab navigation. Keep hrefs shareable, keep the quantity out of the URL and preferences, and ask before replacing a draft. Use ordinary tool search for incomplete or ambiguous requests and currency pairs.

Load ranking alongside the catalog on first use. Keep the English fallback in sync with the public catalog, including keywords and ordering. Check both routes when changing search.

Use [ReferenceSearch](../apps/web/components/tools/reference-search.tsx) and [ReferenceList](../apps/web/components/tools/reference-list.tsx) for a small built-in catalog. Start with results visible. Filter in the browser as the user types, keep exact matches first, and display how many items are in the current category. Keep the search out of saved preferences. Say when a search has no matches and provide a reset.

Give each short field a copy action with its label and subject. Keep a symbol and its code points side by side. Preserve joiners, variation selectors and nonbreaking spaces on copy. Use the filtered records to generate both the text report and the JSON array. A page of cards limits what is rendered, while Copy and Download act on all matches.

## CSS workspaces

Grid, Flexbox, gradients, corners and shadows show the result as the controls change. Keep native numeric inputs next to sliders. A picker edits one color without discarding stop positions or the remaining gradient. A change to the type should always give a valid starting direction. Avoid saving CSS text in site preferences.

Use the same generated document for the sandboxed frame and the HTML tab. Keep the CSS download free of markup. Offer the bare element markup as a separate copy action. Verify changes to the preview width and the canvas color leave the source alone. Render only fixed example markup, validate each CSS value and keep scripts and network requests disabled in the example.

## Measurements

Give a single quantity a labeled field with units. Keep the live result in the same reading order on a phone. Most conversions start with a common pair. The pair shortcuts and swap button change the units and preserve the amount. Use the same draft in Text mode when a file, selection or full editor is useful.

Derive valid choices from each tool’s schema. Spell out similar symbols such as nm and nmi, MB and MiB, US and Imperial gallons. Preserve the entered digits in the source row, mark rounded conversions, and keep the result, clipboard and exported CSV in sync. The significant digits setting applies to converted values. Default to automatic precision and never base a new calculation on a rounded display value. Only preferences belong in storage.

Currency uses fixed example rates. Show an explanation before input, include it in copies and identify the rates as illustrative in the CSV. Avoid presenting any calculated amount as a current quote.

## Feeds

Use the [feed reader](../apps/web/components/renderers/feed-preview.tsx) for RSS, Atom, JSON Feed, OPML and merged articles. Show the feed title and match count before entries. Filter locally, keep each entry expandable, and offer a separate link copy action. Display embedded content as text. Avoid fetching URLs from pasted feeds.

Edit entries as rows or paste a JSON array. Preview the actual generated XML. Keep the complete source and download available while filtering. Carry XML into validation and parsing in the current tab. Link malformed XML to the source location and send a parsed document to the JSON explorer. Label examples whose timestamps vary.

## Generated graphics

Keep a generated logo, QR code, barcode or illustration visible while editing. Use [the artwork controls](../apps/web/components/renderers/artwork-actions.tsx) for standalone generated SVGs. Show exact dimensions at each available scale, independent of panel width and zoom. Offer a lossless SVG source and download alongside PNG. Keep the scale when editing, discard results from old scans and retain a vector download if a raster would use too much memory. For transparent illustrations, show a checkerboard and offer light and dark backdrops. Keep them out of the export. Show URL lists as text.

Test QR readability locally at the selected resolution. Decode the pixels on white in a disposable worker. Only the success flag returns to the interface. Avoid echoing encoded information, which can include contact details or passwords. Remind developers to check the printed code on a real device.

Give published SVG examples a picture, expandable highlighted source and a copy action for the full file. Use an isolated image for the picture. Keep the source in the static page. Verify generated artwork with both file and pixel checks, including transparent backgrounds, narrow previews and a round trip through a QR reader.

## Moving between tools

Offer a labeled action beside the current result. Use the source values associated with that result and hide the action during edits, processing or errors. Keep input and options out of links and persistent history. A transfer has a one-use, opaque identifier and expires after one minute.

For explicit JSON and CSV workflows, show the browser Back hint next to the action. Associate each history entry with its own opaque marker. Keep at most eight inactive steps in this tab’s memory, each for five minutes after leaving the step. Restore the document, view and settings only at the matching tool. Clear the snapshot on use, expiry or page exit. Save the latest edits when moving Back and Forward between linked steps. Keep cleared documents empty. Test both sides of a schema comparison, typed CSV columns, a query and a full reload.

## Original text files

Keep byte operations separate from decoded text. Inspect the signature before interpreting the file, highlight the exact prefix and offer a copy with only the chosen prefix stripped. Require a choice when the first four bytes fit both UTF-32LE and UTF-16LE followed by NUL. Preserve all following bytes, including line breaks, embedded marks and malformed sequences. Offer UTF-8 conversion as a separate action for decodable files. Keep the pasted-text mode explicit about removing every matching character and report the count. Test actual downloads after changing files and clearing a pending read.

## Alternate input modes

Keep the workspace inside the mode tabs. Examples, field documentation and related tools remain visible outside the tab panels. Following a section link leaves the current mode and its inputs untouched. Loading an example returns to the primary editor after any replacement confirmation. Cancel keeps the active panel, text draft and original file. When returning to the other mode, retain its file or suite and scope keyboard shortcuts to the visible workspace.

## Calendar dates and timestamps

Keep a calendar value independent of the browser time zone. In Date to Words, show which UTC day was used. Preserve the written day for an ISO date or an ISO time without an offset. Respect explicit offsets. Validate civil dates before any automatic rollover. For decimal timestamps, describe how the unit was chosen and permit an override. Reflect the interpreted day in the picker until the visitor begins an edit. Changing the date is explicit and reversible. Keep the formal, month-first and day-first forms separately copyable and include all three in the text export.

## Single numbers and explanations

Use a numeric keyboard for the common case. Keep pasted lines separate so that two rows can never change into one valid integer. Offer steps between safe integers and keep text editing and file uploads one switch away. Preserve signed input when changing views. Display a written explanation of the result before an optional illustration. In Prime Checker, show the existing factor pair for a composite value and let visitors group 4 to 144 items with an exact count of leftovers. Changing the grouping does not change the result, the export or the value sent to Prime Factorization.

## Release checks and usage data

Explain what happens to inputs, preferences, linked drafts and usage counters within the documentation. Keep this disclosure keyboard accessible before hydration. The tool counter sends an event name, public tool ID and category. The command palette sends a match or empty outcome. Omit credentials and the referrer on both kinds of requests. This scope covers those counters. Ordinary page requests, the contact form and externally opened links have their own behavior.

Use the shared Playwright fixture in `apps/web/e2e/browser-test.ts` for all browser checks. Both modes suppress Cloudflare browser reports. The default fixture also intercepts synthetic tool usage and command palette reports. Use `observeEvents` to inspect those event bodies with local route handlers. Retain separate assertions for navigation and result contents. Ordinary page and asset requests still reach the selected site with a test label. Use the [filtered traffic report](../README.md#separating-release-checks-from-traffic) for production HTTP counts.

## Catalog recovery

Validate the catalog before publishing it to search. It must have populated categories, usable IDs and complete search fields. If the request fails or stalls, including while reading the response, use the matching local catalog bundle in English. The same ranking and keyword data apply. Load it only on failure. If neither catalog is available, preserve the query and make Retry keyboard accessible. Ignore delayed responses after the request deadline.

## Recovering the code editor

Retry a failed editor script once. The two preloaded scripts use a fixed second URL on the same origin because a failed preload can be reused. Ordinary modules retry the original URL. Load Monaco’s message plugin as a direct dependency as well, so a persistent failure reaches the fallback. Check for one request per successful module and at most two when interrupted. Share the result across input and output panels. Keep the plain text field focused while someone is typing, even if the syntax editor finishes loading. Replace it on blur. When recovery fails, keep the plain text editor, show the fallback notice and offer the same tool in a fresh tab. Leave the original tab and its draft intact.

## Sharing images

Use a short task description on directory, category, related and sharing cards. Prefer one complete sentence. Keep more detail in the workspace. Cards grow to fit text, including translated summaries. The catalog checks measure clipping after the fonts load. A unit check compares the English summaries to the text used for sharing.

Give each public page a 1200 × 630 PNG. Use the terminal mark, graphite background, tool icon and category color from the site. Keep titles intact, use a complete sentence and include the reading time for a guide. Render from the public catalog, the guide metadata and the local Geist font. The export check verifies that each page publishes the right image for both Open Graph and Twitter and that each file is complete and unique. Exercise images on the deployed origin, including on previews. Keep sitemap modification dates tied to significant content and link edits. Use the UTC publication date, keeping it stable across rebuilds.

## Linking to worked examples

Link to a published example using the canonical tool URL and an anchor derived only from its public title. Keep titles stable when editing example content. Use the same duplicate and punctuation handling as guide section links. The target keeps the examples heading and the link back to the tool visible. Hash navigation selects a tab and leaves current work intact. Loading the example, changing the mode and replacing user input require explicit actions.

Offer the public link as selectable text if a clipboard write is denied. For other clipboard errors, keep the source in place and give feedback without disclosing content or file names.

The published histogram shares its labeled bins with the result viewer. Keep the example independent of that viewer’s download. Display the text report as soon as processing completes, including while the optional visualization loads. Keep Copy and Download tied to the complete report.

After building, run `pnpm --filter @utils-live/web test:e2e:examples` for a full local check. It opens each exported fragment at 320 CSS pixels, confirms the selected tab and return link are visible and compares the copied URL with the public address. Each page uses a private test clipboard so simultaneous copies stay independent.

## Missing pages and failed renders

When a link goes missing, keep a real HTTP 404 with a noindex directive and a single heading. Offer a path to the directory, guides and several tools before JavaScript runs. After hydration the directory link becomes a search field of the same height. Resolve the query locally, cancel pending navigation when the visitor edits the search or leaves the field, and leave the missing path out of the next request’s referrer.

The exported file uses [Next.js global-not-found](https://nextjs.org/docs/app/api-reference/file-conventions/not-found). Keep it separate from ordinary page bundles. The option is experimental, so retain the export audit and test the response and links on Cloudflare after framework changes. Localized missing pages and client failures share the same small recovery frame. Render error boundaries with client messages alone, move focus to the heading and offer an explicit retry. Keep exception text out of production UI.
