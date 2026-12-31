const dataNotes = {
  "data/avro-schema-formatter": {
    heading: "Review long defaults before a migration",
    text: "Format a record schema and compare each field’s default with its declared type. Large integer literals keep their digits during formatting. Use your schema registry to check compatibility with older readers.",
  },
  "data/avro-viewer": {
    heading: "Distinguish a container from a raw record",
    text: "Paste Base64 for the whole file to inspect the writer schema, codec and block counts. A raw message can lack the container header. Block previews show bytes and stop at 64 bytes per block.",
  },
  "data/hjson-to-json": {
    heading: "Keep display names on their own lines",
    text: "An unquoted HJSON value can run to the end of its line. Quote display names that share a line with a comment, then inspect the JSON string to see exactly what the application will read.",
  },
  "data/ini-formatter": {
    heading: "Retain the reasoning in a config file",
    text: "Leave Normalize Values off when a file contains explanatory comments, empty sections or repeated assignments. Space Around Equals changes the spacing of assignments while leaving extra equals signs in values intact.",
  },
  "data/ini-to-json": {
    heading: "Check the types behind each setting",
    text: "A section named app.worker creates nested objects. A port written as 5432 arrives as a string, while an unquoted true becomes a boolean. Check these types before feeding the output into a typed config loader.",
  },
  "data/ini-validator": {
    heading: "Find a setting that gets overwritten",
    text: "A file can parse successfully and still warn about duplicate keys in the same section. Follow the line number to the later assignment. Use role[] for each item if you meant to define a list.",
  },
  "data/json-to-ini": {
    heading: "Export a list of worker names",
    text: "Put a nonempty array of names under workers inside a JSON object. The export writes one workers[] assignment per name. Split arrays of objects into individually named sections before converting.",
  },
  "data/json-to-ndjson": {
    heading: "Make a record per log event",
    text: "Wrap the events in a single JSON array. Each top-level element becomes one physical line, even when it contains nested arrays. Turn off Compact to add spaces around separators without splitting a record.",
  },
  "data/json-to-toml": {
    heading: "Choose how to represent missing settings",
    text: "TOML has no null value. The reported path locates the field or array position to fix before export. Omit an optional key to let the application supply its default, or provide an explicit value.",
  },
  "data/json5-to-json": {
    heading: "Decide how to handle nonfinite readings",
    text: "A sensor log might use NaN for a missing reading and Infinity for an overflow. Both become null by default. Choose String to keep them distinguishable, or Reject to find the first incompatible value.",
  },
  "data/jsonc-stripper": {
    heading: "Prepare commented settings for a strict parser",
    text: "Remove line comments, block comments and trailing commas before sending a configuration to a JSON endpoint. A double slash inside a quoted address stays part of the value, as does punctuation inside a pattern.",
  },
  "data/messagepack-viewer": {
    heading: "Inspect consecutive MessagePack values",
    text: "Paste a Base64 capture to see its first decoded value. Check additionalValues for subsequent messages in the same capture. Extensions expose their signed type and hexadecimal bytes so you can match an application-specific decoder.",
  },
  "data/ndjson-parser": {
    heading: "Locate the record that blocks an import",
    text: "Start with Skip Invalid disabled to pinpoint the first malformed line. Line numbers refer to the original file, including blank lines. Enable skipping only when a partial array is useful for inspection.",
  },
  "data/protobuf-editor": {
    heading: "Make nested definitions easier to scan",
    text: "Place each opening brace at the end of a declaration line and each closing brace on its own line. The editor indents each level by two spaces. Compile the schema separately to check field numbers.",
  },
  "data/protobuf-viewer": {
    heading: "Match a field to bytes in a capture",
    text: "Use the zero-based byte offset and length to locate a field, including its tag, in the hex dump. A length-delimited value can admit several interpretations. Check the message definition before choosing one.",
  },
};
export default dataNotes;
