"use client";

import { ResultLink } from "./result-link";
import type { UnitQuery } from "@/lib/tools/unit-navigation";
import { ToolIcon } from "@/components/shared/tool-icon";
import { useLocale } from "next-intl";
import { toolSummary } from "@/lib/tools/tool-summary";
import { cn } from "@/lib/utils";
import { PinTool } from "./pin-tool";

interface ToolCardMediumProps {
  tool: {
    id: string;
    name: string;
    description: string;
    icon?: string;
    conversion?: UnitQuery;
  };
  prefetch?: boolean;
  className?: string;
}

export function ToolCardMedium({
  tool,
  prefetch = false,
  className,
}: ToolCardMediumProps): React.ReactElement {
  const summary = toolSummary(tool.id, tool.description, useLocale());
  return (
    <div className={cn("surface tool-link relative h-full", className)}>
      <ResultLink
        conversion={tool.conversion}
        href={`/tools/${tool.id}`}
        prefetch={prefetch}
        className="hover:text-primary flex h-full min-w-0 items-start gap-3 rounded-xl py-3 pr-10 pl-3 sm:gap-3.5 sm:py-4 sm:pl-4"
      >
        <ToolIcon id={tool.id} className="size-9 sm:size-10" />
        <span className="min-w-0 flex-1 wrap-anywhere">
          <span className="block text-[15px] font-[610] tracking-[-0.02em]">
            {tool.name}
          </span>
          <span className="text-muted-foreground mt-1 block text-sm leading-snug">
            {tool.conversion ? (
              <span className="text-primary font-mono font-semibold">
                {tool.conversion.label}
              </span>
            ) : (
              summary
            )}
          </span>
        </span>
      </ResultLink>
      <PinTool
        id={tool.id}
        name={tool.name}
        className="aria-pressed:text-primary absolute top-0.5 right-0.5"
      />
    </div>
  );
}
