/** JSON literals differ from Python even when a string happens to contain "true". */
export function pythonJson(json: string): string {
  return json.replace(/"(?:[^"\\]|\\.)*"|\b(?:true|false|null)\b/g, (token) => {
    switch (token) {
      case "true":
        return "True";
      case "false":
        return "False";
      case "null":
        return "None";
      default:
        // Python would keep an escaped slash as a backslash plus a slash
        // and would split two JSON surrogate escapes into distinct code points.
        return JSON.stringify(JSON.parse(token) as string);
    }
  });
}
