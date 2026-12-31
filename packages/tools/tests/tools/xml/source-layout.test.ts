import { describe, expect, it } from "vitest";
import { executeTool } from "../../../src/core/executor";
import {
  xmlFormatter,
  xmlMinify,
  xmlToCsv,
  xmlToJson,
  xmlToYaml,
  xmlXpath,
  xmlDiff,
  xmlEscape,
  xmlValidator,
} from "../../../src/tools/xml";

describe("XML layout and text integrity", () => {
  it.each([
    "<p>  Read <b>this</b> first.  </p>",
    "<p><b>First</b> <i>last</i></p>",
    "<p>\n  <b>First</b> and <i>last</i>\n</p>",
    "<p>  </p>",
    "<note><![CDATA[<!-- literal -->]]> &amp; &#x20; </note>",
    "<x a='x > y' b='&quot;'>000000000000000000001</x>",
    '<a xml:space="preserve">\n <b>\n   <c/>\n </b>\n</a>',
  ])("retains significant content in %s", async (input) => {
    for (const tool of [xmlFormatter, xmlMinify]) {
      expect(await executeTool(tool, { input })).toMatchObject({
        success: true,
        data: { output: input },
      });
    }
  });

  it("preserves sibling order, declaration, DOCTYPE, entities and processing instructions", async () => {
    const header =
      '<?xml version="1.0"?>\n<!DOCTYPE feed [<!ENTITY title "headline">]>\n<?style custom info?>';
    const body = "<feed><a>07</a><b>&title;</b><a>1.00</a></feed>";
    const input = header + "\n" + body;
    const formatted = await executeTool<{ output: string }>(xmlFormatter, {
      input,
    });
    if (!formatted.success) throw new Error(formatted.error.message);
    expect(formatted.data.output).toBe(
      header + "\n<feed>\n  <a>07</a>\n  <b>&title;</b>\n  <a>1.00</a>\n</feed>"
    );
    expect(
      await executeTool(xmlMinify, { input: formatted.data.output })
    ).toMatchObject({ data: { output: header.replaceAll("\n", "") + body } });
  });

  it("toggles comments and declaration independently of CDATA and xml-stylesheet instructions", async () => {
    const declaration = '<?xml version="1.0"?>';
    const style = '<?xml-stylesheet href="a.css"?>';
    const data = "<![CDATA[<!--literal-->]]>";
    const input = declaration + style + "<x><!--comment-->" + data + "</x>";
    expect(await executeTool(xmlMinify, { input })).toMatchObject({
      data: { output: declaration + style + "<x>" + data + "</x>" },
    });
    expect(
      await executeTool(
        xmlMinify,
        { input },
        { removeComments: false, preserveDeclaration: false }
      )
    ).toMatchObject({
      data: { output: style + "<x><!--comment-->" + data + "</x>" },
    });
  });

  it("resets inherited whitespace preservation at xml:space default", async () => {
    const input =
      '<x xml:space="preserve">\n <y xml:space="default">\n   <z/>\n </y>\n</x>';
    expect(await executeTool(xmlMinify, { input })).toMatchObject({
      data: {
        output:
          '<x xml:space="preserve">\n <y xml:space="default"><z/></y>\n</x>',
      },
    });
  });

  it("retains one record for each repeated text leaf and keeps codes intact", async () => {
    const input =
      "<root><id>007</id><id>9007199254740993</id><id>1.00</id></root>";
    expect(await executeTool(xmlToCsv, { input })).toMatchObject({
      data: {
        output: "#text\n007\n9007199254740993\n1.00",
        rowCount: 3,
        columnCount: 1,
      },
    });
  });

  it("retains text-only rows alongside rows with attributes", async () => {
    const input = '<root><id>007</id><id kind="pa,id">008</id></root>';
    expect(await executeTool(xmlToCsv, { input })).toMatchObject({
      data: {
        output: '#text,@_kind\n007,\n008,"pa,id"',
        rowCount: 2,
        columnCount: 2,
      },
    });
  });

  it.each(["<a><b></a>", "<a/><b/>", "<root disabled/>"])(
    "refuses to silently fix malformed XML %s",
    async (input) => {
      expect(await executeTool(xmlValidator, { input })).toMatchObject({
        data: { valid: false },
      });
      for (const tool of [xmlFormatter, xmlMinify]) {
        expect(await executeTool(tool, { input })).toMatchObject({
          success: false,
          error: { code: "XML_PARSE_ERROR" },
        });
      }
    }
  );

  it.each(["\u0000", "\u000b", "\udaff", "\uffff"])(
    "locates invalid XML 1.0 characters on the original line",
    async (character) => {
      const input = "<p>🦊\r\na" + character + "</p>";
      expect(await executeTool(xmlValidator, { input })).toMatchObject({
        data: { valid: false, line: 2, column: 2 },
      });
      expect(await executeTool(xmlEscape, { input })).toMatchObject({
        success: false,
        error: { line: 2, column: 2 },
      });
    }
  );

  it("keeps supplementary characters and XML whitespace intact", async () => {
    expect(await executeTool(xmlEscape, { input: "🦊\t &\r\n" })).toMatchObject(
      { data: { output: "🦊\t &amp;\r\n" } }
    );
  });

  it.each([
    ["<a/> trailing text", 1, 6],
    ["<a/>\r\n   text <!--end-->", 2, 4],
    ["<a/> <![CDATA[orphan]]>", 1, 6],
    ['<a x="<bad>"/>', 1, 7],
  ] as const)(
    "rejects unpreservable data in %s with an original-source location",
    async (input, line, column) => {
      expect(await executeTool(xmlValidator, { input })).toMatchObject({
        data: { valid: false, line, column },
      });
      for (const result of [
        await executeTool(xmlFormatter, { input }),
        await executeTool(xmlFormatter, { input }, { ignoreAttributes: true }),
        await executeTool(xmlFormatter, { input }, { preserveOrder: false }),
        await executeTool(xmlMinify, { input }),
        await executeTool(xmlToCsv, { input }),
        await executeTool(xmlToJson, { input }),
        await executeTool(xmlToYaml, { input }),
        await executeTool(xmlXpath, { input }),
      ])
        expect(result).toMatchObject({
          success: false,
          error: { code: "XML_PARSE_ERROR", line, column },
        });
    }
  );
  it("allows comments and processing instructions after an empty root", async () => {
    const input = '<a x="&lt;ok>"/>\n<!--end-->\n<?note done?>';
    expect(await executeTool(xmlValidator, { input })).toMatchObject({
      data: { valid: true },
    });
    expect(await executeTool(xmlFormatter, { input })).toMatchObject({
      data: { output: input },
    });
  });
  it("keeps spaces and explicit empty repeated text cells when exporting rows", async () => {
    const input = "<root><id> 007 </id><id/><id>9</id></root>";
    expect(await executeTool(xmlToCsv, { input })).toMatchObject({
      data: { output: '#text\n" 007 "\n""\n9', rowCount: 3 },
    });
    const rows = '<root>\n<id code=" 012 "> 007 </id>\n<id>14</id>\n</root>';
    expect(await executeTool(xmlToCsv, { input: rows })).toMatchObject({
      data: { output: '#text,@_code\n" 007 "," 012 "\n14,' },
    });
  });

  it("preserves zero padding, unsafe IDs and trailing decimal places in conversions and comparisons", async () => {
    const input =
      "<r><v>007</v><v>9007199254740992</v><v>1.00</v><v>42</v><v>true</v></r>";
    expect(
      await executeTool(xmlToJson, { input }, { indent: 0 })
    ).toMatchObject({
      data: { output: '{"r":{"v":["007","9007199254740992","1.00",42,true]}}' },
    });
    expect(await executeTool(xmlToYaml, { input })).toMatchObject({
      data: {
        output:
          "r:\n  v:\n    - '007'\n    - '9007199254740992'\n    - '1.00'\n    - 42\n    - true\n",
      },
    });
    expect(
      await executeTool(xmlDiff, {
        input1: input,
        input2: input.replace("007", "7"),
      })
    ).toMatchObject({
      data: {
        identical: false,
        differences: [{ oldValue: "007", newValue: 7 }],
      },
    });
    expect(
      await executeTool(xmlDiff, { input1: "<x/>", input2: "<x/> lost" })
    ).toMatchObject({ success: false, error: { code: "XML_PARSE_ERROR" } });
  });
});
