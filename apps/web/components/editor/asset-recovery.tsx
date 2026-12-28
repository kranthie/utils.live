"use client";

import { Component, type ReactElement, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { ExternalLink } from "lucide-react";
import { isAssetLoadError } from "@/lib/release-recovery";

type Failure = "tool" | "editor" | "view" | "page";

export function AssetNotice({ part }: { part: Failure }): ReactElement {
  const t = useTranslations("editor.recovery");
  const path = usePathname();
  return (
    <div
      className="bg-muted/60 text-foreground flex shrink-0 flex-wrap items-center justify-between gap-x-3 border-b px-3 py-1.5 text-sm"
      role="status"
    >
      <span>{t(part)}</span>
      <a
        className="text-primary inline-flex min-h-11 items-center gap-1 font-medium underline underline-offset-4"
        href={path}
        target="_blank"
        rel="noopener noreferrer"
      >
        {t("open")}
        <ExternalLink aria-hidden className="size-3.5" />
      </a>
    </div>
  );
}

/** Limit a failed lazy import to its panel. Let real rendering errors reach Next. */
export class AssetBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { unavailable: boolean }
> {
  state = { unavailable: false };

  static getDerivedStateFromError(error: unknown): { unavailable: boolean } {
    if (!isAssetLoadError(error)) throw error;
    return { unavailable: true };
  }

  render(): ReactNode {
    return this.state.unavailable ? this.props.fallback : this.props.children;
  }
}
