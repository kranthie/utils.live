"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useClipboard } from "@/hooks/use-clipboard";
import { cn } from "@/lib/utils";

const pageSize = 20;
const labels = {
  added: "Added",
  removed: "Removed",
  changed: "Changed",
  type_changed: "Type changed",
};

export interface JsonChange {
  pointer: string;
  type: keyof typeof labels;
  oldValueJson?: string;
  newValueJson?: string;
}

function Pointer({ pointer }: { pointer: string }): React.ReactElement {
  const { copy, copied, error } = useClipboard();
  // The empty pointer names the root. "/" would name the empty key instead.
  const label =
    pointer === ""
      ? '"" (root)'
      : /\s/.test(pointer)
        ? JSON.stringify(pointer)
        : pointer;
  return (
    <>
      <code className="min-w-0 flex-1 overflow-auto font-mono text-[13px] whitespace-pre">
        {label}
      </code>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="text-muted-foreground size-11 shrink-0 sm:size-9"
        onClick={() => void copy(pointer)}
        aria-label={`Copy JSON Pointer ${label}`}
        title="Copy JSON Pointer"
      >
        {copied ? <Check /> : <Copy />}
      </Button>
      <span
        role="status"
        className={error ? "text-destructive text-xs" : "sr-only"}
      >
        {copied ? "Pointer copied" : error ? "Copy failed" : ""}
      </span>
    </>
  );
}

function Value({
  original = false,
  value,
}: {
  original?: boolean;
  value?: string;
}): React.ReactElement {
  return (
    <div
      className={cn(
        "min-w-0 px-3 py-2",
        value !== undefined && (original ? "bg-red-500/10" : "bg-green-500/10")
      )}
    >
      <dt className="text-muted-foreground mb-1 text-xs font-medium">
        {original ? "Original" : "Modified"}
      </dt>
      <dd>
        {value === undefined ? (
          <span className="text-muted-foreground text-[13px] italic">
            Not present
          </span>
        ) : (
          <pre className="max-h-36 overflow-auto font-mono text-[13px] wrap-anywhere whitespace-pre-wrap">
            {value}
          </pre>
        )}
      </dd>
    </div>
  );
}

export function JsonChanges({
  changes,
}: {
  changes: JsonChange[];
}): React.ReactElement {
  const [page, setPage] = useState(0);
  const start = page * pageSize;
  if (!changes.length) {
    return (
      <p
        className="text-muted-foreground h-full overflow-auto p-4 text-sm"
        role="status"
      >
        JSON values match. Formatting, number notation and object key order can
        differ.
      </p>
    );
  }
  return (
    <section aria-label="JSON changes" className="flex h-full flex-col">
      {changes.length > pageSize && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-1 border-b px-2 py-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <span
            role="status"
            className="text-muted-foreground text-xs tabular-nums"
          >
            {start + 1}–{Math.min(start + pageSize, changes.length)} of{" "}
            {changes.length}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={start + pageSize >= changes.length}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
      <ol
        key={page}
        start={start + 1}
        className="min-h-0 flex-1 divide-y overflow-auto"
      >
        {changes.slice(start, start + pageSize).map((change) => (
          <li key={change.pointer}>
            <div className="flex items-center gap-2 pr-1 pl-3">
              <span className="bg-muted rounded-md px-2 py-1 text-xs font-medium">
                {labels[change.type]}
              </span>
              <Pointer pointer={change.pointer} />
            </div>
            <dl className="grid min-w-0 min-[420px]:grid-cols-2">
              <Value original value={change.oldValueJson} />
              <Value value={change.newValueJson} />
            </dl>
          </li>
        ))}
      </ol>
    </section>
  );
}
