import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { ChevronRight, Home } from "lucide-react";
import { cn } from "@/lib/utils";
import { JsonLd } from "@/components/seo/json-ld";
import { generateBreadcrumbJsonLd } from "@/lib/seo/json-ld";

interface BreadcrumbItem {
  label: string;
  href?: string; // Last item typically has no href
}

interface BreadcrumbProps {
  locale: string;
  /**
   * Breadcrumb items from root to current page
   */
  items: BreadcrumbItem[];
  /**
   * Separator between items
   * @default "/"
   */
  separator?: ReactNode;
  /**
   * Whether to show home icon for first item
   * @default true
   */
  showHomeIcon?: boolean;
  /**
   * Whether to include JSON-LD structured data
   * @default true
   */
  includeJsonLd?: boolean;
  /**
   * Additional CSS classes
   */
  className?: string;
}

export function Breadcrumb({
  locale,
  items,
  separator,
  showHomeIcon = true,
  includeJsonLd = true,
  className,
}: BreadcrumbProps): React.ReactElement {
  const SeparatorElement = separator ?? (
    <ChevronRight className="text-muted-foreground size-3.5" />
  );

  // Generate JSON-LD data
  const jsonLdData = includeJsonLd
    ? generateBreadcrumbJsonLd(locale, items)
    : null;

  return (
    <>
      {jsonLdData && <JsonLd data={jsonLdData} />}
      <nav
        className={cn("flex items-center text-[13px]", className)}
        aria-label="Breadcrumb"
      >
        <ol className="flex min-w-0 items-center gap-1.5 [overflow-wrap:anywhere]">
          {items.map((item, index) => {
            const isFirst = index === 0;
            const isLast = index === items.length - 1;

            return (
              <li
                key={item.label}
                className="flex min-w-0 items-center gap-1.5 [overflow-wrap:anywhere]"
              >
                {!isFirst && (
                  <span className="text-muted-foreground" aria-hidden="true">
                    {SeparatorElement}
                  </span>
                )}
                {item.href && !isLast ? (
                  <Link
                    href={item.href}
                    prefetch={false}
                    className={cn(
                      "text-muted-foreground hover:text-foreground transition-colors",
                      "flex items-center gap-1 no-underline hover:underline"
                    )}
                  >
                    {isFirst && showHomeIcon && (
                      <Home className="size-3.5" aria-hidden="true" />
                    )}
                    <span>{item.label}</span>
                  </Link>
                ) : (
                  <span
                    className={cn(
                      "flex items-center gap-1",
                      isLast
                        ? "text-foreground font-medium"
                        : "text-muted-foreground"
                    )}
                    aria-current={isLast ? "page" : undefined}
                  >
                    {isFirst && showHomeIcon && (
                      <Home className="size-3.5" aria-hidden="true" />
                    )}
                    <span>{item.label}</span>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
