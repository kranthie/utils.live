"use client";

import {
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { editor } from "monaco-editor";
import { ArrowDown, Maximize2, Minimize2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useIsMobile } from "@/hooks/use-media-query";
import { jumpToPanel } from "@/components/tools/tool-layout";
import { Button } from "@/components/ui/button";

import { WorkspaceControls } from "./workspace";
import { isolate } from "./isolate";

function currentEntry(): string | undefined {
  return (history.state as { fullscreenEditor?: string } | null)
    ?.fullscreenEditor;
}

interface FullscreenEditor {
  panelProps: {
    ref: RefObject<HTMLDivElement | null>;
    role?: "dialog";
    "aria-modal"?: true;
    "aria-label"?: string;
  };
  fullscreen: boolean;
  toggle: React.ReactNode;
}

export function useFullscreenEditor(
  input: editor.IStandaloneCodeEditor | null,
  label: string,
  output = false
): FullscreenEditor {
  const preview = useTranslations("editor.preview");
  const t = useTranslations("editor.input");
  const mobile = useIsMobile();
  const [fullscreen, setFullscreen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const viewOutput = useRef(false);
  const entry = useId();

  function open(): void {
    viewOutput.current = false;
    // Let the phone's Back gesture return to the tool without navigating away.
    // Retain the router's state and never put any editor content in history.
    try {
      if (currentEntry() !== entry) {
        history.pushState({ ...history.state, fullscreenEditor: entry }, "");
      }
    } catch {
      // Embedded browsers can restrict same-document history.
    }
    setFullscreen(true);
  }

  const close = useCallback(
    (showOutput = false): void => {
      viewOutput.current = showOutput;
      if (currentEntry() === entry) history.back();
      else setFullscreen(false);
    },
    [entry]
  );

  useLayoutEffect(() => {
    const element = panel.current;
    if (!fullscreen || !element) return;
    const restore = isolate(element, true);
    const viewport = window.visualViewport;
    // The keyboard can shrink or pan the visual viewport without changing dvh.
    function resize(): void {
      if (!viewport || !element) return;
      element.style.setProperty("--editor-height", viewport.height + "px");
      element.style.setProperty("--editor-top", viewport.offsetTop + "px");
    }
    resize();
    viewport?.addEventListener("resize", resize);
    viewport?.addEventListener("scroll", resize);
    input?.layout();
    input?.focus();
    if (output)
      element
        .querySelector<HTMLButtonElement>(".editor-fullscreen-trigger")
        ?.focus({ preventScroll: true });

    function onKeyDown(event: KeyboardEvent): void {
      if (
        event.isComposing ||
        element?.querySelector('.workspace-settings[aria-expanded="true"]')
      )
        return;
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        event.stopPropagation();
        close();
      } else if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k"
      ) {
        // Do not open the site search behind the editor.
        event.preventDefault();
        event.stopPropagation();
      }
    }

    // Monaco on WebKit can consume Escape even with no suggestion panel open.
    element.addEventListener("keydown", onKeyDown, true);
    function onBack(): void {
      setFullscreen(false);
    }
    window.addEventListener("popstate", onBack);
    return () => {
      window.removeEventListener("popstate", onBack);
      viewport?.removeEventListener("resize", resize);
      viewport?.removeEventListener("scroll", resize);
      element.removeEventListener("keydown", onKeyDown, true);
      restore();
      element.style.removeProperty("--editor-height");
      element.style.removeProperty("--editor-top");
      // Wait for history scroll restoration and the inline editor's layout.
      requestAnimationFrame(() => {
        if (!element.isConnected || element.getAttribute("role") === "dialog")
          return;
        input?.layout();
        const trigger = element.querySelector<HTMLButtonElement>(
          ".editor-fullscreen-trigger"
        );
        if (viewOutput.current) jumpToPanel("output");
        else if (trigger) trigger.focus({ preventScroll: true });
        else input?.focus();
      });
    };
  }, [fullscreen, input, close, output]);

  const title = preview(fullscreen ? "exit" : "expand");
  const toggle = output ? (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      aria-label={title}
      title={title}
      className="editor-fullscreen-trigger text-muted-foreground size-11 md:size-9"
      onClick={fullscreen ? () => close() : open}
    >
      {fullscreen ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
    </Button>
  ) : fullscreen ? (
    <div className="editor-fullscreen-actions flex items-center gap-1">
      <WorkspaceControls showDisplay mobileEditor />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-11 gap-1 px-2"
        onClick={() => close(true)}
      >
        {t("viewOutput")} <ArrowDown aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="sm"
        className="h-11 gap-1.5 px-3"
        title={t("exitFullScreen")}
        onClick={() => close()}
      >
        <Minimize2 aria-hidden="true" /> {t("done")}
      </Button>
    </div>
  ) : mobile ? (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      className="editor-fullscreen-trigger text-primary hover:bg-accent size-11 md:hidden"
      disabled={!input}
      onClick={open}
      aria-haspopup="dialog"
      aria-label={t("fullScreen")}
      title={t("fullScreen")}
    >
      <Maximize2 aria-hidden="true" />
    </Button>
  ) : null;
  return {
    fullscreen,
    panelProps: fullscreen
      ? {
          ref: panel,
          role: "dialog",
          "aria-modal": true,
          "aria-label": label,
        }
      : { ref: panel },
    toggle,
  };
}
