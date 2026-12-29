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
    image: "/og/guides/index.png",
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
    <div className="site-width py-7 md:py-12">
      <div className="mb-6 max-w-[43rem]">
        <h1 className="page-title mb-3">{t("heading")}</h1>
        <p className="text-muted-foreground text-[15px] leading-relaxed md:text-base">
          {t("description")}
        </p>
      </div>
      <BlogPostsGrid
        posts={allPosts.map(({ content: _body, ...post }) => post)}
      />
    </div>
  );
}
