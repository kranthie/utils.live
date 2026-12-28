"use client";

import { useEffect, useRef, useState } from "react";
import { ListTree } from "lucide-react";
import { useTranslations } from "next-intl";

type Item = { title: string; id: string };
export function GuideContents({
  items,
}: {
  items: Item[];
}): React.ReactElement {
  const t = useTranslations("blog.navigation");
  const [active, setActive] = useState(items[0]?.id);
  const mobile = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const headings = items
      .map(({ id }) => document.getElementById(id))
      .filter((h): h is HTMLElement => !!h);
    let frame = 0;
    const update = (): void => {
      frame = 0;
      const next = headings
        .filter((el) => el.getBoundingClientRect().top <= 115)
        .at(-1);
      setActive(next?.id ?? headings[0]?.id);
    };
    const tick = (): void => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", tick, { passive: true });
    window.addEventListener("resize", tick);
    return () => {
      window.removeEventListener("scroll", tick);
      window.removeEventListener("resize", tick);
      cancelAnimationFrame(frame);
    };
  }, [items]);
  const links = (
    <ol className="grid">
      {items.map((item) => (
        <li key={item.id}>
          <a
            href={"#" + item.id}
            className="text-muted-foreground hover:text-primary aria-[current=location]:border-primary aria-[current=location]:text-primary flex min-h-11 items-center border-l-2 border-transparent py-1.5 pl-3 text-[13px] leading-normal wrap-anywhere aria-[current=location]:font-semibold lg:min-h-8"
            aria-current={item.id === active ? "location" : undefined}
            onClick={() => {
              if (mobile.current) mobile.current.open = false;
            }}
          >
            {item.title}
          </a>
        </li>
      ))}
    </ol>
  );
  return (
    <nav aria-label={t("contents")}>
      <div className="hidden lg:block">
        <h2 className="section-label mb-3">{t("contents")}</h2>
        {links}
      </div>
      <details ref={mobile} className="border-y py-1 lg:hidden">
        <summary className="flex min-h-11 items-center gap-2 text-sm font-semibold">
          <ListTree aria-hidden="true" className="text-primary size-4" />
          {t("contents")}
        </summary>
        {links}
      </details>
    </nav>
  );
}
