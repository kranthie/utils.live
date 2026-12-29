"use client";

import { useLocale, useTranslations } from "next-intl";
import { Wordmark } from "@/components/layout/wordmark";
import { ThemeToggle } from "@/components/layout/theme-toggle";

// Recovery screens must work without the normal header, palette or server footer.
export function RecoveryFrame({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const locale = useLocale();
  const nav = useTranslations("common.nav");
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 sm:px-7">
      <header className="flex min-h-16 items-center gap-3 border-b sm:gap-5">
        <a href={"/" + locale} className="me-auto flex min-h-11 items-center">
          <Wordmark />
        </a>
        <a
          className="text-primary flex min-h-11 items-center text-sm font-medium hover:underline"
          href={"/" + locale + "/blog"}
        >
          {nav("guides")}
        </a>
        <ThemeToggle />
      </header>
      <main
        id="main-content"
        className="flex-1 pt-9 pb-10 sm:pt-[clamp(2rem,10vh,6rem)]"
      >
        {children}
      </main>
    </div>
  );
}
