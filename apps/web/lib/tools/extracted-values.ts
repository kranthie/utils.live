const keys: Record<string, string> = {
  "text/email-extractor": "emails",
  "text/hashtag-extractor": "hashtags",
  "text/ip-extractor": "ips",
  "text/mention-extractor": "mentions",
  "text/number-extractor": "numbers",
  "text/phone-extractor": "phones",
  "text/url-extractor": "urls",
  "markdown/image-extractor": "images",
  "markdown/link-extractor": "links",
};

export const extractionTools = Object.keys(keys);

export interface ExtractedValue {
  value: string;
  label?: string;
}

export interface ValueFilter {
  query: string;
  unique: boolean;
}

export const unfiltered: ValueFilter = { query: "", unique: false };

/** The full report retains empty destinations. A text file needs one nonempty value per line. */
export function extractedValues(
  id: string,
  data: Record<string, unknown>
): ExtractedValue[] | undefined {
  const key = keys[id];
  if (!key) return;
  const values = data[key];
  if (!Array.isArray(values)) return;
  const list: ExtractedValue[] = [];
  for (const item of values as unknown[]) {
    if (typeof item === "string" || typeof item === "number") {
      list.push({ value: String(item) });
    } else if (item && typeof item === "object") {
      const entry = item as Record<string, unknown>;
      const value = key === "images" ? entry.src : entry.url;
      const label = key === "images" ? entry.alt : entry.text;
      if (typeof value === "string" && value)
        list.push({
          value,
          label: typeof label === "string" ? label : undefined,
        });
    }
  }
  return list;
}

export function selectValues(
  values: ExtractedValue[],
  filter: ValueFilter
): ExtractedValue[] {
  const query = filter.query.trim().toLowerCase();
  if (!filter.unique && !query) return values;
  const seen = new Set<string>();
  return values.filter(({ value, label }) => {
    if (
      query &&
      !value.toLowerCase().includes(query) &&
      !label?.toLowerCase().includes(query)
    )
      return false;
    // Paths, anchor fragments and identifier case can be meaningful.
    if (!filter.unique) return true;
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  });
}
