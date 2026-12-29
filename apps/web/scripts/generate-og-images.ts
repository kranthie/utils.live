/* eslint-disable no-console -- build progress */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getAllTools, getAllCategories } from "@utils-live/tools";
import { allPosts } from "../lib/blog";
import { toolSymbol } from "../components/shared/tool-icon";
import { toolSummary } from "../lib/tools/tool-summary";
import { type Card, renderCard } from "./share-card";

const tools = getAllTools();
const categories = getAllCategories();
const directory = join(dirname(fileURLToPath(import.meta.url)), "../public/og");
const sentences = new Intl.Segmenter("en", { granularity: "sentence" });
function first(description: string): string {
  for (const { segment } of sentences.segment(description))
    return segment.trim();
  throw new Error("A sharing card needs a description.");
}
const cards = new Map<string, Card>();
function add(id: string, card: Card): void {
  if (cards.has(id) || !/^[a-z0-9-]+(?:\/[a-z0-9-]+)?$/.test(id))
    throw new Error("Invalid or duplicate sharing ID " + id);
  cards.set(id, card);
}

add("default", {
  title: "Developer tools",
  eyebrow: tools.length + " tools  ·  " + categories.length + " categories",
  summary:
    "Format JSON, test a regex or convert a file. Run tools in your browser without an account.",
  name: "Code2",
  tone: "teal",
});
add("tools", {
  title: "Explore tools",
  eyebrow: categories.length + " categories",
  summary: "Search by task, browse categories and pin the tools you use most.",
  name: "Search",
  tone: "teal",
});
add("contact", {
  title: "Contact the team",
  eyebrow: "Get in touch",
  summary:
    "Report a bug, suggest a tool or tell us how we can improve utils.live.",
  name: "Mail",
  tone: "blue",
});
add("about", {
  title: "About utils.live",
  eyebrow: "How it works",
  summary: "Learn how our open source tools process your input in the browser.",
  name: "ShieldCheck",
  tone: "teal",
});
add("guides/index", {
  title: "Developer guides",
  eyebrow: allPosts.length + " guides",
  summary:
    "Follow practical examples for JSON, regular expressions, timestamps and more.",
  name: "BookOpen",
  tone: "teal",
});
for (const post of allPosts)
  add("guides/" + post.slug, {
    title: post.title,
    eyebrow: "Guide  ·  " + post.readingTimeMinutes + " min read",
    summary: first(post.description),
    name: "BookOpen",
    tone: "amber",
  });
for (const category of categories) {
  const group = tools.filter((tool) => tool.meta.category === category.id);
  add(category.id + "/index", {
    title: category.name,
    eyebrow: group.length + (group.length === 1 ? " tool" : " tools"),
    summary: category.description,
    ...toolSymbol(category.id),
  });
  for (const { meta } of group)
    add(meta.id, {
      title: meta.name,
      eyebrow: category.name,
      summary: toolSummary(meta.id, meta.description, "en"),
      ...toolSymbol(meta.id),
    });
}
for (const [id, card] of cards) {
  const file = join(directory, id + ".png");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, renderCard(card));
}
console.log(
  "Wrote " +
    cards.size +
    " sharing images for " +
    tools.length +
    " tools, " +
    categories.length +
    " categories and " +
    allPosts.length +
    " guides."
);
