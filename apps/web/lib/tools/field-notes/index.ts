import type { ToolNote } from "../tool-notes";
import color from "./color";
import csv from "./csv";
import datetime from "./datetime";
import image from "./image";
import json from "./json";
import markdown from "./markdown";
import math from "./math";
import svg from "./svg";
import text from "./text";
import toml from "./toml";
import xml from "./xml";
import yaml from "./yaml";

interface Chapter {
  updated: string;
  entries: Record<string, ToolNote>;
}

// Imported only while building static pages and their sitemap. Pass just the
// selected note to the workspace. Add a revision when publishing new copy.
export const chapters: Record<string, Chapter> = {
  color: { updated: "2026-12-31", entries: color },
  csv: { updated: "2026-12-30", entries: csv },
  datetime: { updated: "2026-12-31", entries: datetime },
  image: { updated: "2026-12-31", entries: image },
  json: { updated: "2026-12-30", entries: json },
  markdown: { updated: "2026-12-31", entries: markdown },
  math: { updated: "2026-12-31", entries: math },
  svg: { updated: "2026-12-31", entries: svg },
  text: { updated: "2026-12-31", entries: text },
  toml: { updated: "2026-12-30", entries: toml },
  xml: { updated: "2026-12-30", entries: xml },
  yaml: { updated: "2026-12-30", entries: yaml },
};
