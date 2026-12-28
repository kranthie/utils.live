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
  return (
    <OutputChoices
      choices={[first, second]}
      active={active ? 1 : 0}
      onSelect={(index) => onSelect(index === 1)}
      detail={detail}
    />
  );
}

export function OutputChoices({
  choices,
  active,
  onSelect,
  detail,
}: {
  choices: string[];
  active: number;
  onSelect: (index: number) => void;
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
      {choices.map((title, index) => (
        <button
          key={title}
          type="button"
          disabled={!ready}
          aria-pressed={active === index}
          className="text-muted-foreground hover:text-primary aria-pressed:border-primary aria-pressed:text-primary min-h-11 min-w-0 cursor-pointer border-b-2 border-transparent px-2 text-[13px] font-medium wrap-anywhere sm:px-3 md:min-h-9"
          onClick={() => onSelect(index)}
        >
          {title}
        </button>
      ))}
      {detail}
    </div>
  );
}
