interface PythonState {
  quote: string;
  brackets: number;
  continued: boolean;
}

/** Find an actual comment while tracking multiline strings and continued expressions. */
function pythonLine(line: string, state: PythonState): number {
  state.continued = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (state.quote) {
      if (ch === "\\") {
        i++;
        continue;
      }
      if (line.startsWith(state.quote, i)) {
        i += state.quote.length - 1;
        state.quote = "";
      }
    } else if (ch === "#") return i;
    else if (ch === "'" || ch === '"') {
      state.quote = line.startsWith(ch.repeat(3), i) ? ch.repeat(3) : ch;
      i += state.quote.length - 1;
    } else if ("([{".includes(ch)) state.brackets++;
    else if (")]}".includes(ch))
      state.brackets = Math.max(0, state.brackets - 1);
    else if (ch === "\\" && i === line.length - 1) state.continued = true;
  }
  return -1;
}

export function stripPythonComments(code: string): {
  output: string;
  commentsRemoved: number;
} {
  const state: PythonState = { quote: "", brackets: 0, continued: false };
  let commentsRemoved = 0;
  const output = code
    .split(/(\r\n|\r|\n)/)
    .map((line, i) => {
      if (i % 2) return line;
      const comment = pythonLine(line, state);
      if (comment < 0 || (i === 0 && line.startsWith("#!"))) return line;
      commentsRemoved++;
      return line.slice(0, comment);
    })
    .join("");
  return { output, commentsRemoved };
}

export function formatPython(code: string, indentSize: number): string {
  const levels = [0];
  const state: PythonState = { quote: "", brackets: 0, continued: false };
  return code
    .split(/\r\n?|\n/)
    .map((line, index) => {
      const literal = !!state.quote;
      const continuation = state.brackets > 0 || state.continued;
      const comment = pythonLine(line, state);
      if (literal || continuation) return line;
      const content = line.trimStart();
      if (!content) return "";
      let width = 0;
      for (const ch of line.slice(0, line.length - content.length))
        width += ch === "\t" ? 8 - (width % 8) : 1;
      let depth = levels.length - 1;
      if (comment >= 0 && !line.slice(0, comment).trim()) {
        while (depth && width < levels[depth]!) depth--;
        if (width > levels[depth]!) depth++;
      } else {
        if (width > levels[depth]!) levels.push(width);
        else {
          while (width < levels[levels.length - 1]!) levels.pop();
          if (width !== levels[levels.length - 1])
            throw new Error(
              "Indentation on line " +
                (index + 1) +
                " does not match an earlier block."
            );
        }
        depth = levels.length - 1;
      }
      return " ".repeat(indentSize * depth) + content;
    })
    .join("\n");
}
