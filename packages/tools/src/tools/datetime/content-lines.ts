// iCalendar and vCard share escaped text, CRLF delimiters and folded lines.
export function escapeText(value: string): string {
  return value.replace(/([\\;,])/g, "\\$1").replace(/\r\n?|\n/g, "\\n");
}

export function decodeText(value: string): string {
  return value.replace(/\\([\\;,nN])/g, (_, ch: string) =>
    ch.toLowerCase() === "n" ? "\n" : ch
  );
}

export function splitComponents(value: string): string[] {
  const parts: string[] = [];
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    if (value[i] === "\\") i++;
    else if (value[i] === ";") {
      parts.push(decodeText(value.slice(start, i)));
      start = i + 1;
    }
  }
  parts.push(decodeText(value.slice(start)));
  return parts;
}

function foldLine(value: string): string {
  if (/[\r\n]/.test(value))
    throw new Error("A property must fit on one logical line.");
  // Count UTF-8 bytes and reserve one byte for each continuation space.
  let width = 0;
  let line = "";
  for (const point of value) {
    const code = point.codePointAt(0)!;
    const size = code < 128 ? 1 : code < 2048 ? 2 : code < 65536 ? 3 : 4;
    if (width + size > 75) {
      line += "\r\n ";
      width = 1;
    }
    width += size;
    line += point;
  }
  return line;
}

export function serializeLines(lines: string[]): string {
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

interface Property {
  name: string;
  params: string;
  value: string;
}

function parseProperty(line: string): Property | undefined {
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') quoted = !quoted;
    if (!quoted && line[i] === ":") {
      const head = line.slice(0, i);
      const name = head.split(";", 1)[0]!;
      return {
        name: name.slice(name.lastIndexOf(".") + 1).toUpperCase(),
        params: head.slice(name.length),
        value: line.slice(i + 1),
      };
    }
  }
  return undefined;
}

// Match complete delimiters, never text inside a property. Only read fields
// at the requested depth so an event's alarm cannot overwrite its summary.
export function readRecords(
  text: string,
  type: "VCARD" | "VEVENT"
): Property[][] {
  const root = type === "VEVENT" ? "VCALENDAR" : type;
  const records: Property[][] = [];
  const stack: string[] = [];
  let foundRoot = false;
  let record: Property[] | undefined;
  const depth = type === root ? 1 : 2;
  const content = text.trim().replace(/(?:\r\n?|\n)[ \t]/g, "");
  for (const line of content.split(/\r\n?|\n/)) {
    const prop = parseProperty(line);
    if (!prop) continue;
    if (prop.name === "BEGIN") {
      const component = prop.value.trim().toUpperCase();
      stack.push(component);
      if (stack.length === 1 && component === root) foundRoot = true;
      if (stack.length === depth && stack[0] === root && component === type)
        record = [];
    } else if (prop.name === "END") {
      const component = prop.value.trim().toUpperCase();
      if (stack.pop() !== component)
        throw new Error(
          "Mismatched component ending. Check the BEGIN and END lines."
        );
      if (record && stack.length === depth - 1) {
        records.push(record);
        record = undefined;
      }
    } else if (record && stack.length === depth) record.push(prop);
  }
  if (!foundRoot) throw new Error("Missing BEGIN:" + root);
  if (stack.length) throw new Error("Missing END:" + stack.at(-1));
  return records;
}
