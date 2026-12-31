const markdownNotes = {
  "markdown/asciidoc-to-md": {
    heading: "Check included files after migration",
    text: "Convert a chapter with its heading and note blocks first. An include directive becomes a comment, so bring the referenced chapter across separately if its contents belong in the finished page.",
  },
  "markdown/badge-generator": {
    heading: "Check which downloads a badge counts",
    text: "For a downloads badge, providing a package name selects monthly npm downloads. Leaving it empty uses the repository’s total GitHub downloads. Pick the source before comparing a badge with release statistics.",
  },
  "markdown/changelog-generator": {
    heading: "Link the changes between two releases",
    text: "Supply the repository base and the previous version to turn the release heading into a comparison link. Enter bare versions such as 1.4.0 because the generator adds the v prefix to both tags.",
  },
  "markdown/code-of-conduct": {
    heading: "Set a real reporting address",
    text: "Replace the sample contact address with a monitored inbox before sharing CODE_OF_CONDUCT.md. Read the enforcement section with the people who will receive reports and confirm they can follow the process described.",
  },
  "markdown/contributing-guide": {
    heading: "Test a first contribution",
    text: "Read the pull request section as a first-time contributor. Replace the repository placeholders in the clone command, then check whether the sample npm test and lint commands match your project’s package manager.",
  },
  "markdown/escaper": {
    heading: "Quote a literal pipe in a table",
    text: "If a cell already contains intentional emphasis, select just the pipe as the character to escape. The rest of the formatting stays in place. Use the original cell text to avoid escaping previously inserted backslashes.",
  },
  "markdown/formatter": {
    heading: "Keep intentional line breaks",
    text: "Two spaces before a line break keep the next line directly below the first, useful for a postal address. The formatter leaves fenced examples intact, even when a code comment starts with a hash.",
  },
  "markdown/from-html": {
    heading: "Match your documentation style",
    text: "Choose ATX headings for a guide that uses hash marks, or Setext for underlined titles. Select fenced code blocks when the page includes examples whose indentation you want to see clearly.",
  },
  "markdown/from-jira": {
    heading: "Distinguish issue headings from steps",
    text: "Use h2. for a section heading and a hash followed by a space for a numbered step. Check the resulting outline before moving a troubleshooting procedure into a Markdown guide.",
  },
  "markdown/from-slack": {
    heading: "Restore names in a copied thread",
    text: "A channel reference with a label becomes a readable channel name. User references retain their Slack IDs. Replace those IDs with the intended names before sharing the transcript outside the workspace.",
  },
  "markdown/frontmatter-editor": {
    heading: "Keep dates and identifiers intact",
    text: "Quote an identifier such as “0012” to keep the zeros in the parsed value. The report displays integers outside the safe range as strings. Editing a different field preserves the original digits in the Markdown.",
  },
  "markdown/image-extractor": {
    heading: "Audit repeated images and missing descriptions",
    text: "Compare the occurrence count with the unique source list to spot reused images. Review blank alternative text in context, especially when the image is the only content of a link.",
  },
  "markdown/issue-template": {
    heading: "Route new issues by type",
    text: "A bug report asks for reproduction steps, expected behavior and environment details. Match its suggested label to a label already used by your project or turn off suggested labels before saving the template.",
  },
  "markdown/license-picker": {
    heading: "Check the generated notice",
    text: "Review the holder, year and SPDX identifier alongside your existing repository metadata. The Apache and GPL options produce short notices that refer readers to the complete terms, so check which document you need.",
  },
  "markdown/link-checker": {
    heading: "Interpret a valid link result",
    text: "Use the reported line number to fix an empty destination, a leftover template variable or an unencoded space. The check runs on the supplied text. It cannot confirm that a remote page or local file exists.",
  },
  "markdown/link-extractor": {
    heading: "Inventory destinations before a move",
    text: "Compare the number of occurrences with the unique URL list to estimate how many edits a move requires. The domain list helps separate external references from relative paths inside the project.",
  },
  "markdown/linter": {
    heading: "Separate warnings from errors",
    text: "A missing space after a heading marker makes the result invalid. A missing newline at the end of a file produces a warning, so a valid result can still contain items worth reviewing.",
  },
  "markdown/pr-template": {
    heading: "Choose a review checklist",
    text: "Use the standard template to collect a linked issue and test evidence. If your project already checks style and tests automatically, turn off the checklist and keep the prompts reviewers still need.",
  },
  "markdown/readme-generator": {
    heading: "Verify the first runnable example",
    text: "The project name supplies the suggested npm package and JavaScript import. Check both against the actual published package, replace the sample usage, and disable the license section if the default MIT wording does not apply.",
  },
  "markdown/rst-to-md": {
    heading: "Check the heading hierarchy",
    text: "For underlined titles, equals signs create a first-level heading and dashes create a second-level heading. If your original document uses a different convention, review the outline before copying the converted sections.",
  },
  "markdown/table-formatter": {
    heading: "Keep pipes inside cells",
    text: "A pipe preceded by one backslash stays in its cell. Two backslashes leave it as a separator. The header and separator need matching column counts, even when you omit the outer pipes. A right-aligned separator keeps quantities lined up.",
  },
  "markdown/table-generator": {
    heading: "Handle a row wider than its header",
    text: "Each value gets a column, including extra values beyond the last heading. Check for blank header cells before publishing. Embedded pipes are escaped and line breaks stay inside the same table row.",
  },
  "markdown/textile-to-md": {
    heading: "Carry a table header across",
    text: "Mark header cells with the Textile underscore and period prefix. When a table begins directly with data, the converter adds a blank header row. Fill in those column labels before publishing.",
  },
  "markdown/to-bbcode": {
    heading: "Fit headings to a forum theme",
    text: "Start with one title and one subsection, then check the size tags in the forum preview. Adjust the heading sizes on the 1–7 scale if the defaults overwhelm the body text.",
  },
  "markdown/to-confluence": {
    heading: "Move a guide with code samples",
    text: "Start with a short section containing a heading, a link and a fenced code block. Check that the wiki markup retains the language label and that the example still matches your original command.",
  },
  "markdown/to-discord": {
    heading: "Pick the right event time",
    text: "Include an explicit UTC offset on an event timestamp so the converter can identify the intended instant. Choose style R for relative time. A date without a time is converted at midnight UTC.",
  },
  "markdown/to-html": {
    heading: "Control single line breaks",
    text: "For a poem or an address, keep GitHub Flavored Markdown enabled and turn on line breaks. Leave that setting off for paragraphs wrapped in a text editor. HTML sanitization is enabled by default.",
  },
  "markdown/to-jira": {
    heading: "Check nested steps in a ticket",
    text: "Indent a child step with two spaces to add a level to the Jira list marker. Use a fenced block for command output so that lines starting with a hash stay inside the example.",
  },
  "markdown/to-plain-text": {
    heading: "Prepare a prose excerpt",
    text: "The plain text keeps link labels and image descriptions while dropping destinations and fenced code blocks. For a tutorial, check whether the remaining sentences still make sense without the commands they describe.",
  },
  "markdown/to-slack": {
    heading: "Keep a heading’s capitalization",
    text: "A first-level heading becomes uppercase bold text. Use a second-level heading to keep the original capitalization of a product name or acronym. Images become labeled links in the message.",
  },
  "markdown/toc-generator": {
    heading: "Link to repeated section names",
    text: "Repeated headings get distinct anchors, so a second “Setup” can point to setup-1. Use maximum depth to keep a long guide compact and check the actual anchors in your publishing system.",
  },
};

export default markdownNotes;
