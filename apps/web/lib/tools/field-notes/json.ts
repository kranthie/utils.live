const jsonNotes = {
  "json/diff": {
    heading: "Separate a reorder from a record edit",
    text: "Arrays are compared by position. If an API returns the same records in a different order, sort both arrays by a stable ID before comparing. Apply the generated JSON Patch to the original order you actually compared.",
  },
  "json/escape": {
    heading: "Embed a multiline message",
    text: "Paste the original message, including its line breaks. The main result fits between existing JSON quotes. Escaping text that already contains a literal backslash followed by n will preserve those two characters when decoded.",
  },
  "json/flatten": {
    heading: "Distinguish literal dots from nesting",
    text: 'A nested city becomes address.city, while a single key containing a dot appears as ["address.city"]. Keep the brackets when exporting. Turn off array flattening if a consumer expects a list in one field.',
  },
  "json/formatter": {
    heading: "Inspect the exact value an API sent",
    text: "Leave key sorting off to keep repeated names in their original order. Formatting preserves the digits in a long numeric ID, the trailing zeros in 12.00 and the escape sequences inside strings.",
  },
  "json/jmespath": {
    heading: "Project one field across many records",
    text: "Use orders[*].id to collect order IDs. A projection skips null and missing results, so its length can differ from the input. Use map(&id, orders) if each input position needs a corresponding output.",
  },
  "json/json-schema-faker": {
    heading: "Repeat a generated test case",
    text: "Keep the schema, seed and count together to reproduce a generated fixture. A string pattern can produce placeholder text, so check the result against the actual pattern before relying on it as a passing test.",
  },
  "json/json-schema-generator": {
    heading: "Review what the sample can prove",
    text: "A field present in one response might be optional in production. Compare the generated required list with a sparse response, then remove any names the API may omit. Check inferred formats against ordinary strings too.",
  },
  "json/json-schema-to-typescript": {
    heading: "Keep runtime constraints with the schema",
    text: "Both integer and number become TypeScript number. Keep the original schema for runtime checks such as minimum, maximum and string patterns. Verify that every referenced name appears in the generated declarations or your own imports.",
  },
  "json/json-schema-validator-api": {
    heading: "Check the schema document itself",
    text: "Paste the document that defines the rules. An unknown type or a malformed required list belongs here. A missing description can appear as a warning even when the schema passes the structural checks.",
  },
  "json/json-schema-validator-tool": {
    heading: "Trace a failed rule to its source",
    text: "Put a response in the data pane and the rules in the schema pane. Each reported failure points to both locations. For a missing required field, inspect the parent object because the field itself has no source position.",
  },
  "json/json-to-csharp": {
    heading: "Check property names after conversion",
    text: "For a JSON field such as order_id, keep JsonPropertyName attributes enabled when generating classes. Test deserialization with the original spelling, especially if the application also applies a naming policy.",
  },
  "json/json-to-go": {
    heading: "Decide whether zero belongs in the response",
    text: "Keep JSON tags for keys such as order_id. Enable omitempty only when zero, false and empty strings may disappear during encoding. Test a zero quantity explicitly if it carries a business meaning.",
  },
  "json/json-to-java": {
    heading: "Choose a representative numeric sample",
    text: "A small whole number can produce an Integer field. Check the largest allowed ID before adopting that type. Include an amount with a fractional part and review whether the service needs exact decimal arithmetic.",
  },
  "json/json-to-python": {
    heading: "Retain the original API spelling",
    text: "Choose the Pydantic style when a camelCase key needs an alias for a Python field. Test a missing field separately from an explicit null. Accepting None alone does not give a constructor argument a default.",
  },
  "json/json-to-rust": {
    heading: "Review renamed fields before deserializing",
    text: "Look for the serde rename attribute when a wire key such as createdAt becomes created_at. Check for two original names that collapse to the same Rust identifier and give their fields distinct names.",
  },
  "json/json-to-typescript": {
    heading: "Distinguish absent fields from null values",
    text: "The optional fields switch applies to every property. Compare the generated type with a response where only some fields are missing, then mark those fields individually. A present property can still need null in its union.",
  },
  "json/merge": {
    heading: "Choose how arrays combine",
    text: "For environment overrides, keep Replace when the second list should fully define the enabled features. Concat keeps both lists in order. Unique removes repeated items but does not merge different objects by a shared ID.",
  },
  "json/minify": {
    heading: "Estimate the uncompressed payload",
    text: "Compare the original and minified UTF-8 byte counts before applying transport compression. The tool removes spacing between tokens while preserving spaces inside strings, so an already compact document may show no savings.",
  },
  "json/path-query": {
    heading: "Select a key containing punctuation",
    text: 'Use orders[0]["unit.price"] for a literal key named unit.price in the first order. This query selects a single location. For a projection across every order, use the JMESPath tool.',
  },
  "json/remove-nulls": {
    heading: "Watch for shifted array positions",
    text: "Removing null from a list moves later items to lower indexes. Keep the original payload if those positions carry meaning. Empty parent objects and lists remain unless you enable their removal options.",
  },
  "json/size-analyzer": {
    heading: "Find which value drives the byte count",
    text: "The largest fields are ranked by the UTF-8 size of each minified value. Parent objects already include their children and punctuation, so adding a parent and a nested field would count some bytes twice.",
  },
  "json/sort-keys": {
    heading: "Normalize only the intended objects",
    text: "Turn off Deep to sort just the outer object. Leave it on to reorder nested objects, including those in arrays. Array positions stay fixed, and duplicate names in a sorted object need resolving first.",
  },
  "json/to-csv": {
    heading: "Check the shape of a spreadsheet row",
    text: "Start with one object per row. Nested objects produce dotted column names, while an array stays in a single cell as JSON. Rename a literal dotted key if it collides with a nested field.",
  },
  "json/to-xml": {
    heading: "Choose a document root",
    text: "For a product catalog, give the document a root name such as catalog and try a sample with two products. Inspect repeated elements and rename JSON keys containing spaces before handing the XML to an importer.",
  },
  "json/to-yaml": {
    heading: "Keep a version label as text",
    text: 'Write a version such as "1.20" as a JSON string. A numeric 1.20 can become 1.2 when parsed. Use strings for long account identifiers too, then check their spelling in the YAML.',
  },
  "json/tree-viewer": {
    heading: "Explore a large response in stages",
    text: "Start with a low depth to find the records array, then expand the branch you need. If the document exceeds 100,000 values, select a smaller subtree with a path query before opening it here.",
  },
  "json/unescape": {
    heading: "Decode one layer of a log entry",
    text: "Paste the quoted string value or its escaped contents, leaving out the surrounding log object. If the result still contains escape sequences, check whether the producer encoded a second string before decoding again.",
  },
  "json/unflatten": {
    heading: "Resolve a value that is also a parent",
    text: 'A field named user cannot hold a scalar and also contain user.name. Rename one path, or write ["user.name"] for a literal dotted key. Array indexes start at zero and missing positions become null.',
  },
  "json/validator": {
    heading: "Check syntax before testing the API contract",
    text: "A single string, number or null can be valid JSON even if the endpoint requires an object. Check the reported top-level type, then validate the payload against the endpoint schema for required fields.",
  },
};

export default jsonNotes;
