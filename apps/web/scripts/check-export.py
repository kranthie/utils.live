"""Audit the entire static export without a network connection."""

from collections import Counter
from functools import lru_cache
import gzip
import hashlib
import json
from html.parser import HTMLParser
from pathlib import Path
from statistics import quantiles
import sys
from urllib.robotparser import RobotFileParser
from urllib.parse import unquote, urljoin, urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1] / "out"
ORIGIN = "https://utils.live"
HOME = ORIGIN + "/en"


class Document(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.builds = []
        self.canonical = []
        self.languages = []
        self.sharing_urls = []
        self.preview = []
        self.twitter = []
        self.scripts = set()
        self.links = set()
        self.ids = Counter()
        self.editor_assets = set()
        self.snippets = 0
        self.in_title = False
        self.title = ""
        self.blocked = False
        self.headings = 0
        self.feed(html)
        self.close()

    def handle_data(self, data):
        if self.in_title:
            self.title += data

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False

    def handle_starttag(self, tag, attrs):
        attributes = {key: value or "" for key, value in attrs}
        if tag == "html":
            self.builds.append(attributes.get("data-page-build"))
        if attributes.get("id"):
            self.ids[attributes["id"]] += 1
        if "code-snippet" in attributes.get("class", "").split():
            self.snippets += 1
        if tag == "link" and attributes.get("rel") == "preload" and attributes.get("href", "").startswith("/monaco/"):
            self.editor_assets.add(attributes["href"])
        if tag == "title":
            self.in_title = True
        if tag == "h1":
            self.headings += 1
        if tag == "link" and attributes.get("rel") == "canonical":
            self.canonical.append(attributes.get("href"))
        if tag == "link" and attributes.get("rel") == "alternate" and "hreflang" in attributes:
            self.languages.append((attributes["hreflang"], attributes.get("href")))
        if tag == "meta" and attributes.get("property") == "og:url":
            self.sharing_urls.append(attributes.get("content"))
        if tag == "meta" and attributes.get("property") == "og:image":
            self.preview.append(attributes.get("content"))
        if tag == "meta" and attributes.get("name") == "twitter:image":
            self.twitter.append(attributes.get("content"))
        if tag == "meta" and attributes.get("name", "").lower() in ("robots", "googlebot"):
            directives = attributes.get("content", "").lower().replace(",", " ").split()
            self.blocked |= bool({"noindex", "none"} & set(directives))
        if tag == "a" and attributes.get("href"):
            self.links.add(attributes["href"])
        if tag == "script" and attributes.get("src", "").startswith("/_next/"):
            self.scripts.add(urlsplit(attributes["src"]).path)


@lru_cache(maxsize=None)
def compressed_size(path):
    return len(gzip.compress(path.read_bytes(), compresslevel=6))


def share_file(path):
    if path == "/en":
        return "default.png"
    if path == "/en/blog":
        return "guides/index.png"
    if path.startswith("/en/blog/"):
        return "guides/" + path.removeprefix("/en/blog/") + ".png"
    if path.startswith("/en/tools/"):
        name = path.removeprefix("/en/tools/")
        return name + (".png" if "/" in name else "/index.png")
    return path.removeprefix("/en/") + ".png"


def audit(root):
    errors = []
    release = json.loads((root / "release.json").read_text())["id"]
    sitemap = ET.parse(root / "sitemap.xml")
    entries = [node.text for node in sitemap.findall(".//{*}loc")]
    urls = set(entries)
    if len(entries) != len(urls) or HOME not in urls:
        errors.append("Sitemap must include the homepage and list each URL once")
    for entry in sitemap.findall("{*}url"):
        url = entry.findtext("{*}loc")
        alternates = [(link.get("hreflang"), link.get("href"))
                      for link in entry.findall("{http://www.w3.org/1999/xhtml}link")
                      if link.get("rel") == "alternate"]
        if Counter(alternates) != Counter([("en", url), ("x-default", url)]):
            errors.append(f"Sitemap language links disagree with the public URL for {url}")
    # Compare independent inventories so an omitted page cannot silently pass.
    for page in (root / "en").rglob("*.html"):
        route = page.relative_to(root).with_suffix("").as_posix()
        if f"{ORIGIN}/{route}" not in urls:
            errors.append(f"Missing sitemap entry for {route}")
    catalog = json.loads((root / "en/search-index.json").read_text())["tools"]
    catalog_urls = {HOME + "/tools/" + tool["id"] for tool in catalog}
    tool_urls = {url for url in urls if url.startswith(HOME + "/tools/")
                 and urlsplit(url).path.count("/") == 4}
    if catalog_urls != tool_urls or len(catalog_urls) != len(catalog):
        errors.append("Search catalog and sitemap must list the same tools exactly once")

    robots = RobotFileParser()
    robots.parse((root / "robots.txt").read_text().splitlines())
    if f"{ORIGIN}/sitemap.xml" not in (robots.site_maps() or []):
        errors.append("Missing sitemap in robots.txt")

    # Missing documents bypass locale layouts. Verify the actual Pages fallback
    # independently of the successful sitemap routes.
    missing = Document((root / "404.html").read_text())
    if (missing.builds != [release] or not missing.blocked or missing.headings != 1
            or missing.ids["main-content"] != 1 or missing.canonical):
        errors.append("The exported 404 needs its own noindex, heading and release marker")
    destinations = {urljoin(HOME, href) for href in missing.links}
    if (not {HOME, HOME + "/tools", HOME + "/blog"} <= destinations
            or len(destinations & tool_urls) < 4 or not destinations <= urls):
        errors.append("Check static navigation and tool links on the exported 404")

    titles = Counter()
    previews = {}
    graph = {}
    section_ids = {}
    section_links = []
    html_sizes, navigation_sizes, scripts = [], [], []
    for url in sorted(urls):
        path = urlsplit(url).path
        if (
            url != ORIGIN + path
            or not (path == "/en" or path.startswith("/en/"))
            or path.endswith("/")
            or ".." in path.split("/")
        ):
            errors.append(f"Unexpected sitemap URL {url}")
            continue
        if not robots.can_fetch("Googlebot", url):
            errors.append(f"Googlebot is blocked by robots.txt for {url}")
        page = root / (path[1:] + ".html")
        if not page.is_file():
            errors.append(f"Missing export for {url}")
            continue
        doc = Document(page.read_text())
        section_ids[url] = doc.ids
        if doc.builds != [release]:
            errors.append(f"Wrong build identifier on {path}")
        if doc.canonical != [url] or doc.blocked or not doc.title.strip() or not doc.headings:
            errors.append(f"Check canonical, robots, title and H1 for {url}")
        if (doc.sharing_urls != [url]
                or Counter(doc.languages) != Counter([("en", url), ("x-default", url)])):
            errors.append(f"Check og:url and hreflang links for {url}")
        image = share_file(path)
        public = [f"{ORIGIN}/og/{image}"]
        if doc.preview != public or doc.twitter != public:
            errors.append(f"Wrong sharing image on {path}, expected {public[0]}")
        file = root / "og" / image
        if not file.is_file():
            errors.append(f"Missing sharing image for {path}")
        else:
            png = file.read_bytes()
            if (png[:16] != b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"
                    or int.from_bytes(png[16:20], "big") != 1200
                    or int.from_bytes(png[20:24], "big") != 630
                    or png[-8:] != b"IEND\xaeB\x60\x82"):
                errors.append(f"Expected a complete 1200 by 630 PNG for {path}")
            digest = hashlib.sha256(png).digest()
            if digest in previews:
                errors.append(f"Same sharing image for {path} and {previews[digest]}")
            previews[digest] = path

        titles[doc.title] += 1
        graph[url] = set()
        for src in doc.editor_assets:
            if not (root / src[1:]).is_file():
                errors.append(f"Missing editor asset {src} on {path}")
        for href in doc.links:
            target = urlsplit(urljoin(url, href))
            if target.netloc != "utils.live" or not target.path.startswith("/en"):
                continue
            destination = ORIGIN + target.path
            if target.fragment:
                section_links.append((path, destination, unquote(target.fragment)))
            if destination not in urls:
                errors.append(f"{path} links to unlisted {href}")
            graph[url].add(destination)
        if url in tool_urls:
            if doc.snippets < 2 or any(doc.ids[name] != 1 for name in ("workspace", "examples", "documentation")):
                errors.append(f"Check the static workspace, sample and documentation on {path}")
            examples = [key for key in doc.ids if key.startswith("example-")]
            if not examples or any(doc.ids[key] != 1 for key in examples):
                errors.append(f"Missing or duplicate public example link on {path}")
            html_sizes.append(page.stat().st_size)
            navigation_sizes.append(page.with_suffix(".txt").stat().st_size)
            if not doc.scripts:
                errors.append(f"Missing application scripts on {path}")
            scripts.append(
                sum(compressed_size(root / src[1:]) for src in doc.scripts)
            )

    # A guide can link directly to a named example on another page.
    # Wait until all destinations have been parsed before resolving fragments.
    for path, destination, fragment in section_links:
        if section_ids.get(destination, {}).get(fragment) != 1:
            errors.append(f"Missing or ambiguous section {destination}#{fragment} on {path}")
    for title, count in titles.items():
        if count > 1:
            errors.append(f"Duplicate page title ({count} pages) {title}")
    reachable = set()
    queue = [HOME]
    while queue:
        url = queue.pop()
        if url not in reachable:
            reachable.add(url)
            queue.extend(graph.get(url, ()))
    for orphan in sorted(urls - reachable):
        errors.append(f"No static link path from home to {orphan}")
    print(f"Checked {len(urls)} sitemap URLs and {len(html_sizes)} tool pages")
    if len(html_sizes) < 724:
        errors.append("Expected at least 724 published tools")
    else:
        # Use p95 to catch cross-site regressions and a separate maximum for outliers.
        for label, values, budget, ceiling in [
            ("HTML", html_sizes, 135000, 250000),
            ("Navigation data", navigation_sizes, 70000, 155000),
            ("Initial scripts (gzip)", scripts, 390000, 450000),
        ]:
            p95 = int(quantiles(values, n=100)[94])
            print(f"{label} bytes, p95 {p95}, max {max(values)}")
            if p95 > budget or max(values) > ceiling:
                errors.append(f"{label} exceeded p95 {budget} or max {ceiling} bytes")
    print(f"Checked {len(previews)} distinct sharing images")
    return errors


if __name__ == "__main__":
    failures = audit(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT)
    if failures:
        raise SystemExit("\n".join(failures[:25]))
