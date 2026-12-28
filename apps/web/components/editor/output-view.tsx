"use client";

import { useTranslations } from "next-intl";
import { useHydrated } from "@/hooks/use-hydrated";

export function OutputView({
  first,
  second,
  active,
  onSelect,
  detail,
}: {
  first: string;
  second: string;
  active: boolean;
  onSelect: (second: boolean) => void;
  detail?: React.ReactNode;
}): React.ReactElement {
  const t = useTranslations("tools.shell");
  const ready = useHydrated();
  return (
    <div
      role="group"
      aria-label={t("outputView")}
      className="flex min-w-0 shrink-0 items-center border-b px-2 sm:px-3"
    >
      {[first, second].map((title, index) => (
        <button
          key={title}
          type="button"
          disabled={!ready}
          aria-pressed={active === (index === 1)}
          className="text-muted-foreground hover:text-primary aria-pressed:border-primary aria-pressed:text-primary min-h-11 min-w-0 cursor-pointer border-b-2 border-transparent px-2 text-[13px] font-medium wrap-anywhere sm:px-3 md:min-h-9"
          onClick={() => onSelect(index === 1)}
        >
          {title}
        </button>
      ))}
      {detail}
    </div>
  );
}
