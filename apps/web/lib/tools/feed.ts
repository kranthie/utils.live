export const feedPreviews = [
  "feeds/rss-generator",
  "feeds/atom-generator",
  "feeds/rss-parser",
  "feeds/atom-parser",
  "feeds/json-feed-parser",
  "feeds/opml-parser",
  "feeds/feed-merger",
] as const;

export type FeedId = (typeof feedPreviews)[number];

export function hasFeedPreview(id?: string): id is FeedId {
  return feedPreviews.some((feed) => feed === id);
}

export function isFeedGenerator(id: string): boolean {
  return id === "feeds/rss-generator" || id === "feeds/atom-generator";
}
