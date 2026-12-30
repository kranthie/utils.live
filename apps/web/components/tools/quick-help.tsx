"use client";

import type { ToolExample } from "@utils-live/tools";
import type { ToolNote } from "@/lib/tools/tool-notes";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, BookOpen, CircleHelp, Play, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useHydrated } from "@/hooks/use-hydrated";
import { exampleAnchors } from "@/lib/tools/example-fixture";
import { Button } from "@/components/ui/button";

interface QuickHelpProps {
  name: string;
  notes?: ToolNote[];
  examples: ToolExample[];
  hasGuides: boolean;
  onLoad: (example: ToolExample) => void;
  onView: (index: string) => void;
}

/** Show the published choices in place. Viewing a reference never runs the tool. */
export function QuickHelp({
  name,
  notes,
  examples,
  hasGuides,
  onLoad,
  onView,
}: QuickHelpProps): React.ReactElement {
  const t = useTranslations("tools.documentation");
  const actions = useTranslations("common.actions");
  const nav = useTranslations("common.nav");
  const dialog = useRef<HTMLDialogElement>(null);
  const ready = useHydrated();
  const [open, setOpen] = useState(false);
  const anchors = open ? exampleAnchors(examples) : [];
  const note = notes?.[0];
  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);
  const close = (): void => dialog.current?.close();

  return (
    <>
      <button
        type="button"
        className="quick-help-trigger"
        aria-haspopup="dialog"
        disabled={!ready}
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          setOpen(true);
        }}
      >
        <CircleHelp className="size-4" aria-hidden="true" />
        {t("quickHelp")}
      </button>
      <dialog
        ref={dialog}
        className="quick-help"
        aria-label={t("quickHelp") + " · " + name}
        onClose={() => setOpen(false)}
        onKeyDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            const box = event.currentTarget.getBoundingClientRect();
            if (
              event.clientX < box.left ||
              event.clientX > box.right ||
              event.clientY < box.top ||
              event.clientY > box.bottom
            )
              close();
          }
        }}
      >
        {open && (
          <>
            <div className="bg-popover sticky top-0 z-10 flex items-center justify-between gap-3 border-b py-3 pr-2 pl-4 sm:pl-5">
              <h2 className="min-w-0 text-base leading-snug font-semibold wrap-anywhere">
                <span className="text-muted-foreground mb-0.5 block text-xs font-medium">
                  {t("quickHelp")}
                </span>
                {name}
              </h2>
              <button
                type="button"
                aria-label={actions("dismiss")}
                onClick={close}
                className="hover:bg-accent grid size-11 shrink-0 place-items-center rounded-lg"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <div className="grid min-w-0 gap-4 p-4 sm:p-5">
              {note && (
                <div className="min-w-0 text-sm leading-relaxed wrap-anywhere">
                  <h3 className="font-semibold">{note.heading}</h3>
                  <p className="text-muted-foreground mt-1">{note.text}</p>
                </div>
              )}
              <ul aria-label={t("examples")} className="grid min-w-0 gap-3">
                {examples.map((example, index) => (
                  <li
                    key={anchors[index]}
                    className="bg-muted/40 min-w-0 rounded-xl border p-3.5 text-sm wrap-anywhere"
                  >
                    <h3 className="font-semibold">{example.title}</h3>
                    {example.description && (
                      <p className="text-muted-foreground mt-1 leading-relaxed">
                        {example.description}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        className="bg-accent text-primary hover:bg-primary/15 min-h-11 px-2.5 text-[13px]"
                        type="button"
                        onClick={() => {
                          close();
                          onLoad(example);
                        }}
                      >
                        <Play
                          className="hidden min-[380px]:block"
                          aria-hidden="true"
                        />
                        {t("loadExample")}
                      </Button>
                      <a
                        className="text-primary inline-flex min-h-11! items-center gap-1.5 text-[13px] font-medium no-underline hover:underline"
                        href={"#" + encodeURIComponent(anchors[index]!)}
                        onClick={(event) => {
                          if (
                            event.metaKey ||
                            event.ctrlKey ||
                            event.shiftKey ||
                            event.altKey
                          )
                            return;
                          // A second click on the same fragment emits no hashchange.
                          onView(String(index));
                          close();
                        }}
                      >
                        <ArrowDown
                          aria-hidden="true"
                          className="hidden size-4 min-[380px]:block"
                        />
                        {t("viewExample")}
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="text-primary flex flex-wrap gap-x-5 border-t pt-2 text-sm font-medium">
                <a
                  href="#documentation"
                  onClick={close}
                  className="inline-flex min-h-11 items-center gap-2 hover:underline"
                >
                  <BookOpen className="size-4" aria-hidden="true" />
                  {t("title")}
                </a>
                {hasGuides && (
                  <a
                    href="#tool-guides"
                    className="inline-flex min-h-11 items-center hover:underline"
                    onClick={close}
                  >
                    {nav("guides")}
                  </a>
                )}
              </div>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
