"use client";

import { Clock } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { useRecentTools } from "@/hooks/use-recent-tools";
import { cn } from "@/lib/utils";

interface RecentlyUsedToolsProps {
  tools: Array<{ id: string; name: string }>;
  maxItems?: number;
  className?: string;
}

export function RecentlyUsedTools({
  tools,
  maxItems = 6,
  className,
}: RecentlyUsedToolsProps): React.ReactElement | null {
  const t = useTranslations("tools.recentlyUsed");
  const search = useTranslations("tools.search");
  const { recentIds, clearRecentTools } = useRecentTools();
  const recentTools = recentIds
    .map((id) => tools.find((tool) => tool.id === id))
    .filter((tool) => tool !== undefined)
    .slice(0, maxItems);

  if (recentTools.length === 0) return null;

  return (
    <section className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Clock aria-hidden="true" className="text-muted-foreground h-5 w-5" />
          {t("title")}
        </h2>
        <Button
          variant="ghost"
          size="sm"
          onClick={clearRecentTools}
          aria-label={search("clearRecent")}
          className="text-muted-foreground min-h-11"
        >
          {t("clear")}
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        {recentTools.map((tool) => (
          <Link
            key={tool.id}
            href={`/tools/${tool.id}`}
            prefetch={false}
            className="bg-muted/50 hover:bg-muted inline-flex min-h-11 items-center rounded-full border px-4 py-2 text-sm font-medium"
          >
            {tool.name}
          </Link>
        ))}
      </div>
    </section>
  );
}
