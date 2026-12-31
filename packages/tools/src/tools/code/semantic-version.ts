/** The prerelease segment disallows leading zeroes in numeric identifiers. */
export function validPrerelease(label: string): boolean {
  return label
    .split(".")
    .every((part) => /^[a-z0-9-]+$/i.test(part) && !/^0\d+$/.test(part));
}

export function parseVersion(text: string): RegExpMatchArray | null {
  const parts = text.match(
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([a-z0-9.-]+))?(?:\+[a-z0-9-]+(?:\.[a-z0-9-]+)*)?$/i
  );
  return parts && (!parts[4] || validPrerelease(parts[4])) ? parts : null;
}
