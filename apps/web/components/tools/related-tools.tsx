"use client";

import { memo } from "react";
import { Link } from "@/i18n/navigation";
import { ArrowRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ToolIcon } from "@/components/shared/tool-icon";
import { toolSummary } from "@/lib/tools/tool-summary";

import { cn } from "@/lib/utils";

interface Tool {
  id: string;
  name: string;
  description: string;
  icon: string;
}

interface RelatedToolsProps {
  /**
   * Current tool ID (to exclude from list)
   */
  currentToolId: string;
  /**
   * Related tools to display
   */
  tools: Tool[];
  /**
   * Maximum number of tools to show
   * @default 4
   */
  maxTools?: number;
  /**
   * Additional CSS classes
   */
  className?: string;
}

export const RelatedTools = memo(function RelatedTools({
  currentToolId,
  tools,
  maxTools = 4,
  className,
}: RelatedToolsProps): React.ReactElement | null {
  const locale = useLocale();
  const t = useTranslations("tools.relatedTools");
  const filteredTools = tools
    .filter((tool) => tool.id !== currentToolId)
    .slice(0, maxTools);

  if (filteredTools.length === 0) {
    return null;
  }

  return (
    <div className={cn("space-y-4", className)}>
      <h2 className="section-title">{t("title")}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {filteredTools.map((tool) => (
          <Link
            key={tool.id}
            href={`/tools/${tool.id}`}
            prefetch={false}
            className="surface tool-link group flex items-start gap-3 p-3.5"
          >
            <ToolIcon id={tool.id} />
            <div className="min-w-0 flex-1 wrap-anywhere">
              <span className="group-hover:text-primary block text-[15px] font-semibold">
                {tool.name}
              </span>
              <span className="text-muted-foreground mt-1 block text-sm leading-snug">
                {toolSummary(tool.id, tool.description, locale)}
              </span>
            </div>
            <ArrowRight
              aria-hidden="true"
              className="text-muted-foreground group-hover:text-primary mt-1 size-4 shrink-0"
            />
          </Link>
        ))}
      </div>
    </div>
  );
});
