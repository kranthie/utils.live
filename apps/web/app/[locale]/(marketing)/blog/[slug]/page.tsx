import { pageMetadata } from "@/lib/seo/page-metadata";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { guideOutline, snippetSource } from "@/lib/blog/outline";
import { CodeSnippet } from "@/components/shared/code-snippet";
import { ToolIcon } from "@/components/shared/tool-icon";
import { GuideContents } from "@/components/blog/guide-contents";
import "@/styles/guides.css";
import { getPostBySlug, getAllSlugs } from "@/lib/blog";
import {
  Clock,
  Calendar,
  ArrowLeft,
  ArrowUpRight,
  ArrowUp,
  Link2,
} from "lucide-react";
import { setRequestLocale, getTranslations } from "next-intl/server";

interface PageProps {
  params: Promise<{ slug: string; locale: string }>;
}

export function generateStaticParams(): { slug: string }[] {
  return getAllSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug, locale } = await params;
  setRequestLocale(locale);
  const post = getPostBySlug(slug);

  if (!post) {
    return { title: "Post Not Found" };
  }

  return pageMetadata({
    locale,
    path: `/blog/${post.slug}`,
    image: `/og/guides/${post.slug}.png`,
    title: post.title,
    description: post.description,
    publishedAt: post.publishedAt,
    updatedAt: post.updatedAt,
  });
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export default async function BlogPostPage({
  params,
}: PageProps): Promise<React.ReactElement> {
  const { slug, locale } = await params;
  setRequestLocale(locale);
  const post = getPostBySlug(slug);
  const t = await getTranslations("blog");

  if (!post) {
    notFound();
  }

  const outline = guideOutline(post.content);
  const anchors = new Map(outline.map((item) => [item.line, item]));
  return (
    <div
      id="guide-start"
      className="site-width max-w-[70rem] pt-5 pb-12 sm:pt-8 sm:pb-16"
    >
      <Link
        href="/blog"
        prefetch={false}
        className="text-muted-foreground hover:text-primary mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium hover:underline sm:mb-6"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />{" "}
        {t("page.backToArticles")}
      </Link>
      <div className="guide-layout">
        <header className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
            <span className="text-primary font-semibold">{post.category}</span>
            <time
              className="text-muted-foreground inline-flex items-center gap-1.5"
              dateTime={post.publishedAt}
            >
              <Calendar className="size-3.5" aria-hidden="true" />
              {formatDate(post.publishedAt)}
            </time>
            {post.updatedAt && (
              <time className="text-muted-foreground" dateTime={post.updatedAt}>
                {t("page.updated", { date: formatDate(post.updatedAt) })}
              </time>
            )}
            <span className="text-muted-foreground inline-flex items-center gap-1.5">
              <Clock className="size-3.5" aria-hidden="true" />
              {t("page.minRead", { count: post.readingTimeMinutes })}
            </span>
          </div>
          <h1 className="text-[clamp(1.75rem,3.6vw,2.875rem)] leading-[1.14] font-[655] tracking-[-.045em] wrap-anywhere">
            {post.title}
          </h1>
          <p className="text-muted-foreground mt-4 text-base leading-relaxed sm:text-lg">
            {post.description}
          </p>
        </header>
        <aside className="min-w-0 space-y-5 lg:space-y-8">
          {post.ctaTools.length > 0 && (
            <div>
              <h2 className="section-label mb-3">{t("cta.heading")}</h2>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                {/* A guide can stay open through a deployment. Fetch the tool's
                    exported HTML and its matching scripts together. */}
                {post.ctaTools.map((tool) => (
                  <a
                    key={tool.href}
                    href={"/" + locale + tool.href}
                    className="tool-link surface flex min-h-12 items-center gap-2.5 p-2.5 pr-3 text-sm font-medium"
                  >
                    <ToolIcon
                      id={tool.href.replace("/tools/", "")}
                      className="size-8 [&>svg]:size-4"
                    />
                    {tool.name}
                    <ArrowUpRight
                      className="text-primary ml-auto size-4 shrink-0"
                      aria-hidden="true"
                    />
                  </a>
                ))}
              </div>
            </div>
          )}
          {outline.length > 0 && <GuideContents items={outline} />}
        </aside>
        <article className="min-w-0">
          <div className="guide-prose prose max-w-none wrap-anywhere">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[rehypeHighlight]}
              components={{
                h2: ({ node, children }) => {
                  const entry = anchors.get(node?.position?.start.line ?? -1);
                  return (
                    <h2 id={entry?.id} tabIndex={-1}>
                      {children}
                      {entry && (
                        <a
                          href={"#" + entry.id}
                          aria-label={
                            t("navigation.link") + " · " + entry.title
                          }
                          className="ml-2 inline-flex items-center"
                        >
                          <Link2 aria-hidden="true" className="size-4" />
                        </a>
                      )}
                    </h2>
                  );
                },
                pre: ({ node, children }) => {
                  const code = node?.children[0];
                  const classes =
                    code?.type === "element"
                      ? code.properties.className
                      : undefined;
                  const language = Array.isArray(classes)
                    ? classes
                        .map(String)
                        .find((name) => name.startsWith("language-"))
                        ?.slice(9)
                    : undefined;
                  const value = snippetSource(code).replace(/\n$/, "");
                  return (
                    <CodeSnippet language={language} value={value}>
                      <pre tabIndex={0}>{children}</pre>
                    </CodeSnippet>
                  );
                },
                table: ({ children }) => (
                  <div
                    className="guide-table my-7 overflow-x-auto rounded-xl border"
                    tabIndex={0}
                  >
                    <table className="my-0 wrap-normal">{children}</table>
                  </div>
                ),
              }}
            >
              {post.content}
            </ReactMarkdown>
          </div>
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t pt-5 text-sm font-medium">
            <Link
              href="/blog"
              prefetch={false}
              className="text-primary inline-flex min-h-11 items-center gap-2 hover:underline"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              {t("page.backToArticles")}
            </Link>
            <a
              className="text-muted-foreground hover:text-primary inline-flex min-h-11 items-center gap-2 hover:underline"
              href="#guide-start"
            >
              <ArrowUp className="size-4" aria-hidden="true" />
              {t("navigation.backTop")}
            </a>
          </div>
        </article>
      </div>
    </div>
  );
}
