"use client";

import { useMemo } from "react";
import { JsonView, darkStyles, defaultStyles } from "react-json-view-lite";
import { useTheme } from "next-themes";
import { CopyButton } from "@/components/shared/copy-button";
import { cn } from "@/lib/utils";
import "react-json-view-lite/dist/index.css";

interface JsonTreeProps {
  /**
   * JSON data to display (can be string or parsed object)
   */
  data: unknown;
  /**
   * Initial expansion depth
   * @default 2
   */
  defaultExpandDepth?: number;
  /**
   * Whether to show copy button on hover
   * @default true
   */
  showCopyButton?: boolean;
  /**
   * Additional CSS classes
   */
  className?: string;
}

export function JsonTree({
  data,
  defaultExpandDepth = 2,
  showCopyButton = true,
  className,
}: JsonTreeProps): React.ReactElement {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const parsedData = useMemo((): unknown => {
    if (typeof data === "string") {
      try {
        return JSON.parse(data) as unknown;
      } catch {
        return data;
      }
    }
    return data;
  }, [data]);

  const jsonString = useMemo((): string => {
    try {
      return JSON.stringify(parsedData, null, 2);
    } catch {
      return String(parsedData);
    }
  }, [parsedData]);

  // Keep the library's disclosure arrows and ellipses. Its stylesheet
  // provides those via pseudo-elements on the original icon classes.
  const customStyles = {
    ...(isDark ? darkStyles : defaultStyles),
    container: "bg-transparent wrap-anywhere",
    basicChildStyle: "pl-4",
    label: "mr-2 text-purple-700 dark:text-purple-300",
    nullValue: "text-muted-foreground",
    undefinedValue: "text-muted-foreground",
    stringValue: "text-green-800 dark:text-green-300",
    booleanValue: "text-blue-700 dark:text-blue-300",
    numberValue: "text-amber-800 dark:text-amber-300",
    otherValue: "text-muted-foreground",
    punctuation: "text-muted-foreground",
  };

  return (
    <div
      className={cn("group relative", className)}
      role="tree"
      aria-label="JSON tree viewer"
    >
      {showCopyButton && (
        <div className="absolute top-2 right-2 z-10 opacity-0 transition-opacity group-hover:opacity-100">
          <CopyButton value={jsonString} size="sm" />
        </div>
      )}
      <div className="overflow-auto p-4 font-mono text-sm">
        <JsonView
          data={parsedData as object}
          shouldExpandNode={(level): boolean => level < defaultExpandDepth}
          style={customStyles}
        />
      </div>
    </div>
  );
}
