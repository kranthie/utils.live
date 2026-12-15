import { pageMetadata } from "@/lib/seo/page-metadata";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { getPostBySlug, getAllSlugs } from "@/lib/blog";
import { Clock, Calendar, ArrowLeft, ExternalLink } from "lucide-react";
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
    title: post.title,
    description: post.description,
    publishedAt: post.publishedAt,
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

  return (
    <div className="container py-12 sm:py-20">
      <div className="mx-auto max-w-3xl">
        {/* Back link */}
        <Link
          href="/blog"
          className="text-muted-foreground hover:text-foreground mb-10 inline-flex items-center gap-2 text-sm transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("page.allArticles")}
        </Link>

        {/* Post header */}
        <header className="mb-10">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <span className="bg-primary/10 text-primary rounded-full px-3 py-1 text-xs font-semibold">
              {post.category}
            </span>
            <span className="text-muted-foreground flex items-center gap-1.5 text-sm">
              <Calendar className="h-3.5 w-3.5" />
              {formatDate(post.publishedAt)}
            </span>
            <span className="text-muted-foreground flex items-center gap-1.5 text-sm">
              <Clock className="h-3.5 w-3.5" />
              {t("page.minRead", { count: post.readingTimeMinutes })}
            </span>
          </div>
          <h1 className="mb-4 text-3xl leading-tight font-bold sm:text-4xl">
            {post.title}
          </h1>
          <p className="text-muted-foreground text-lg leading-relaxed">
            {post.description}
          </p>
        </header>

        {/* Divider */}
        <hr className="border-border mb-10" />

        {/* Markdown content */}
        <div className="guide-prose prose max-w-none wrap-anywhere">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[rehypeHighlight]}
            components={{
              table: ({ children }) => (
                <div className="my-8 overflow-x-auto">
                  <table className="my-0 wrap-normal">{children}</table>
                </div>
              ),
            }}
          >
            {post.content}
          </ReactMarkdown>
        </div>

        {/* CTA section */}
        {post.ctaTools.length > 0 && (
          <div className="bg-primary/5 border-primary/20 mt-14 rounded-2xl border p-6 sm:p-8">
            <h2 className="mb-2 text-xl font-semibold">{t("cta.heading")}</h2>
            <p className="text-muted-foreground mb-6 text-sm leading-relaxed">
              {t("cta.description")}
            </p>
            <div className="flex flex-wrap gap-3">
              {post.ctaTools.map((tool) => (
                <Link
                  key={tool.href}
                  href={tool.href}
                  className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium transition-colors"
                >
                  {tool.name}
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Bottom nav */}
        <div className="mt-12 border-t pt-8">
          <Link
            href="/blog"
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-2 text-sm transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("page.backToArticles")}
          </Link>
        </div>
      </div>
    </div>
  );
}
