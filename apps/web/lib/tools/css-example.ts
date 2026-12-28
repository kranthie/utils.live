export const designs = {
  "css/gradient-generator": "gradient",
  "css/box-shadow": "shadow",
  "css/border-radius": "rounded",
  "css/grid-generator": "grid-container",
  "css/flexbox-generator": "flex-container",
} as const;

export type Design = keyof typeof designs;

export function isCssDesigner(toolId: string): toolId is Design {
  return Object.hasOwn(designs, toolId);
}

export interface CssExample {
  css: string;
  markup: string;
  html: string;
}

// Only generated styles and fixed sample elements belong in this document.
// Each user-controlled value is checked by the engine. Reject style terminators
// here too, then disable scripts and network access in the standalone file.
export function cssExample(
  id: Design,
  data: Record<string, unknown>
): CssExample {
  const css = data.css ?? data.output;
  if (typeof css !== "string" || /[<>]/.test(css))
    throw new Error("Invalid stylesheet.");
  const name = designs[id];
  const layout = name === "flex-container" || name === "grid-container";
  let markup = '<div class="' + name + '"></div>';
  if (layout) {
    const kind = name === "flex-container" ? "flex" : "grid";
    const item = '  <div class="' + kind + '-item">Item [0-9]+</div>\\n';
    if (
      typeof data.html !== "string" ||
      !new RegExp(
        '^<div class="' + name + '">\\n(?:' + item + "){1,144}</div>$"
      ).test(data.html)
    ) {
      throw new Error("Invalid layout example.");
    }
    markup = data.html;
  }
  const demo = layout
    ? "." + name + " { min-height: 100%; }"
    : name === "gradient"
      ? ".gradient { width:100%; height:100%; border-radius: 10px; }"
      : name === "shadow"
        ? ".shadow { width: min(70%, 17rem); height: min(55%, 10rem); border-radius: 12px; background-color: #fff; }"
        : ".rounded { width: min(75%, 19rem); height: min(66%, 12rem); background-color: #0f766e; }";
  const html = [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    "  <meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'\">",
    "  <title>CSS example</title>",
    "  <style>",
    "    * { box-sizing: border-box; }",
    "    body { margin: 0; padding: 1rem; height: 100dvh; font: 500 1rem/1.5 system-ui, sans-serif; }",
    ...(layout ? [] : ["    body { display: grid; place-items: center; }"]),
    "    " + demo,
    ...(layout
      ? [
          "    ." +
            (name === "grid-container" ? "grid" : "flex") +
            "-item { display: grid; place-items: center; box-shadow: inset 0 0 0 1px #ffffff66; }",
        ]
      : []),
    "",
    ...css.split("\n").map((line) => (line ? "    " + line : "")),
    "  </style>",
    "</head>",
    "<body>",
    ...markup.split("\n").map((line) => "  " + line),
    "</body>",
    "</html>",
  ].join("\n");
  return { css, markup, html };
}
