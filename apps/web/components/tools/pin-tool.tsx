"use client";

import { Pin } from "lucide-react";
import { useTranslations } from "next-intl";
import { useHydrated } from "@/hooks/use-hydrated";
import { usePinnedTools } from "@/hooks/use-pinned-tools";
import { cn } from "@/lib/utils";

export function PinTool({
  id,
  name,
  className,
}: {
  id: string;
  name: string;
  className?: string;
}): React.ReactElement {
  const t = useTranslations("home.hero");
  const { pinnedIds, togglePin } = usePinnedTools();
  const ready = useHydrated();
  const pinned = pinnedIds.includes(id);
  const label = t(pinned ? "unpin" : "pin", { name });
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={!ready}
      aria-pressed={pinned}
      onClick={() => togglePin(id)}
      className={cn(
        "text-muted-foreground hover:bg-accent hover:text-primary focus-visible:ring-ring grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg transition-colors focus-visible:ring-2",
        className
      )}
    >
      <Pin
        aria-hidden="true"
        className={cn("size-4 rotate-[32deg]", pinned && "fill-current")}
      />
    </button>
  );
}
