const codeNotes = {
  "code/babel-config-generator": {
    heading: "Choose who transforms module imports",
    text: "Choose false for module transformation when your bundler needs the original imports. Universal includes both your browser targets and the current Node runtime. The React preset uses the automatic JSX runtime.",
  },
  "code/batch-minify": {
    heading: "Override a misleading first line",
    text: "Paste one snippet at a time. If a custom XML element looks like an HTML tag, select XML explicitly. Compare the byte counts after checking that the spaces in text nodes still read correctly.",
  },
  "code/code-complexity": {
    heading: "Trace the score of a guard clause",
    text: "A function starts at one. An if statement containing two conditions joined by a logical AND adds two more points. Nested callbacks receive separate scores, and the total also includes global scope.",
  },
  "code/code-to-image": {
    heading: "Match the line numbers in a review",
    text: "Set First Line to the first line of your excerpt and use the filename as the title. The card is styled HTML. Check the preview for horizontal scrolling before capturing a screenshot.",
  },
  "code/comment-stripper": {
    heading: "Keep public API documentation",
    text: "Select JavaScript and enable JSDoc preservation to keep documentation blocks while removing ordinary comments. Review license notices separately. In Python, triple-quoted strings stay in the output because they can hold runtime values.",
  },
  "code/dead-code-finder": {
    heading: "Confirm a candidate before deleting it",
    text: "Start with an unused local and inspect the reported line. An object property with the same name can be unrelated. The check recognizes direct exports, but dynamic usage and repeated names across scopes still need review.",
  },
  "code/editorconfig-generator": {
    heading: "Keep Markdown breaks and Makefile tabs",
    text: "Enable the Markdown override to preserve trailing spaces used for hard line breaks. The Makefile override retains tabs for recipes. JSON and YAML use two spaces even when the project default uses tabs.",
  },
  "code/env-generator": {
    heading: "Prepare a blank environment template",
    text: "Select the framework and services your app uses, then turn on Keys Only to leave every assignment blank. Save the result as .env.example. Keep database credentials out of the client environment.",
  },
  "code/env-parser": {
    heading: "Inspect overrides without showing values",
    text: "Enable Mask Values to hide nonempty values in the JSON result. If a key occurs twice, the last assignment wins and a warning identifies its line. Quoted values can span several lines.",
  },
  "code/env-validator": {
    heading: "Distinguish a blank setting from a typo",
    text: "An assignment like PORT= gets an empty-value warning. A line with no equals sign gets a syntax error. Check the duplicate-key section before replacing a value that another assignment may override.",
  },
  "code/eslint-config-generator": {
    heading: "Inspect which rules apply to TypeScript",
    text: "Choose the flat format for an import-based configuration. In TypeScript files the generated rules disable the core unused-variable check and use its TypeScript counterpart. Review the imported package names against your project dependencies.",
  },
  "code/graphql-formatter": {
    heading: "Review a selection set with comments",
    text: "Paste an operation together with its fragment definitions. Selection braces establish indentation, and a line comment ends before the next field. Matching delimiters alone cannot confirm that a field exists in your schema.",
  },
  "code/graphql-minify": {
    heading: "Keep search phrases intact",
    text: "Try a quoted search term containing two spaces and a hash sign. Both survive compression, including inside a block string. A hash sign outside the argument starts a comment that the minifier removes.",
  },
  "code/js-formatter": {
    heading: "Spot an accidental early return",
    text: "Leave Semicolons enabled when reviewing a return statement followed by a line break. An inserted semicolon can reveal that the next expression sits outside the return. Turning the option off preserves explicit semicolons.",
  },
  "code/js-minify": {
    heading: "Understand spaces left between operators",
    text: "In a + +b the second plus converts b to a number. A separating space keeps the two signs distinct. The minifier also keeps spaces inside strings and regular expressions.",
  },
  "code/js-obfuscator": {
    heading: "Check what a renamed variable touches",
    text: "Use a small demo with a local variable and inspect every occurrence of its old name. Textual renaming can also affect matching property names or strings. Keep confidential values out of the source.",
  },
  "code/json-minify-code": {
    heading: "Compact a payload with long IDs",
    text: "Try a record containing the integer 9007199254740993 and a decimal written as 1.00. The compact result retains both spellings. Check that the receiving application can represent the integer exactly.",
  },
  "code/line-counter": {
    heading: "Account for mixed lines in a review",
    text: "A line containing a statement and a trailing comment counts as code. A final newline ends the last line without adding a blank one. Use the percentages to compare files with similar commenting conventions.",
  },
  "code/md-formatter": {
    heading: "Separate a list from a literal example",
    text: "Wrap sample Markdown in a fenced block to keep its headings and list markers literal. Outside the fence, consecutive list items stay together and two trailing spaces preserve an intentional line break.",
  },
  "code/package-json-merger": {
    heading: "Resolve competing dependency versions",
    text: "Choose error for Conflicts to identify differing fields before merging. If both manifests specify the same package, choose base or overlay to keep that side’s version. The merger does not calculate a compatible range.",
  },
  "code/package-json-validator": {
    heading: "Check a manifest before packaging",
    text: "Look for a complete version such as 2.1.0-rc.1 and string values under scripts and dependencies. Missing descriptive fields appear as warnings. The report cannot confirm that your package contains the referenced files.",
  },
  "code/prettier-config-generator": {
    heading: "Choose quotes for JSX independently",
    text: "Enable Single Quote for JavaScript and leave JSX Single Quote off to retain double quotes in JSX attributes. The JavaScript output uses CommonJS, so choose a .cjs configuration file in an ES module package.",
  },
  "code/python-formatter": {
    heading: "Reindent a nested function safely",
    text: "A function using two spaces for its first block and four for a nested block becomes four and eight at the default setting. Check any reported dedent against the earlier block it should match.",
  },
  "code/semver-bumper": {
    heading: "Promote a release candidate",
    text: "For 2.0.0-rc.3, choose patch to produce 2.0.0 or prerelease to produce 2.0.0-rc.4. Build metadata appears in the current version and drops out of the proposed release tag.",
  },
  "code/sql-to-typescript": {
    heading: "Match the database driver’s numeric types",
    text: "Enable Precise Numbers As Strings when your driver returns BIGINT or DECIMAL as text. For rows that always include nullable columns, turn off Nullable Optional to keep those properties required while allowing null.",
  },
  "code/syntax-highlighter": {
    heading: "Highlight a query for documentation",
    text: "Select SQL explicitly for a short fragment that starts with a column name. Quoted values and comments receive separate styles. The result includes HTML and theme colors, so preview it against the surrounding document.",
  },
  "code/ts-minify": {
    heading: "Check the JavaScript after removing types",
    text: "Use a small function with simple parameter and return annotations. The output is parsed as JavaScript after type removal. For enums, decorators or complex generic expressions, use your project’s TypeScript compiler.",
  },
  "code/tsconfig-generator": {
    heading: "Align source paths and build output",
    text: "Set Root Dir to your source folder and Out Dir to a separate build folder. With Paths enabled, the @ alias follows the source folder. Configure the same alias in the runtime or bundler.",
  },
  "code/xml-minify-code": {
    heading: "Protect spaces around inline elements",
    text: "Try a paragraph with a word inside a child element. Spaces around that child remain part of the sentence. For intentionally indented content, set xml:space to preserve on the containing element.",
  },
};

export default codeNotes;
