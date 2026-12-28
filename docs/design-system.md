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

Put actions that provide input in the input header. Only read the clipboard in response to a Paste action. A late clipboard result must never replace a newer edit. Label examples as such and wait for an explicit action to load one. Reserve the filled Copy action for a real output. Show byte counts only for a matching execution. Use text and an icon for a validation verdict.

The shared preferences include only text size, line numbers and wrapping. They apply to live editors. The code editor uses the pinned Monaco package and matching workers, copied to versioned public assets by the web package’s predev and prebuild scripts. Run the package scripts for development and production builds. Keep the textarea usable during loading or if a request fails. Never replace it while it has focus.

## Reviewing a change

Check narrow phones at 320px, larger phones, tablets and a wide desktop. Check both themes, manual theme overrides, keyboard navigation, reduced motion and visible focus. Aim for at least 4.5:1 text contrast and 44px touch targets. Use synthetic inputs for screenshots. Check empty, waiting, valid, error and recovery states.

Run the relevant tests in [e2e](../apps/web/e2e), then build the static export and run `python3 scripts/check-export.py` from `apps/web`. Keep the export size limits intact. Verify the deployed preview and production release against their respective commit IDs.
