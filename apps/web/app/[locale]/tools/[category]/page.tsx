import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  setRequestLocale,
  getTranslations,
  getMessages,
} from "next-intl/server";
import {
  getToolsInCategory,
  getCategoryInfo,
  getCategorySummaries,
} from "@/lib/tools/get-tool";
import {
  generateBreadcrumbJsonLd,
  generateCategoryItemListJsonLd,
} from "@/lib/seo/json-ld";
import { JsonLdMultiple } from "@/components/seo/json-ld";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { CategoryToolsClient } from "@/components/tools/category-tools-client";
import { ToolIcon } from "@/components/shared/tool-icon";
import { pageMetadata } from "@/lib/seo/page-metadata";

interface CategoryPageParams {
  locale: string;
  category: string;
}

interface CategoryPageProps {
  params: Promise<CategoryPageParams>;
}

/**
 * Generate static params for all categories.
 */
export function generateStaticParams(): Array<{ category: string }> {
  const categories = getCategorySummaries();
  return categories.map((cat) => ({ category: cat.id }));
}

/**
 * Generate metadata for category pages.
 */
export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { locale, category } = await params;
  setRequestLocale(locale);
  const categoryInfo = getCategoryInfo(category);

  if (!categoryInfo) {
    return {
      title: "Category Not Found",
      description: "The requested category could not be found.",
    };
  }

  // Extract keyword phrases from category description (first sentence words)
  const descWords = categoryInfo.description
    .split(/[.,]/)[0]
    ?.toLowerCase()
    .replace(/free online /g, "")
    .trim();

  const keywords = [
    categoryInfo.name.toLowerCase(),
    `free online ${categoryInfo.name.toLowerCase()}`,
    `${categoryInfo.name.toLowerCase()} online`,
    ...(descWords ? [descWords] : []),
  ];

  return pageMetadata({
    locale,
    path: `/tools/${category}`,
    title: `Free Online ${categoryInfo.name} - ${categoryInfo.toolCount} Tools`,
    description: categoryInfo.description,
    keywords,
    image: `/og/${category}/index.png`,
  });
}

export default async function CategoryPage({
  params,
}: CategoryPageProps): Promise<React.ReactElement> {
  const { locale, category } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("tools");

  const categoryInfo = getCategoryInfo(category);
  const tools = getToolsInCategory(category);

  if (!categoryInfo || tools.length === 0) {
    notFound();
  }

  // Resolve localized names from messages
  const messages = await getMessages();
  const categoryMetaMessages = messages.categoryMeta as
    | Record<string, Record<string, string>>
    | undefined;
  const toolMetaMessages = messages.toolMeta as
    | Record<string, Record<string, Record<string, string>>>
    | undefined;

  const localizedCategoryName =
    categoryMetaMessages?.[category]?.name ?? categoryInfo.name;
  const localizedCategoryDesc =
    categoryMetaMessages?.[category]?.description ?? categoryInfo.description;

  // Translate tool names and subgroups for client component
  const subgroupMessages = messages.subgroupMeta as
    | Record<string, string>
    | undefined;
  const localizedTools = tools.map((tool) => {
    const slug = tool.id.split("/")[1] ?? "";
    const toolMsg = toolMetaMessages?.[category]?.[slug];
    return {
      ...tool,
      name: toolMsg?.name ?? tool.name,
      description: toolMsg?.description ?? tool.description,
      subgroup: tool.subgroup
        ? (subgroupMessages?.[tool.subgroup] ?? tool.subgroup)
        : undefined,
    };
  });

  // Generate breadcrumbs with translated labels
  const breadcrumbs = [
    { label: t("breadcrumbs.home"), href: "/" },
    { label: t("breadcrumbs.tools"), href: "/tools" },
    { label: localizedCategoryName },
  ];
  const breadcrumbJsonLd = generateBreadcrumbJsonLd(locale, breadcrumbs);
  const itemListJsonLd = generateCategoryItemListJsonLd(
    locale,
    category,
    localizedCategoryName,
    localizedCategoryDesc,
    localizedTools
  );

  return (
    <>
      <JsonLdMultiple items={[breadcrumbJsonLd, itemListJsonLd]} />

      <div className="flex flex-col gap-4 sm:gap-6">
        {/* Breadcrumb navigation */}
        <Breadcrumb locale={locale} items={breadcrumbs} includeJsonLd={false} />

        {/* Category header */}
        <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 sm:gap-x-4">
          <ToolIcon
            id={category}
            className="size-11 sm:row-span-2 sm:size-16 sm:rounded-2xl sm:[&>svg]:size-8"
          />
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="page-title">{localizedCategoryName}</h1>
            <span className="text-muted-foreground mt-0.5 text-[13px] tabular-nums">
              {t("categories.toolsAvailable", {
                count: categoryInfo.toolCount,
              })}
            </span>
          </div>
          <p className="text-muted-foreground col-span-full max-w-3xl text-sm leading-relaxed sm:col-auto sm:text-base">
            {localizedCategoryDesc}
          </p>
        </div>

        {/* Tools grid with search + subgroup filtering */}
        <CategoryToolsClient tools={localizedTools} />
      </div>
    </>
  );
}
