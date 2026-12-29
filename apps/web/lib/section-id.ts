/** Use published titles only. Reordering unrelated sections keeps existing links valid. */
export function sectionId(title: string, names: Set<string>): string {
  const base =
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
      .replace(/^-|-$/g, "") || "section";
  let id = base;
  let n = 1;
  while (names.has(id)) id = base + "-" + ++n;
  names.add(id);
  return id;
}
