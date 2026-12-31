const sqlNotes = {
  "sql/connection-string-builder": {
    heading: "Encode one connection setting at a time",
    text: "Enter a sample username, password and database name as plain text. URI output encodes each component separately, so a slash in the database name stays part of its name. Use placeholders for credentials when sharing examples.",
  },
  "sql/create-table-generator": {
    heading: "Choose a key for a join table",
    text: "For a membership table, include team_id and user_id in the composite primary key. Their combination must be unique, while either identifier can repeat. Check that each key column appears in the column list.",
  },
  "sql/csv-to-sql-insert": {
    heading: "Protect postal codes and blank cells",
    text: "Quoted fields can contain commas and line breaks. Codes such as 00321 stay textual. Turn off Infer Numbers and choose None for Null Values when every cell should arrive as text, including the word NULL.",
  },
  "sql/database-url-converter": {
    heading: "Check a framework’s connection settings",
    text: "Choose JSON to inspect the decoded host, port and database before generating a framework config. Prisma output references DATABASE_URL. Other formats can include the decoded password, so replace credentials before sharing the result.",
  },
  "sql/diff": {
    heading: "Isolate changes to a filter",
    text: "Leave Ignore Case and Ignore Whitespace enabled when reviewing a reformat. The comparison still distinguishes quoted strings with different casing or repeated spaces. Check the WHERE section for changes that alter which records match.",
  },
  "sql/dsn-parser": {
    heading: "Identify the driver behind a DSN",
    text: "Paste a sanitized JDBC URL, PDO data source or ODBC string. Check the detected format first, then inspect the parameter map. A port of zero means the parser found no explicit port in a typical connection string.",
  },
  "sql/elasticsearch-query-builder": {
    heading: "Combine a text search with a filter",
    text: "Select Bool and enter JSON arrays of query objects in Must and Filter. Keep scoring conditions in Must and use Filter for fixed restrictions such as availability. Inspect the JSON before generating a client snippet.",
  },
  "sql/er-diagram-generator": {
    heading: "Trace a foreign key between tables",
    text: "Include both CREATE TABLE statements and declare the relationship with REFERENCES. A column name ending in _id alone cannot establish the link. Choose ASCII to inspect the relationship without a diagram renderer.",
  },
  "sql/escape": {
    heading: "Distinguish a value from its delimiters",
    text: "Choose Single for a text literal such as O'Brien. Standard SQL doubles that apostrophe while preserving double quotes. The escaped text still needs the surrounding delimiters when used as a literal.",
  },
  "sql/explain-visualizer": {
    heading: "Compare estimated and actual rows",
    text: "Paste a PostgreSQL plan containing actual row counts. Use the tree to find the parent operation, then switch to the table to compare estimates. A large mismatch can help explain an unexpected join choice.",
  },
  "sql/formatter": {
    heading: "Read a join without losing its aliases",
    text: "Start with a compact query containing qualified names such as orders.total. Clause breaks separate the joins and filters while keeping the dots intact. Adjust Lines Between Statements when preparing several queries for review.",
  },
  "sql/index-advisor": {
    heading: "Review repeated filters across queries",
    text: "Paste several statements separated by semicolons and qualify columns with their table aliases. The report groups candidates by priority and removes repeated suggestions. Check your existing indexes and query plans before adding another one.",
  },
  "sql/insert-generator": {
    heading: "Set a conflict target for a batch",
    text: "Choose PostgreSQL or SQLite and supply the columns covered by a unique constraint. Update excludes those columns from its assignments. When all columns belong to the conflict target, a matching row stays unchanged.",
  },
  "sql/json-to-sql-insert": {
    heading: "Load records with different fields",
    text: "A field first seen in a later object still gets a column. Missing fields and explicit nulls both become SQL NULL. Review that behavior before importing into a table whose defaults should apply to missing values.",
  },
  "sql/migration-generator": {
    heading: "Review the rollback before applying a change",
    text: "Use raw names and SQL defaults such as 0 or 'pending'. Up produces the changes. Review adds a commented rollback in reverse order. Down keeps the entire rollback commented if an action needs manual reconstruction. Plan how to restore dropped data.",
  },
  "sql/minify": {
    heading: "Keep spaces inside comparison values",
    text: "Leave Preserve Strings enabled when a query matches labels containing repeated spaces or embedded punctuation. Remove Comments keeps optimizer hints and executable block comments. Retained line comments keep their terminating line break.",
  },
  "sql/mongodb-query-builder": {
    heading: "Check a projection before paging results",
    text: "For a Find operation, enter a JSON filter and projection separately. Add a stable sort with a unique tie breaker before setting Skip and Limit. Switch formats to compare shell, Node and Python syntax.",
  },
  "sql/redis-command-builder": {
    heading: "Check the lifetime of a cached value",
    text: "For Set, enter the expiry in seconds and inspect the generated EX argument. A value of 3600 gives one hour. The Redis CLI format targets the interactive prompt and quotes JSON values as a single argument.",
  },
  "sql/schema-diff": {
    heading: "Keep the comparison direction clear",
    text: "Put the current CREATE TABLE definitions first and the desired definitions second. A missing column on the right suggests a removal. Check apparent renames and constraints manually before using any proposed migration SQL.",
  },
  "sql/select-builder": {
    heading: "Express a range or a list precisely",
    text: "Use two values for BETWEEN, in lower and upper bound order. IN takes a nonempty list. For rows with no recorded completion time, choose IS NULL and leave the comparison value empty.",
  },
  "sql/sql-dialect-converter": {
    heading: "Check pagination after a dialect change",
    text: "A MySQL LIMIT of 20, 10 skips twenty rows and returns ten. PostgreSQL expresses that as LIMIT 10 OFFSET 20. Review converted types, defaults and functions against the target database before adopting the query.",
  },
  "sql/sql-explainer": {
    heading: "Separate row filters from group filters",
    text: "Paste a single grouped SELECT with both WHERE and HAVING. The explanation distinguishes the rows admitted to each group from the groups retained after aggregation. Read those steps before changing a report total.",
  },
  "sql/sql-index-suggester": {
    heading: "Inspect a slow search pattern",
    text: "Try one query with a WHERE condition and an ORDER BY clause. The suggestions list candidate indexes and flag patterns such as a leading wildcard. Verify any benefit with the database’s own query plan.",
  },
  "sql/sql-parser": {
    heading: "Check which expressions the query selects",
    text: "Paste one SELECT to inspect its columns, source table, joins and filters. A function such as COALESCE(nickname, name) counts as one expression. Look at the join condition separately when checking which records can match.",
  },
  "sql/sql-query-builder": {
    heading: "Build a multirow insert from JSON",
    text: "Select Insert and paste an array of objects in Values. The field names determine the columns and each object supplies a row. For Update, provide SET assignments without the SET keyword and check the WHERE condition.",
  },
  "sql/sql-to-nosql": {
    heading: "Translate a bounded search to a find query",
    text: "Start with a single table, explicit fields and simple comparisons. Repeated conditions on one field become an explicit conjunction. Choose a positive LIMIT because a MongoDB limit of zero removes the row cap.",
  },
  "sql/to-json": {
    heading: "Inspect a parsed expression tree",
    text: "Use the JSON output to locate the operands of a filter or the arguments of a function. A large numeric literal that cannot round-trip through a JavaScript number appears as text with a numeric flag.",
  },
  "sql/validator": {
    heading: "Spot an update that affects every row",
    text: "Check warnings even when a statement passes the syntax checks. A WHERE inside a subquery does not restrict the outer UPDATE. The validator checks common structural mistakes without querying a database or verifying table names.",
  },
};
export default sqlNotes;
