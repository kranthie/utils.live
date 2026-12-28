"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { CopyButton } from "@/components/shared/copy-button";
import { cn } from "@/lib/utils";
import "@/styles/syntax.css";
import { Children, cloneElement, isValidElement, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ImageOff } from "lucide-react";

function codeText(children: ReactNode): string {
  return Children.toArray(children)
    .map((child): string => {
      if (typeof child === "string" || typeof child === "number")
        return String(child);
      return isValidElement<{ children?: ReactNode }>(child)
        ? codeText(child.props.children)
        : "";
    })
    .join("");
}

// GFM can put the task inside a paragraph in a loose list. Label it
// from the task itself, without adding the text of nested tasks.
function labelTask(children: ReactNode, fallback: string): ReactNode {
  const inline = Children.toArray(children).filter(
    (node) =>
      !isValidElement(node) || (node.type !== "ul" && node.type !== "ol")
  );
  const name = codeText(inline).trim() || fallback;
  return Children.map(children, (child) => {
    if (!isValidElement<{ children?: ReactNode; "aria-label"?: string }>(child))
      return child;
    if (child.type === "input")
      return cloneElement(child, { "aria-label": name });
    if (child.type === "p")
      return cloneElement(child, {}, labelTask(child.props.children, fallback));
    return child;
  });
}

interface MarkdownPreviewProps {
  /**
   * Markdown content to render
   */
  content: string;
  /**
   * Whether to show a copy button for code blocks
   * @default true
   */
  showCodeCopy?: boolean;
  /**
   * Additional CSS classes
   */
  className?: string;
}

export function MarkdownPreview({
  content,
  showCodeCopy = true,
  className,
}: MarkdownPreviewProps): React.ReactElement {
  const t = useTranslations("tools.markdownPreview");
  return (
    <div
      className={cn(
        // Base typography — default (16px) size for readability, full-width
        "output-markdown prose dark:prose-invert marker:text-muted-foreground max-w-none wrap-anywhere",
        // Headings — theme foreground, semibold, scroll offset for sticky header
        "prose-headings:text-foreground prose-headings:font-semibold prose-headings:scroll-mt-20",
        // Body text — relaxed line-height for comfortable reading
        "prose-p:leading-relaxed",
        // Links — theme primary, underline only on hover
        "prose-a:text-primary prose-a:no-underline hover:prose-a:underline prose-a:font-medium",
        // Inline code — remove backtick pseudo-elements, theme muted background
        "prose-code:before:content-none prose-code:after:content-none",
        "prose-code:bg-muted prose-code:rounded-md prose-code:px-1.5 prose-code:py-0.5 prose-code:text-[0.875em] prose-code:font-normal",
        // Code blocks — theme muted background with subtle border
        "prose-pre:bg-muted prose-pre:text-foreground prose-pre:rounded-lg prose-pre:border prose-pre:border-border",
        // Blockquotes — theme border, not italic (reads better for AI output)
        "prose-blockquote:border-border prose-blockquote:not-italic prose-blockquote:font-normal",
        // Tables — theme borders
        "prose-th:border-border prose-td:border-border",
        // HR — theme border, tighter spacing
        "prose-hr:border-border prose-hr:my-4",
        // Images
        "prose-img:rounded-lg",
        className
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={{
          li: ({ children, className }): React.ReactElement => (
            <li className={className}>
              {className?.split(" ").includes("task-list-item")
                ? labelTask(children, t("task"))
                : children}
            </li>
          ),
          img: ({ alt }): React.ReactElement => (
            <span className="bg-muted text-muted-foreground inline-flex max-w-full items-center gap-1.5 rounded border px-2 py-1 align-middle text-sm">
              <ImageOff aria-hidden="true" className="size-4 shrink-0" />
              <span className="min-w-0 wrap-anywhere">
                {alt ? alt + " · " : ""}
                {t("image")}
              </span>
            </span>
          ),
          table: ({ children }): React.ReactElement => (
            <div
              role="group"
              aria-label={t("table")}
              tabIndex={0}
              className="my-4 overflow-x-auto rounded"
            >
              <table className="my-0 wrap-normal">{children}</table>
            </div>
          ),
          pre: ({ children }): React.ReactElement => {
            const text = codeText(children);
            return (
              <div className="bg-muted my-4 min-w-0 overflow-hidden rounded-lg border">
                {showCodeCopy && text && (
                  <div className="flex justify-end border-b px-2 py-1">
                    <CopyButton value={text} size="sm" />
                  </div>
                )}
                <pre
                  tabIndex={0}
                  aria-label={t("code")}
                  className="focus-visible:ring-ring m-0 overflow-auto rounded-none border-0 p-4 focus-visible:ring-2 focus-visible:ring-inset"
                >
                  {children}
                </pre>
              </div>
            );
          },
          a: ({ children, href }): React.ReactElement => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
