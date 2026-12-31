import { describe, it, expect } from "vitest";
import { executeTool } from "../../../src/core/executor";
import {
  jsFormatter,
  jsMinify,
  tsMinify,
  pythonFormatter,
  mdFormatter,
  graphqlFormatter,
  graphqlMinify,
  batchMinify,
  commentStripper,
  codeComplexity,
  deadCodeFinder,
  syntaxHighlighter,
  lineCounter,
  xmlMinifyCode,
  jsonMinifyCode,
} from "../../../src/tools/code";

describe("JavaScript source boundaries", () => {
  it("keeps template punctuation literal and for headers together", async () => {
    const input = "for(let i=0;i<3;i++){console.log(\x60x  $" + "{i}:;;\x60)}";
    expect(await executeTool(jsFormatter, { input })).toMatchObject({
      success: true,
      data: {
        output:
          "for(let i=0;i<3;i++) {\n  console.log(\x60x  $" + "{i}:;;\x60);\n}",
      },
    });
  });
  it("only adds inferred semicolons when requested", async () => {
    const input = 'function note(){return "a;}"}';
    expect(
      await executeTool(
        jsFormatter,
        { input },
        { semicolons: false, indent: 4 }
      )
    ).toMatchObject({
      data: { output: 'function note() {\n    return "a;}"\n}' },
    });
  });
  it.each([
    [
      'const url = "https://example.test/a  b"; // end',
      'const url="https://example.test/a  b";',
    ],
    [
      'const r = /[{}] a b/; /*test*/ r.test("x")',
      'const r=/[{}] a b/;r.test("x")',
    ],
    [
      'function get(){return\n"ok"}\nlet x = 1\nlet y = 2',
      'function get(){return;"ok"}let x=1;let y=2',
    ],
    ["const v = a + +b - -c;", "const v=a+ +b- -c;"],
    ["const s = 1 .toString();", "const s=1 .toString();"],
    ["const label = \x60  A  B\x60;", "const label=\x60  A  B\x60;"],
    [
      "#!/usr/bin/env node\n// note\nconst v = 1;",
      "#!/usr/bin/env node\nconst v=1;",
    ],
  ])("minifies without changing source tokens in %s", async (input, output) => {
    expect(await executeTool(jsMinify, { input })).toMatchObject({
      success: true,
      data: { output },
    });
  });
  it("preserves object values, quoted type names and comparisons when erasing type annotations", async () => {
    const input =
      'const obj: Config = {a: null, b: "name: string"}; const flag = low < current > high;';
    expect(await executeTool(tsMinify, { input })).toMatchObject({
      data: {
        output:
          'const obj={a:null,b:"name: string"};const flag=low<current>high;',
      },
    });
  });
  it.each([
    [
      "function f(arg: Item = {a:1, b: null, c:false}){return arg;}",
      "function f(arg={a:1,b:null,c:false}){return arg;}",
    ],
    ["const value = identity<string>(item);", "const value=identity(item);"],
    ["const value = item < limit > (next);", "const value=item<limit>(next);"],
    [
      'const get = (name?: string): string => name ?? "guest";',
      'const get=(name)=>name??"guest";',
    ],
    [
      'import { User as Person } from "types"; const user: Person = input as Person;',
      'import{User as Person}from"types";const user=input;',
    ],
  ])("keeps TypeScript expression boundaries in %s", async (input, output) => {
    expect(await executeTool(tsMinify, { input })).toMatchObject({
      data: { output },
    });
  });
  it("takes a switch opener from the token stream, ignoring braces in comments", async () => {
    const input = "switch(x /* { */){case 1:break;default:break;}";
    expect(await executeTool(jsFormatter, { input })).toMatchObject({
      data: {
        output: "switch(x /* { */) {\n  case 1:break;\n  default:break;\n}",
      },
    });
  });
  it("also recognizes classic non-module JavaScript", async () => {
    const input = "function fn(arg, arg) { return arg; }";
    expect(await executeTool(jsMinify, { input })).toMatchObject({
      data: { output: "function fn(arg,arg){return arg;}" },
    });
  });
  it("supports generic functions with custom return types", async () => {
    const input =
      "interface Item { extra: { size:number } } function wrap<T>(item:T): T { return item; }";
    expect(await executeTool(tsMinify, { input })).toMatchObject({
      data: { output: "function wrap(item){return item;}" },
    });
  });
  it("declines unsupported TypeScript constructs instead of returning broken JavaScript", async () => {
    expect(
      (await executeTool(tsMinify, { input: "enum Color { Blue, Red }" }))
        .success
    ).toBe(false);
  });
  it("counts else-if and nullish coalescing once and reports nested arrow functions independently", async () => {
    const input =
      'function score(x: Item){ if(x) return x?.count ?? 1; else if(false) return "? &&"; return rows.map(v=>v ? 1 : 0); }';
    expect(await executeTool(codeComplexity, { input })).toMatchObject({
      data: {
        totalComplexity: 7,
        functions: [
          { name: "score", complexity: 4 },
          { name: "anonymous", complexity: 2 },
        ],
      },
    });
  });
  it.each([
    ["const id=1; function get(id){return id;} get(5);", ["id"]],
    [
      "const label=1; function outer(){ const label=2; return label;} outer();",
      ["label"],
    ],
    ["show(); function show(){ if(ok){var n=2;} return n; }", []],
    ["const name='A'; export { name as title };", []],
  ])(
    "resolves references in the declaring scope in %s",
    async (input, unusedVariables) => {
      expect(await executeTool(deadCodeFinder, { input })).toMatchObject({
        data: { unusedFunctions: [], unusedVariables },
      });
    }
  );
  it("ignores property labels and direct exports but keeps references inside templates", async () => {
    const input =
      'const unused = 2; const title = "test"; show(\x60$' +
      "{title}\x60, payload.unused); export function get() {}";
    expect(await executeTool(deadCodeFinder, { input })).toMatchObject({
      data: { unusedVariables: ["unused"], unusedFunctions: [] },
    });
  });
});

describe("mixed text and syntax", () => {
  it("maps actual Python nesting without rounding a two-space level away", async () => {
    const input = "def f(a):\n  if a:\n    print(a)\n  return a";
    expect(await executeTool(pythonFormatter, { input })).toMatchObject({
      data: { output: "def f(a):\n    if a:\n        print(a)\n    return a" },
    });
  });
  it("keeps Python multiline string payloads and continued expressions intact", async () => {
    const input =
      'def f():\n  value = """a\n  b  \n c"""\n  return (\n     value\n  )';
    expect(await executeTool(pythonFormatter, { input })).toMatchObject({
      data: {
        output:
          'def f():\n    value = """a\n  b  \n c"""\n    return (\n     value\n  )',
      },
    });
  });
  it("reports the physical line of an inconsistent dedent", async () => {
    const r = await executeTool(pythonFormatter, {
      input: "if flag:\n    a()\n  b()",
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.message).toContain("line 3");
  });
  it.each(["~~~", "\x60\x60\x60"])(
    "keeps fenced code and hard line breaks inside Markdown with %s",
    async (fence) => {
      const block = fence + "python\n#example  \n- data\n\n\n\n" + fence;
      const input = "#Title\nintro  \nmore\n" + block + "\n- item\n- next";
      expect(await executeTool(mdFormatter, { input })).toMatchObject({
        data: {
          output: "# Title\nintro  \nmore\n\n" + block + "\n\n- item\n- next\n",
        },
      });
    }
  );
  it("retains GraphQL block strings and argument punctuation", async () => {
    const input =
      'query { search(term: """# hello  {  }\n  next""") { id } # skip\n }';
    expect(await executeTool(graphqlMinify, { input })).toMatchObject({
      data: { output: 'query{search(term:"""# hello  {  }\n  next"""){id}}' },
    });
  });
  it("ends a GraphQL line comment before the next field", async () => {
    const input = 'query{ node(id: "#  {") {id # label\n name}}';
    expect(await executeTool(graphqlFormatter, { input })).toMatchObject({
      data: {
        output:
          'query {\n  node(id: "#  {") {\n    id # label\n    name\n  }\n}',
      },
    });
  });
  it.each(["query { missing", 'query { x(id: "open) }', "query { x(id: ] }"])(
    "reports unbalanced GraphQL %s",
    async (input) => {
      expect((await executeTool(graphqlMinify, { input })).success).toBe(false);
    }
  );
  it("preserves text nodes, CDATA, quoted spaces and inline XML", async () => {
    const input =
      '<p label="a  b">a  b <b> c </b> <![CDATA[x   y]]><!-- skip --></p>';
    expect(await executeTool(xmlMinifyCode, { input })).toMatchObject({
      data: { output: input.replace("<!-- skip -->", "") },
    });
  });
  it.each([
    ["x = a < !--counter;\nresult = x;", "x=a< !--counter;result=x;"],
    ["x = a <! --counter;\nresult = x;", "x=a<! --counter;result=x;"],
  ])(
    "does not create a classic script comment from %s",
    async (input, output) => {
      expect(await executeTool(jsMinify, { input })).toMatchObject({
        success: true,
        data: { output },
      });
    }
  );
  it("keeps nonbreaking spaces and literal HTML title text", async () => {
    const input =
      "<title>keep  <!--literal--></title>   <p>1\u00a0234\u202f€</p>";
    expect(
      await executeTool(batchMinify, { input }, { format: "html" })
    ).toMatchObject({
      success: true,
      data: { output: input.replace(">   <", "> <") },
    });
  });
  it("keeps JSON duplicate keys and large integer source text", async () => {
    expect(
      await executeTool(jsonMinifyCode, {
        input: '{ "id": 9007199254740993, "id":1.0 }',
      })
    ).toMatchObject({ data: { output: '{"id":9007199254740993,"id":1.0}' } });
  });
  it.each([
    [
      "javascript",
      'const html = "<span>two  words</span>";',
      'const html="<span>two  words</span>";',
    ],
    [
      "css",
      '.note { width: calc(100% - 2px); content: "a  b"; }',
      '.note{width:calc(100% - 2px);content:"a  b"}',
    ],
    [
      "html",
      "<p><i>one</i> <i>two</i></p>   <pre>a   b</pre>",
      "<p><i>one</i> <i>two</i></p> <pre>a   b</pre>",
    ],
    [
      "sql",
      "SELECT /*+ hint */ 'a  -- x'  AS note -- end\n FROM t",
      "SELECT /*+ hint */ 'a  -- x' AS note FROM t",
    ],
    ["xml", '<root group="x  y"/>', '<root group="x  y"/>'],
  ])("minifies mixed content as %s", async (detectedFormat, input, output) => {
    expect(await executeTool(batchMinify, { input })).toMatchObject({
      success: true,
      data: { detectedFormat, output },
    });
  });
});

describe("code review", () => {
  it.each([
    [
      "javascript",
      'const a = "https://example.test/a"; // note',
      'const a = "https://example.test/a"; ',
    ],
    [
      "javascript",
      "function f(){return/* why */name}",
      "function f(){return name}",
    ],
    [
      "javascript",
      "function f(){return/* why\n */name}",
      "function f(){return\nname}",
    ],
    [
      "python",
      't = """# a\n# b"""\nprint("#") # test',
      't = """# a\n# b"""\nprint("#") ',
    ],
    [
      "css",
      'a::after { content: "/**/"; /*c*/ display: flex; }',
      'a::after { content: "/**/";  display: flex; }',
    ],
    [
      "html",
      '<script>const msg="<!-- visible -->";</script><!-- remove -->',
      '<script>const msg="<!-- visible -->";</script>',
    ],
    [
      "sql",
      "SELECT '/* sample */', '-- text' FROM t -- why",
      "SELECT '/* sample */', '-- text' FROM t ",
    ],
  ])("removes only comments from %s", async (language, input, output) => {
    expect(
      await executeTool(commentStripper, { input }, { language })
    ).toMatchObject({ data: { commentsRemoved: 1, output } });
  });
  it.each([
    ["css", "#main { color: red; /* note */ }", "#main { color: red;  }"],
    ["css", "/* header */ #main { color: red; }", " #main { color: red; }"],
    ["javascript", "--counter;\nlet a = 3; // note", "--counter;\nlet a = 3; "],
    ["python", "# note\nresult = 1", "\nresult = 1"],
    ["sql", "-- note\nSELECT 1", "\nSELECT 1"],
  ])(
    "recognizes %s before removing line comments",
    async (detectedFormat, input, output) => {
      expect(await executeTool(commentStripper, { input })).toMatchObject({
        success: true,
        data: { output, detectedFormat, commentsRemoved: 1 },
      });
    }
  );
  it.each([
    ["sql", "SELECT 1 /* unfinished"],
    ["css", "a { color: red; /* unfinished"],
  ])("declines to erase unfinished %s comments", async (language, input) => {
    expect(
      await executeTool(commentStripper, { input }, { language })
    ).toMatchObject({ success: false });
    expect(
      await executeTool(batchMinify, { input }, { format: language })
    ).toMatchObject({ success: false });
  });
  it("retains JSDoc when requested", async () => {
    expect(
      await executeTool(
        commentStripper,
        { input: "/** public */\nconst x = 1; // note" },
        { preserveJsdoc: true }
      )
    ).toMatchObject({
      data: { commentsRemoved: 1, output: "/** public */\nconst x = 1; " },
    });
  });
  it("treats code following a block comment as code and ignores a final line terminator", async () => {
    expect(
      await executeTool(lineCounter, {
        input: "/* start */ let i = 0;\r\n/* a\rb */ x();\n",
      })
    ).toMatchObject({
      data: { totalLines: 3, codeLines: 2, blankLines: 0, commentLines: 1 },
    });
  });
  it.each([
    ["sql", "SELECT", "-- note"],
    ["python", "def", "# note"],
    ["javascript", "const", "// note"],
  ])(
    "highlights %s with a single escaped pass",
    async (language, keyword, comment) => {
      const result = await executeTool<{ output: string }>(
        syntaxHighlighter,
        { input: keyword + ' "<x> // 123" ' + comment },
        { language }
      );
      expect(result.success).toBe(true);
      if (result.success)
        expect(result.data.output).toContain(
          '<span class="kw">' +
            keyword +
            '</span> <span class="str">&quot;&lt;x&gt; // 123&quot;</span> <span class="cmt">' +
            comment +
            "</span>"
        );
    }
  );
});
