import { describe, expect, it } from "vitest";
import { XMLValidator } from "fast-xml-parser";
import { executeTool } from "../../../src/core/executor";
import type { Tool } from "../../../src/types";
import {
  svgColorChanger,
  svgFormatter,
  svgOptimizer,
  svgPathEditor,
  svgSpriteGenerator,
  svgToBase64,
  svgToCss,
  svgToDataUri,
  svgToJpg,
  svgToPngConverter,
  svgViewer,
} from "../../../src/tools/svg";
import { rasterSource } from "../../../src/tools/svg/svg-viewport";

async function run(
  tool: Tool,
  input: string,
  options?: unknown
): Promise<string> {
  const result = await executeTool<{ output: string }>(
    tool,
    { input },
    options
  );
  if (!result.success) throw new Error(result.error.message);
  return result.data.output;
}

describe("SVG source preservation", () => {
  const drawing =
    '<svg xmlns="http://www.w3.org/2000/svg" aria-label="Lee\'s  50%20 (red)">\n<text fill="#aabbcc">Café  A&amp;B?#</text>\n</svg>';
  it("round-trips Unicode XML, quotes, percent escapes and spacing through image URIs", async () => {
    const uri = await run(svgToDataUri, drawing);
    expect(uri).toMatch(/^data:image\/svg\+xml,%3Csvg/);
    expect(uri).not.toMatch(/[\s"'()?#]/);
    expect(decodeURIComponent(uri.split(",")[1]!)).toBe(drawing);
    const base64 = await run(svgToBase64, drawing);
    const binary = atob(base64.split(",")[1]!);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    expect(new TextDecoder().decode(bytes)).toBe(drawing);
    for (const method of ["mask-image", "background-image", "content"]) {
      const output = await run(svgToCss, drawing, { method });
      expect(output).toContain('url("' + uri + '")');
    }
  });

  it.each([
    "<svg><circle></svg>",
    "<div><svg/></div>",
    "<svg/><svg/>",
    "<!-- <svg/> -->",
    "<svg-icon/>",
  ])("rejects malformed or non-SVG documents %s", async (input) => {
    for (const tool of [
      svgFormatter,
      svgOptimizer,
      svgToCss,
      svgToDataUri,
      svgToBase64,
      svgToPngConverter,
      svgToJpg,
    ]) {
      expect((await executeTool(tool, { input })).success, tool.meta.id).toBe(
        false
      );
    }
  });

  const text =
    '<text xml:space="preserve">  a <tspan>A</tspan> <tspan>B</tspan>\n  c  </text>';
  const style = "<style><![CDATA[.icon > path { fill: #aabbcc; }]]></style>";
  it("keeps text runs, CDATA, attribute spacing and embedded greater-than signs intact", async () => {
    const source = '<svg><g aria-label="A >  B">' + text + style + "</g></svg>";
    for (const tool of [svgOptimizer, svgFormatter]) {
      const output = await run(tool, source);
      expect(output).toContain(text);
      expect(output).toContain(style);
      expect(output).toContain('aria-label="A >  B"');
      expect(XMLValidator.validate(output)).toBe(true);
      expect(await run(tool, output)).toBe(output);
    }
  });

  it("shortens only complete paint values and keeps labels, references, and alpha", async () => {
    const source =
      '<svg aria-labelledby="label"><title id="label">#aabbcc</title><defs><linearGradient id="aabbcc"><stop stop-color="#ffcc00"/></linearGradient></defs><path fill="url(#aabbcc)" stroke="#ffffff80"/><use href="#aabbcc"/></svg>';
    expect(await run(svgOptimizer, source)).toBe(
      source.replace("#ffcc00", "#fc0")
    );
  });

  it("removes a hidden leaf without consuming the next shape or its closing tag", async () => {
    const input =
      '<svg><path display="none"/><g><circle fill="#FF0000"/></g><path visibility="hidden" id="outline"/></svg>';
    expect(await run(svgOptimizer, input)).toBe(
      '<svg><g><circle fill="#F00"/></g><path visibility="hidden" id="outline"/></svg>'
    );
    expect(
      await run(svgOptimizer, input, {
        shortenColors: false,
        removeHiddenElements: false,
      })
    ).toBe(input);
  });

  it("changes paints in source order while preserving text, selectors and gradient IDs", async () => {
    const input =
      '<svg><style>#red { fill: red; }</style><defs><linearGradient id="red"><stop stop-color="RED"/></linearGradient></defs><text style="stroke: red !important;fill:url(#red)">red</text><rect fill="red" stroke="darkred"/></svg>';
    const options = { fromColor: "red", toColor: "#99aabb" };
    const once = input.replace("fill: red", "fill: #99aabb");
    expect(
      await run(svgColorChanger, input, { ...options, replaceAll: false })
    ).toBe(once);
    const expected = once
      .replace('"RED"', '"#99aabb"')
      .replace("stroke: red", "stroke: #99aabb")
      .replace('fill="red"', 'fill="#99aabb"');
    expect(await run(svgColorChanger, input, options)).toBe(expected);
  });

  it("leaves longer hex values untouched and rejects a declaration pasted as a color", async () => {
    const input = '<svg><rect fill="#fff" stroke="#ffffff"/></svg>';
    expect(
      await run(svgColorChanger, input, { fromColor: "#fff", toColor: "blue" })
    ).toBe('<svg><rect fill="blue" stroke="#ffffff"/></svg>');
    await expect(
      run(svgColorChanger, input, {
        fromColor: "#fff",
        toColor: "blue; stroke: black",
      })
    ).rejects.toThrow(/color/);
  });
});

describe("SVG viewport and symbols", () => {
  it("reads only root dimensions and accepts negative, comma-separated viewBox coordinates", async () => {
    const input =
      '<svg viewBox="-2,-3,24,12"><rect stroke-width="3" width="6" height="4"/></svg>';
    const raster = rasterSource(input, 2);
    expect(raster).toMatchObject({ width: 48, height: 24 });
    expect(raster.svg).toContain('width="48" height="24"');
    expect(raster.svg).toContain('viewBox="-2,-3,24,12"');
    expect(raster.svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    const html = await run(svgViewer, input);
    expect(html).toContain("ViewBox: -2,-3,24,12");
    expect(html).not.toContain("Width:");
    expect(html).not.toContain("Height:");
  });

  it.each([
    ['width="100%" height="100%" viewBox="0 0 50 20"', 50, 20],
    ['width="1em" height="1em" viewBox="0 0 24 24"', 24, 24],
    ['width="200px" viewBox="0 0 50 20"', 200, 80],
    ["height='80' viewBox='0 0 50 20'", 200, 80],
    ['width="1in" height="36pt"', 96, 48],
    ['width=".01" height="12"', 1, 12],
  ] as const)("uses intrinsic dimensions for %s", (attrs, width, height) => {
    const { svg, ...size } = rasterSource("<svg " + attrs + "/>");
    expect(size).toEqual({ width, height });
    expect(XMLValidator.validate(svg)).toBe(true);
  });

  it("scales the source drawing before decoding at high resolution", () => {
    const input = '<svg width="16" height="8"><path d="M0 0L16 8"/></svg>';
    const raster = rasterSource(input, 3);
    expect(raster).toMatchObject({ width: 48, height: 24 });
    expect(raster.svg).toContain('viewBox="0 0 16 8"');
    expect(raster.svg).toContain('width="48" height="24"');
    expect(raster.svg).not.toContain('width="16"');
  });

  it.each([
    'width="0"',
    'viewBox="0 0 -10 40"',
    'viewBox="0,,24,24"',
    'viewBox="0 0 1000000 2000000"',
  ])(
    "rejects unusable raster sizes before creating a canvas %s",
    async (attrs) => {
      for (const tool of [svgToPngConverter, svgToJpg]) {
        expect(
          (await executeTool(tool, { input: "<svg " + attrs + "/>" })).success
        ).toBe(false);
      }
    }
  );

  it("keeps inherited paint, single-quoted viewBox and symbol references", async () => {
    const result = await executeTool<{ output: string }>(svgSpriteGenerator, {
      icons: [
        {
          id: "small",
          svg: "<svg viewBox='-1 0 16 12' fill='none'><path d='M0 0'/></svg>",
        },
        {
          id: "wide",
          svg: '<svg width="60" height="30"><rect width="5" height="3"/></svg>',
        },
      ],
    });
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output).toContain(
      'id="small" viewBox="-1 0 16 12" fill=\'none\''
    );
    expect(result.data.output).toContain('id="wide" viewBox="0 0 60 30"');
    expect(result.data.output).toContain('href="#wide"');
    expect(XMLValidator.validate(result.data.output)).toBe(true);
  });

  it("preserves IDs with double hyphens without breaking the XML comments", async () => {
    const result = await executeTool<{ output: string }>(svgSpriteGenerator, {
      icons: [{ id: "tab--open", svg: "<svg/>" }],
    });
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output).toContain('id="tab--open"');
    expect(result.data.output).toContain('href="#tab-%2Dopen"');
    expect(XMLValidator.validate(result.data.output)).toBe(true);
  });

  it("reports conflicting IDs across symbols and nested definitions", async () => {
    const svg = '<svg><linearGradient id="fade"/></svg>';
    for (const icons of [
      [
        { id: "same", svg: "<svg/>" },
        { id: "same", svg: "<svg/>" },
      ],
      [
        { id: "a", svg },
        { id: "b", svg },
      ],
      [{ id: "fade", svg }],
    ]) {
      const result = await executeTool(svgSpriteGenerator, { icons });
      if (result.success) throw new Error("Expected an ID conflict");
      expect(result.error.message).toContain("Duplicate SVG ID");
    }
  });
});

describe("compact SVG path data", () => {
  it("expands implicit lines, decimals and signed exponents while preserving relative commands", async () => {
    const output = await run(svgPathEditor, "m.1-.5 3e1,2e-2 5 6t7 8z");
    expect(output).toContain("Total commands: 5");
    expect(output).toContain("[2] l 3e1 2e-2");
    expect(output).toContain("l: 2 (Line to (relative))");
    expect(output).toContain("Has curves: Yes");
    expect(output).toContain("Closed path: Yes");
  });
  it("handles compact arc flags, repeated arcs and an unclosed subpath", async () => {
    const output = await run(
      svgPathEditor,
      "M0 0 A5 5 0 0110 7 3 4 0 1 0 5 6 Z M1 1h2"
    );
    expect(output).toContain("A 5 5 0 0 1 10 7");
    expect(output).toContain("A: 2 (Arc (absolute))");
    expect(output).toContain("Closed path: No");
  });
  it.each([
    "nonsense",
    "L1 2",
    "M0,0L3",
    "M0,,1",
    "M0 0 1 2,",
    "M0 0 Z 3",
    "M0 0X3 4",
    "M1e999 2",
    "M0 0A3 3 0 2 1 5 6",
  ])("rejects invalid path data %s", async (input) => {
    expect((await executeTool(svgPathEditor, { input })).success).toBe(false);
  });

  it("keeps namespaced text runs intact when indenting and optimizing", async () => {
    const opening =
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:s="http://www.w3.org/2000/svg">';
    const text =
      "<s:text>Part<s:tspan>2</s:tspan>done<s:tspan>!</s:tspan> <s:tspan>Now</s:tspan></s:text>";
    const input = opening + text + "</svg>";
    expect(await run(svgFormatter, input)).toBe(
      opening + "\n  " + text + "\n</svg>"
    );
    expect(await run(svgOptimizer, input)).toBe(input);
  });

  it("changes paints inside namespaced CDATA styles without touching text, comments or selectors", async () => {
    const input =
      '<svg xmlns:s="http://www.w3.org/2000/svg"><s:style><![CDATA[/* red */ #red > .icon { fill: red; stroke: red !important; }]]></s:style><text><![CDATA[red]]></text><rect fill="red"/></svg>';
    const options = { fromColor: "red", toColor: "blue" };
    const once = input.replace("fill: red", "fill: blue");
    expect(
      await run(svgColorChanger, input, { ...options, replaceAll: false })
    ).toBe(once);
    expect(await run(svgColorChanger, input, options)).toBe(
      once
        .replace("stroke: red", "stroke: blue")
        .replace('fill="red"', 'fill="blue"')
    );
  });
  it.each([
    "<svg/> <![CDATA[outside]]>",
    "<![CDATA[before]]><svg/>",
    '<svg><path aria-label="<draft>"/></svg>',
  ])("rejects non-document text or broken attributes in %s", async (input) => {
    for (const tool of [
      svgFormatter,
      svgOptimizer,
      svgToBase64,
      svgToDataUri,
      svgToPngConverter,
      svgToJpg,
    ]) {
      expect((await executeTool(tool, { input })).success, tool.meta.id).toBe(
        false
      );
    }
  });
  it.each([
    ["fade", "f&#97;de"],
    ["fade", "f&#x61;de"],
    ["a&b", "a&amp;b"],
    ["🟢", "&#x1F7E2;"],
  ])(
    "compares parsed symbol IDs against nested definitions for %s",
    async (id, encoded) => {
      const result = await executeTool(svgSpriteGenerator, {
        icons: [
          { id, svg: '<svg><linearGradient id="' + encoded + '"/></svg>' },
        ],
      });
      if (result.success) throw new Error("The XML IDs are equal");
      expect(result.error.message).toContain("Duplicate SVG ID");
    }
  );
  it("retains original reference spelling and decodes ID entities only once", async () => {
    const svg = '<svg><linearGradient id="f&amp;#97;de"/></svg>';
    const result = await executeTool<{ output: string }>(svgSpriteGenerator, {
      icons: [{ id: "fade", svg }],
    });
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output).toContain('id="f&amp;#97;de"');
  });
});
