const xmlNotes = {
  "xml/diff": {
    heading: "Trace a changed attribute",
    text: "Look for path segments beginning with @_ when reviewing an attribute change. Repeated elements are compared by position, so an inserted product near the start of a feed can make later products appear modified.",
  },
  "xml/escape": {
    heading: "Escape raw text once",
    text: "Paste the original label, such as Research & Development. Keep quote escaping enabled for attribute values. An existing entity will have its ampersand escaped again, so start with the text you want a reader to see.",
  },
  "xml/formatter": {
    heading: "Keep prose and inline elements together",
    text: "Leave Preserve order on and Ignore attributes off for mixed text and markup. This keeps spaces around inline elements, numeric text such as 0012 and the order of repeated tags while indenting structural elements.",
  },
  "xml/minify": {
    heading: "Keep meaningful whitespace",
    text: "The minifier removes indentation between structural elements while retaining mixed text, CDATA and spaces protected by xml:space. Turn off Remove comments if the recipient uses comments as markers. The XML declaration has its own switch.",
  },
  "xml/to-csv": {
    heading: "Select the repeating record",
    text: "Use catalog.products.product as the row path when a feed has several lists. Attributes appear under headings beginning with @_. A repeated element containing only a code uses the #text column and retains leading zeros.",
  },
  "xml/to-json": {
    heading: "Separate attributes from child elements",
    text: "Keep the default @_ prefix when a record has both an id attribute and an id child. Check a sample with one record and another with two, since a repeated element can become an array.",
  },
  "xml/to-yaml": {
    heading: "Keep configuration attributes visible",
    text: "If a service stores its port in an attribute, leave Ignore attributes off and look for @_port in the YAML. Choose another attribute prefix if the receiving application expects a different naming convention.",
  },
  "xml/validator": {
    heading: "Check the document boundary",
    text: "When two separate records each have a top-level tag, wrap them in one document element before validating. Give every attribute a quoted value. Syntax checks alone cannot tell you whether a feed satisfies its application schema.",
  },
  "xml/xpath": {
    heading: "Narrow a search with an attribute",
    text: "Try //book to find books anywhere in the document, then //book[@lang='en'] to filter by an exact attribute value. The query language supports simple paths and attribute tests. Use single quotes around the value.",
  },
};

export default xmlNotes;
