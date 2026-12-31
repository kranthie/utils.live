const yamlNotes = {
  "yaml/diff": {
    heading: "Compare the meaning of a setting",
    text: 'A numeric 3 and a quoted "3" produce a type change. Comments and indentation alone can disappear during parsing. Arrays are compared by position, so check for reordered items before investigating several adjacent changes.',
  },
  "yaml/formatter": {
    heading: "Expand a compact mapping",
    text: "Set Flow level to -1 for block layout, then choose the indentation used by your project. The formatter rewrites parsed values and expands aliases, so keep an original copy for comments and anchor names.",
  },
  "yaml/lint": {
    heading: "Check a stream of manifests",
    text: "Separate resources with three dashes on their own line. Each document can have its own kind and metadata keys. A repeated name inside the same mapping is a syntax error, while trailing spaces produce a warning.",
  },
  "yaml/merge": {
    heading: "Override one nested setting",
    text: "Use Deep to change a service port while keeping the other settings under that service. Lists have a separate policy. The default replaces a list, so choose Concat if both inputs supply entries you need.",
  },
  "yaml/minify": {
    heading: "Check whether flow style saves space",
    text: "The compact form uses braces and brackets, which can add bytes to a short document. Review the byte counts before embedding the result and keep the source if its comments explain the configuration.",
  },
  "yaml/path-query": {
    heading: "Read a label with a dotted name",
    text: 'Try metadata.labels["app.kubernetes.io/name"] to treat the whole label as one key. For a list, use spec.containers[0].image to read the first container image. Split a multi-document stream before querying a single resource.',
  },
  "yaml/sort-keys": {
    heading: "Keep sequence order intact",
    text: "Leave Deep enabled to sort the keys inside each item of a list, such as a sequence of build steps. The steps keep their relative order. Turn Deep off to reorder only the outer mapping.",
  },
  "yaml/splitter": {
    heading: "Separate resources before editing",
    text: "Choose YAML for individual configuration documents or JSON for a client that consumes one object at a time. Check the document count before copying a resource. Each result is regenerated from parsed values, so comments disappear.",
  },
  "yaml/to-json": {
    heading: "Protect date labels and long IDs",
    text: "Quote a value such as '2026-01-05' to keep the date as written. An unquoted date can become an ISO timestamp. Quote integers outside the safe numeric range before exporting them as JSON strings.",
  },
  "yaml/to-xml": {
    heading: "Prepare mapping keys for XML",
    text: "Choose a root name that describes the whole document. Review keys containing spaces or starting with a digit before converting, since a valid YAML key may be unsuitable as an XML element name.",
  },
};

export default yamlNotes;
