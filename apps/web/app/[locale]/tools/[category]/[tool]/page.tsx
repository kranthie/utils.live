import type { Metadata } from "next";
import { ShieldCheck, Code2, BookOpen } from "lucide-react";
import { notFound } from "next/navigation";
import {
  setRequestLocale,
  getMessages,
  getTranslations,
} from "next-intl/server";
import type { AbstractIntlMessages } from "next-intl";
import {
  getTool,
  getPrimeSample,
  getRelatedTools,
  getCategoryInfo,
  getAllToolCards,
} from "@/lib/tools/get-tool";
import { generateToolJsonLd } from "@/lib/seo/json-ld";
import { getToolSeoDescription } from "@/lib/seo/description-helper";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { PinTool } from "@/components/tools/pin-tool";
import { ToolIcon } from "@/components/shared/tool-icon";
import { toolIntro } from "@/lib/tools/tool-intro";
import { toolNotes } from "@/lib/tools/tool-notes";
import { WorkspaceMessages } from "@/components/providers/workspace-messages";
import { workspaceMessages } from "@/i18n/workspace-messages";
import { ToolPageClient } from "./tool-page-client";
import { Link } from "@/i18n/navigation";
import { allPosts } from "@/lib/blog";
import { pageMetadata } from "@/lib/seo/page-metadata";

interface ToolPageParams {
  locale: string;
  category: string;
  tool: string;
}

interface ToolPageProps {
  params: Promise<ToolPageParams>;
}

/**
 * Generate static params for all tools.
 * Each registered tool has one statically exported page per active locale.
 */
export function generateStaticParams(): Array<{
  category: string;
  tool: string;
}> {
  const tools = getAllToolCards();

  return tools.map((tool) => {
    const parts = tool.id.split("/");
    return { category: parts[0] ?? "", tool: parts[1] ?? "" };
  });
}

/**
 * Generate metadata for tool pages.
 */
export async function generateMetadata({
  params,
}: ToolPageProps): Promise<Metadata> {
  const { locale, category, tool: toolSlug } = await params;
  setRequestLocale(locale);
  const toolData = getTool(category, toolSlug);

  if (!toolData) {
    return {
      title: "Tool Not Found",
      description: "The requested tool could not be found.",
    };
  }

  const { meta } = toolData;
  const categoryInfo = getCategoryInfo(category);

  // Use localized tool name/description from messages (fallback to meta)
  const messages = await getMessages();
  const categoryMessages = (
    messages.toolMeta as AbstractIntlMessages | undefined
  )?.[category] as Record<string, Record<string, string>> | undefined;
  const toolMessages = categoryMessages?.[toolSlug];
  const localizedMeta = {
    ...meta,
    name: toolMessages?.name ?? meta.name,
    description: toolMessages?.description ?? meta.description,
  };
  const seoDescription =
    toolMessages?.seoDescription ??
    getToolSeoDescription(localizedMeta.description);

  const localizedName = localizedMeta.name;

  const title =
    toolMessages?.seoTitle ??
    `${localizedName} Online - Free ${categoryInfo?.name ?? category}`;

  return pageMetadata({
    locale,
    path: `/tools/${category}/${toolSlug}`,
    title,
    description: seoDescription,
    keywords: meta.keywords,
    image: `/og/${meta.id}.png`,
  });
}

export default async function ToolPage({
  params,
}: ToolPageProps): Promise<React.ReactElement> {
  const { locale, category, tool: toolSlug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("tools");
  const toolData = getTool(category, toolSlug);

  if (!toolData) {
    notFound();
  }

  const { meta, ui, inputSchema, optionsSchema, outputSchema, examples } =
    toolData;

  // Resolve localized tool name/description from messages (fallback to meta)
  const messages = await getMessages();
  const categoryMessages = (
    messages.toolMeta as AbstractIntlMessages | undefined
  )?.[category] as Record<string, Record<string, string>> | undefined;
  const toolMessages = categoryMessages?.[toolSlug];
  const toolName = toolMessages?.name ?? meta.name;
  const toolDescription = toolMessages?.description ?? meta.description;

  const guides = allPosts.filter((post) =>
    post.ctaTools.some((link) => link.href === `/tools/${meta.id}`)
  );
  const nav = await getTranslations("common.nav");

  const intro =
    new Map([
      ["json/formatter", t("shell.formatterIntro")],
      ["json/tree-viewer", t("shell.treeIntro")],
      ["math/prime-factorization", t("shell.primeIntro")],
      ["regex/regex-tester", t("shell.regexIntro")],
    ]).get(meta.id) ?? toolIntro(toolDescription);

  // Get related tools with localized names
  const relatedToolsRaw = getRelatedTools(meta.id);
  const relatedTools = relatedToolsRaw.map((rt) => {
    const [rtCat, rtSlug] = rt.id.split("/");
    const rtMessages = (
      messages.toolMeta as
        | Record<string, Record<string, Record<string, string>>>
        | undefined
    )?.[rtCat ?? ""]?.[rtSlug ?? ""];
    return {
      ...rt,
      name: rtMessages?.name ?? rt.name,
      description: rtMessages?.description ?? rt.description,
    };
  });
  const categoryInfo = getCategoryInfo(category);
  const categoryMetaMessages = messages.categoryMeta as
    | Record<string, Record<string, string>>
    | undefined;
  const localizedCategoryName =
    categoryMetaMessages?.[category]?.name ?? categoryInfo?.name ?? category;

  // Generate breadcrumbs with translated labels
  const breadcrumbs = [
    { label: t("breadcrumbs.home"), href: "/" },
    { label: t("breadcrumbs.tools"), href: "/tools" },
    { label: localizedCategoryName, href: `/tools/${category}` },
    { label: toolName },
  ];

  // Generate JSON-LD
  const jsonLd = generateToolJsonLd(locale, {
    id: meta.id,
    name: toolName,
    description: toolIntro(toolDescription),
  });

  const groups = workspaceMessages(messages, meta.id);
  const workspace = (
    <ToolPageClient
      key={meta.id}
      navigation={
        <>
          <Breadcrumb
            locale={locale}
            items={breadcrumbs}
            className="min-w-0 text-[13px] font-medium max-[400px]:[&_li:first-child_a_span]:sr-only [&_li:last-child]:sr-only"
          />
          <div className="text-muted-foreground ml-auto hidden items-center gap-4 text-[13px] font-medium md:flex">
            {examples.length > 0 && (
              <a
                href="#examples"
                className="hover:text-primary flex items-center gap-2 hover:underline"
              >
                <Code2 className="size-4" aria-hidden="true" />
                {t("documentation.examples")}
              </a>
            )}
            <a
              href="#documentation"
              className="hover:text-primary flex items-center gap-2 hover:underline"
            >
              <BookOpen className="size-4" aria-hidden="true" />
              {t("documentation.title")}
            </a>
            {guides.length > 0 && (
              <a
                href="#tool-guides"
                className="hover:text-primary hover:underline"
              >
                {nav("guides")}
              </a>
            )}
          </div>
        </>
      }
      heading={
        <div
          id="workspace"
          tabIndex={-1}
          className="min-w-0 space-y-1.5 md:space-y-2"
        >
          <div className="flex items-center gap-2 sm:gap-3">
            <ToolIcon
              id={meta.id}
              className="size-9 sm:size-11 sm:[&>svg]:size-[22px]"
            />
            <h1 className="min-w-0 text-[clamp(1.25rem,6.2vw,1.5rem)] leading-tight font-[675] tracking-[-0.045em] wrap-anywhere sm:text-[clamp(1.625rem,2.8vw,2.125rem)]">
              {toolName}
            </h1>
            <PinTool
              id={meta.id}
              name={toolName}
              className="aria-pressed:bg-brand/10 aria-pressed:text-primary"
            />
            <span className="text-success ml-auto hidden shrink-0 items-center gap-2 text-[13px] font-medium lg:inline-flex">
              <ShieldCheck className="size-4" aria-hidden="true" />
              {t("shell.browser")}
            </span>
          </div>
          <p className="text-muted-foreground max-w-4xl text-[13px] leading-relaxed wrap-anywhere sm:text-base">
            {intro}
          </p>
        </div>
      }
      hasGuides={guides.length > 0}
      tool={meta}
      notes={toolNotes(locale, meta.id)?.sections}
      ui={ui}
      inputSchema={inputSchema}
      optionsSchema={optionsSchema}
      outputSchema={outputSchema}
      relatedTools={relatedTools}
      examples={examples}
      primeSample={
        meta.id === "math/prime-factorization"
          ? await getPrimeSample()
          : undefined
      }
    />
  );

  return (
    <>
      <JsonLd data={jsonLd} />

      <div className="mx-auto flex w-full min-w-0 flex-col gap-4 sm:gap-5">
        {/* Tool interface (client component) */}
        {Object.keys(groups).length ? (
          <WorkspaceMessages groups={groups}>{workspace}</WorkspaceMessages>
        ) : (
          workspace
        )}
        {guides.length > 0 && (
          <section aria-labelledby="tool-guides" className="grid gap-2">
            <h2 id="tool-guides" tabIndex={-1} className="section-title mb-1">
              {nav("guides")}
            </h2>
            {guides.map((post) => (
              <Link
                key={post.slug}
                href={`/blog/${post.slug}`}
                prefetch={false}
                className="bg-card hover:border-brand/60 focus-visible:ring-brand flex min-h-12 items-center justify-between gap-4 rounded-xl border px-4 py-3 text-sm font-medium transition-colors focus-visible:ring-2"
              >
                <span className="wrap-anywhere">{post.title}</span>
                <span aria-hidden="true">→</span>
              </Link>
            ))}
          </section>
        )}
      </div>
    </>
  );
}
