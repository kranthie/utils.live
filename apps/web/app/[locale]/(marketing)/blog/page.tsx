import { pageMetadata } from "@/lib/seo/page-metadata";
import type { Metadata } from "next";
import { allPosts } from "@/lib/blog";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { BlogPostsGrid } from "@/components/blog/blog-posts-grid";

interface BlogPageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({
  params,
}: BlogPageProps): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({
    locale,
    path: "/blog",
    title: "Developer Tool Guides",
    description:
      "Practical guides to JSON, regular expressions, timestamps, hashing, and other developer tasks, with tools you can try in your browser.",
  });
}

export default async function BlogPage({
  params,
}: BlogPageProps): Promise<React.ReactElement> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("blog.page");

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-14">
      <div className="mx-auto mb-6 max-w-3xl text-center sm:mb-10">
        <h1 className="mb-3 text-3xl font-bold tracking-tight text-balance sm:text-4xl lg:text-5xl">
          {t("heading")}
        </h1>
        <p className="text-muted-foreground text-base text-balance sm:text-lg">
          {t("description")}
        </p>
      </div>
      <BlogPostsGrid posts={allPosts} />
    </div>
  );
}
