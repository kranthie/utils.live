const csvNotes = {
  "csv/column-extractor": {
    heading: "Reorder columns for an import",
    text: "Enter 2,0 to put the third column first and the first column second. Positions start at zero and let you pick the right field even when two headings are identical.",
  },
  "csv/deduplicator": {
    heading: "Decide which record survives",
    text: "Choose email as the key if a plan change still belongs to the same customer. Turn off Keep first only when later rows contain the updates you want. Blank email values also match each other.",
  },
  "csv/diff": {
    heading: "Compare exports after a sort",
    text: "Set the key column to a unique order ID so a change in row order does not count as an edit. Lower the detail limit for a shorter report. The summary still counts every row.",
  },
  "csv/filter": {
    heading: "Match a padded account code",
    text: 'Use account == "0017" to keep only the exact code. Without quotes the comparison can also match 17. For a file without a header, use 0 to refer to the first column.',
  },
  "csv/formatter": {
    heading: "Keep spaces in fixed-width codes",
    text: "Turn off Trim values when a code contains significant spaces at either end. Set the input delimiter to match the source and the output delimiter to match the importer. Check the final empty field in a sample row.",
  },
  "csv/merge": {
    heading: "Stack rows or match records",
    text: "Use Append for the same columns and Union when one file has extra fields. To add details to existing records, join on a unique, nonblank ID. Unmatched rows from either file remain in the result.",
  },
  "csv/sort": {
    heading: "Order amounts without changing their spelling",
    text: "Select numeric sorting for amounts so 2 comes before 10. The output retains forms such as 2.00, and equal values keep their original order. Blank and nonnumeric entries follow the numbers in either direction.",
  },
  "csv/stats": {
    heading: "Check a candidate record ID",
    text: "Compare the unique count with the number of data rows and check the null count separately. Type inference can treat 007 and 7 as the same number, so verify any apparent duplicate in the source.",
  },
  "csv/to-json": {
    heading: "Keep codes and blanks as strings",
    text: "Set a column to Text when every value must be a string, including empty cells. Auto keeps leading zeros and large identifiers as text but can turn an empty cell into null.",
  },
  "csv/to-markdown": {
    heading: "Align a table of measurements",
    text: "Choose Auto to align numeric columns on the right. A unit such as kg inside a value makes the column read as text. Move the unit into the heading to keep the numbers aligned.",
  },
  "csv/to-sql": {
    heading: "Review the inferred column types",
    text: "Inspect the CREATE TABLE statement before importing postal codes or product IDs. A column of digits can become INTEGER, and the generated inserts use unquoted numeric values. Use a text column and quoted codes when leading zeros matter.",
  },
  "csv/to-tsv": {
    heading: "Keep multiline notes in one row",
    text: "Escape writes tabs and line breaks as visible backslash sequences and doubles literal backslashes. Use Space if the destination expects plain, single-line text and you can discard the original line breaks.",
  },
  "csv/to-xml": {
    heading: "Choose names for repeated records",
    text: "For a product feed, use products as the root and product as the row name. Spaces in headings become underscores. Rename headings that begin with digits or contain punctuation unsuitable for XML element names.",
  },
  "csv/to-yaml": {
    heading: "Preserve labels that look numeric",
    text: "Turn off dynamic typing when version labels such as 1.0 or branch codes such as 007 must remain strings. This applies to every column, so check numeric settings before using the YAML as configuration.",
  },
  "csv/validator": {
    heading: "Find the first shifted field",
    text: "A quoted address can span several physical lines while counting as one record. Follow the source location for a width mismatch and check the preceding quote or delimiter before adding a missing cell.",
  },
  "csv/viewer": {
    heading: "Check the preview against the row count",
    text: "The first record supplies the headings. The default preview shows up to 100 data rows, while the total counts the full file. If every value lands in one column, set the delimiter to match the export.",
  },
};

export default csvNotes;
