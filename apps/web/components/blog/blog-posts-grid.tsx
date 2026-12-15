import { ArrowRight, Clock } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { BlogPost } from "@/lib/blog";
import { cn } from "@/lib/utils";

interface BlogPostsGridProps {
  posts: BlogPost[];
}

// Keep article bodies on the server and every guide link in the initial HTML.
export async function BlogPostsGrid({
  posts,
}: BlogPostsGridProps): Promise<React.ReactElement> {
  const t = await getTranslations("blog.page");
  const format = await getFormatter();

  return (
    <div className="grid gap-3 sm:grid-cols-2 sm:gap-5">
      {posts.map((post, index) => {
        const featured = index === 0;
        const titleId = "guide-" + post.slug;
        return (
          <article
            key={post.slug}
            className={cn("min-w-0", featured && "sm:col-span-2")}
          >
            <Link
              href={"/blog/" + post.slug}
              prefetch={false}
              aria-labelledby={titleId}
              className={cn(
                "group bg-card hover:border-brand/50 focus-visible:ring-ring flex h-full flex-col rounded-xl border p-4 transition-colors focus-visible:ring-2 sm:p-6",
                featured && "border-brand/30 bg-brand/5 sm:p-8"
              )}
            >
              <div className="mb-2 flex flex-wrap items-center gap-3 text-xs sm:mb-3">
                <span className="bg-brand/10 rounded-full px-2 py-1 font-semibold text-indigo-700 dark:text-indigo-300">
                  {post.category}
                </span>
                <span className="text-muted-foreground inline-flex items-center gap-1">
                  <Clock aria-hidden="true" className="size-3.5" />
                  {t("minRead", { count: post.readingTimeMinutes })}
                </span>
              </div>
              <h2
                id={titleId}
                className={cn(
                  "mb-2 leading-snug font-semibold tracking-tight wrap-anywhere",
                  featured ? "text-xl sm:text-3xl" : "text-base sm:text-lg"
                )}
              >
                {post.title}
              </h2>
              <p
                className={cn(
                  "text-muted-foreground mb-3 text-sm sm:mb-5",
                  featured ? "max-w-3xl sm:text-base" : "line-clamp-2"
                )}
              >
                {post.description}
              </p>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                <time
                  className="text-muted-foreground"
                  dateTime={post.publishedAt}
                >
                  {format.dateTime(new Date(post.publishedAt), {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                    timeZone: "UTC",
                  })}
                </time>
                <span className="inline-flex items-center gap-1 font-medium text-indigo-700 group-hover:underline dark:text-indigo-300">
                  {t("readArticle")}
                  <ArrowRight aria-hidden="true" className="size-4" />
                </span>
              </div>
            </Link>
          </article>
        );
      })}
    </div>
  );
}
