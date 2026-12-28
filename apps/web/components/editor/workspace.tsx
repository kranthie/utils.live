"use client";

import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Maximize2, Minimize2, Settings2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-media-query";
import { isolate } from "./isolate";

const preferenceKey = "utils.live:editor-display";
const sizes = [12, 13, 14, 15, 16, 18, 20];
const defaults = { size: 14, wrap: true, numbers: true };
type Display = typeof defaults;

function readDisplay(): Display {
  if (typeof window === "undefined") return defaults;
  try {
    const saved = JSON.parse(
      localStorage.getItem(preferenceKey) ?? "null"
    ) as Partial<Display> | null;
    return {
      size:
        typeof saved?.size === "number" && sizes.includes(saved.size)
          ? saved.size
          : defaults.size,
      wrap: saved?.wrap !== false,
      numbers: saved?.numbers !== false,
    };
  } catch {
    return defaults;
  }
}

const WorkspaceContext = createContext<{
  display: Display;
  update: (change: Partial<Display>) => void;
  expanded: boolean;
  toggle: () => void;
}>({ display: defaults, update: () => {}, expanded: false, toggle: () => {} });

export function useEditorDisplay(): Display {
  return useContext(WorkspaceContext).display;
}

// Keep input and result mounted in the same tree when expanding. Reparenting
// them would discard selections and undo history in both editor instances.
export function Workspace({
  children,
}: {
  children: ReactNode;
}): React.ReactElement {
  const [display, setDisplay] = useState(readDisplay);
  const [open, setOpen] = useState(false);
  const mobile = useIsMobile();
  const expanded = open && !mobile;
  const frame = useRef<HTMLDivElement>(null);
  const label = useTranslations("editor.view");
  const update = (change: Partial<Display>): void => {
    const next = { ...display, ...change };
    setDisplay(next);
    try {
      localStorage.setItem(preferenceKey, JSON.stringify(next));
    } catch {
      /* Display changes also work without storage. */
    }
  };
  useLayoutEffect(() => {
    const element = frame.current;
    if (!expanded || !element) return;
    const restore = isolate(element, true);
    const onKey = (e: KeyboardEvent): void => {
      if (e.isComposing || e.defaultPrevented) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        e.stopPropagation();
      }
      if (
        e.key === "Escape" &&
        !element.querySelector(
          'dialog[open],.editor-wrapper[aria-modal="true"],[aria-expanded="true"][data-state="open"],.find-widget.visible,.suggest-widget.visible'
        )
      ) {
        e.preventDefault();
        setOpen(false);
      }
    };
    const resize = (): void => {
      if (window.innerWidth < 768) setOpen(false);
    };
    window.addEventListener("resize", resize);
    element.addEventListener("keydown", onKey, true);
    return () => {
      restore();
      window.removeEventListener("resize", resize);
      element.removeEventListener("keydown", onKey, true);
      requestAnimationFrame(() => {
        if (element.isConnected && !element.hasAttribute("aria-modal"))
          element
            .querySelector<HTMLButtonElement>("[data-expand]")
            ?.focus({ preventScroll: true });
      });
    };
  }, [expanded]);
  return (
    <WorkspaceContext.Provider
      value={{ display, update, expanded, toggle: () => setOpen(!open) }}
    >
      <div
        ref={frame}
        className="tool-workspace"
        role={expanded ? "dialog" : undefined}
        aria-modal={expanded || undefined}
        aria-label={expanded ? label("focus") : undefined}
      >
        {children}
      </div>
    </WorkspaceContext.Provider>
  );
}

export function WorkspaceControls({
  showDisplay,
  mobileEditor = false,
}: {
  showDisplay: boolean;
  mobileEditor?: boolean;
}): React.ReactElement {
  const { display, update, expanded, toggle } = useContext(WorkspaceContext);
  const t = useTranslations("editor.view");
  const Expand = expanded ? Minimize2 : Maximize2;
  const label = expanded ? t("exit") : t("focus");
  return (
    <>
      {showDisplay && (
        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="workspace-settings text-muted-foreground size-11 md:size-9"
              aria-label={t("settings")}
              title={t("settings")}
            >
              <Settings2 aria-hidden="true" />
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            collisionPadding={12}
            className="z-[110] max-h-[var(--radix-popover-content-available-height)] w-64 max-w-[calc(100vw-24px)] space-y-1 overflow-auto rounded-xl px-4 py-3 text-sm"
            aria-label={t("settings")}
          >
            <p className="mb-2 font-semibold">{t("settings")}</p>
            <label className="flex min-h-11 items-center justify-between gap-2">
              {t("size")}
              <select
                value={mobileEditor ? Math.max(16, display.size) : display.size}
                className="border-input bg-card rounded-md border px-2 py-1.5 font-mono"
                onChange={(e) => update({ size: Number(e.target.value) })}
              >
                {sizes
                  .filter((size) => !mobileEditor || size >= 16)
                  .map((size) => (
                    <option key={size} value={size}>
                      {size} px
                    </option>
                  ))}
              </select>
            </label>
            {(["wrap", "numbers"] as const).map((key) => (
              <label
                key={key}
                className="flex min-h-11 cursor-pointer items-center justify-between gap-3 md:min-h-9"
              >
                {t(key)}
                <input
                  type="checkbox"
                  className="size-4.5 cursor-pointer"
                  checked={display[key]}
                  onChange={(e) => update({ [key]: e.target.checked })}
                />
              </label>
            ))}
          </PopoverContent>
        </Popover>
      )}
      {!mobileEditor && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          data-expand
          className="text-muted-foreground hidden size-9 md:inline-flex"
          aria-haspopup="dialog"
          aria-label={label}
          title={label}
          onClick={toggle}
        >
          <Expand aria-hidden="true" />
        </Button>
      )}
    </>
  );
}
