const CATEGORY_ICONS: Record<string, string> = {
  json: "{ }",
  yaml: "\u{1F4C4}",
  xml: "\u{1F3F7}\uFE0F",
  csv: "\u{1F4CA}",
  toml: "\u2699\uFE0F",
  data: "\u{1F4E6}",
  encoding: "\u{1F524}",
  text: "\u{1F4C3}",
  markdown: "\u{1F4DD}",
  html: "\u{1F310}",
  css: "\u{1F3A8}",
  code: "\u{1F4BB}",
  crypto: "\u{1F510}",
  jwt: "\u{1F511}",
  regex: "\u{1F50D}",
  datetime: "\u{1F4C5}",
  math: "\u{1F522}",
  color: "\u{1F3A8}",
  diagram: "\u{1F4C8}",
  image: "\u{1F5BC}\uFE0F",
  svg: "\u{1F4D0}",
  web: "\u{1F30D}",
  api: "\u2601\uFE0F",
  sql: "\u{1F5C3}\uFE0F",
  network: "\u{1F4E1}",
  misc: "\u{1F527}",
};

export function getCategoryIcon(categoryId: string): string {
  return CATEGORY_ICONS[categoryId] ?? "\u{1F527}";
}
