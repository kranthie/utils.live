import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { expect, it } from "vitest";
import { CodeEditor } from "@/components/editor/code-editor";
import { ToolDocumentation } from "@/components/tools/tool-documentation";
import messages from "@/messages/en.json";

function serverRender(content: React.ReactElement): Document {
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
      {content}
    </NextIntlClientProvider>
  );
  return new DOMParser().parseFromString(html, "text/html");
}

it("renders the first example as escaped code without JavaScript", () => {
  const input = { left: "a < b", right: "c & d" };
  const output = "</code></pre><script>alert(1)</script>";
  const options = { format: "html" };
  const doc = serverRender(
    <ToolDocumentation
      toolId="text/example"
      name="Example"
      category="text"
      description="Example tool"
      examples={[
        { title: "First", input, output, options },
        { title: "Second", input: "other", output: "other" },
      ]}
    />
  );
  expect(
    Array.from(doc.querySelectorAll("pre > code"), (el) => el.textContent)
  ).toEqual([
    JSON.stringify(input, null, 2),
    output,
    JSON.stringify(options, null, 2),
  ]);
  expect(doc.querySelector("script")).toBeNull();
  expect(doc.body.textContent).not.toContain("Loading editor...");
});

it("limits large generated previews at a whole character", () => {
  const beginning = "a".repeat(4095);
  const doc = serverRender(
    <ToolDocumentation
      toolId="text/example"
      name="Example"
      category="text"
      description="Example tool"
      examples={[
        {
          title: "Large",
          input: "input",
          output: beginning + "🦉".repeat(5000),
        },
      ]}
    />
  );
  expect(doc.querySelectorAll("pre > code")[1]?.textContent).toBe(
    beginning + "…"
  );
});

it("leaves the regular editor loading state unchanged", () => {
  const doc = serverRender(<CodeEditor value="private input" />);
  expect(doc.body.textContent).toContain("Loading editor...");
  expect(doc.body.textContent).not.toContain("private input");
});
