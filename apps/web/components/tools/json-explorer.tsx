"use client";

import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useTranslations } from "next-intl";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronRight,
  ChevronUp,
  Copy,
  FoldVertical,
  Search,
  UnfoldVertical,
} from "lucide-react";
import { useClipboard } from "@/hooks/use-clipboard";
import {
  indexJson,
  jsonPointer,
  visibleJsonRows,
  type JsonRow,
} from "@/lib/tools/json-explorer";
import { cn } from "@/lib/utils";

interface Props {
  source: string;
  options?: Record<string, unknown>;
}

const control =
  "text-muted-foreground hover:text-primary hover:bg-accent focus-visible:ring-ring inline-flex h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 rounded-lg text-xs font-medium focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none max-md:min-w-11";
const rowHeight = 44;
const windowSize = 48;

function CopyValue({
  value,
  path = false,
}: {
  value: string;
  path?: boolean;
}): React.ReactElement {
  const t = useTranslations("tools.jsonExplorer");
  const { copy, copied, error } = useClipboard();
  const label = t(path ? "copyPath" : "copyValue");
  const feedback = copied ? t("copied") : error ? t("copyFailed") : "";
  return (
    <button
      type="button"
      className={cn(control, !path && "text-primary px-2")}
      aria-label={label}
      title={label}
      onClick={() => void copy(value)}
    >
      {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      {!path && <span>{feedback || label}</span>}
      <span aria-live="polite" className={path && error ? "" : "sr-only"}>
        {feedback}
      </span>
    </button>
  );
}

function SelectedValue({ raw }: { raw: string }): React.ReactElement {
  const t = useTranslations("tools.jsonExplorer");
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const label = t("inspectValue");
  return (
    <>
      <div className="flex items-center gap-1 border-t">
        <button
          type="button"
          className="text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring flex min-h-11 min-w-0 flex-1 items-center gap-1 rounded px-1.5 text-start focus-visible:ring-2 focus-visible:ring-inset"
          aria-expanded={expanded}
          aria-controls={id}
          aria-label={label}
          title={label}
          onClick={() => setExpanded(!expanded)}
        >
          <code className="min-w-0 flex-1 truncate text-[13px] whitespace-pre">
            {short(raw).replaceAll(/[\r\n\t]+/g, " ")}
          </code>
          <ChevronUp
            aria-hidden="true"
            className={cn("size-4 shrink-0", expanded && "rotate-180")}
          />
        </button>
        <CopyValue value={raw} />
      </div>
      <pre
        id={id}
        hidden={!expanded}
        tabIndex={0}
        aria-label={label}
        className="bg-canvas focus-visible:ring-ring max-h-32 overflow-auto rounded-md border p-2 font-mono text-[13px] wrap-anywhere whitespace-pre-wrap focus-visible:ring-2 focus-visible:ring-inset"
      >
        {expanded && raw}
      </pre>
    </>
  );
}

function startingBranches(rows: JsonRow[]): Set<number> {
  return new Set(
    rows
      .filter((row) => row.count && !row.limited && row.depth < 2)
      .map((row) => row.id)
  );
}

function short(text: string): string {
  return text.length > 240 ? text.slice(0, 240) + "…" : text;
}

export function JsonExplorer({ source, options }: Props): React.ReactElement {
  const t = useTranslations("tools.jsonExplorer");
  const showValues = options?.showValues !== false;
  const maxDepth =
    typeof options?.maxDepth === "number"
      ? options.maxDepth
      : options
        ? 10
        : Infinity;
  const rows = useMemo(
    () => indexJson(source, maxDepth, showValues),
    [source, maxDepth, showValues]
  );
  if (!rows)
    return (
      <p className="text-muted-foreground p-5 text-sm" role="status">
        {t("tooLarge")}
      </p>
    );
  return (
    <ExplorerTree
      key={`${maxDepth}-${source}`}
      rows={rows}
      source={source}
      showTypes={options?.showTypes !== false}
      showValues={showValues}
    />
  );
}

function ExplorerTree({
  rows,
  source,
  showTypes,
  showValues,
}: {
  rows: JsonRow[];
  source: string;
  showTypes: boolean;
  showValues: boolean;
}): React.ReactElement {
  const t = useTranslations("tools.jsonExplorer");
  const tree = useRef<HTMLDivElement>(null);
  const prefix = useId();
  const [open, setOpen] = useState(() => startingBranches(rows));
  const [active, setActive] = useState(0);
  const [query, setQuery] = useState("");
  const [scroll, setScroll] = useState(0);
  const visible = useMemo(() => visibleJsonRows(rows, open), [rows, open]);
  const selected = rows[active] ?? rows[0]!;
  const position = visible.indexOf(selected);
  const pointer = useMemo(() => jsonPointer(rows, selected), [rows, selected]);
  const term = query.toLowerCase();
  const matches = useMemo(
    () => (term ? rows.filter((row) => row.search.includes(term)) : []),
    [rows, term]
  );
  const matchIndex = matches.indexOf(selected);

  // Scroll only inside the tree. Searching should never steal editor focus or
  // jump the page, including when a match opens a previously hidden branch.
  useLayoutEffect(() => {
    const el = tree.current;
    if (!el) return;
    const top = Math.max(0, position) * rowHeight;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + rowHeight > el.scrollTop + el.clientHeight)
      el.scrollTop = top + rowHeight - el.clientHeight;
  }, [position, open]);

  function focusRow(row: JsonRow): void {
    setActive(row.id);
    setOpen((previous) => {
      const expanded = new Set(previous);
      for (let i = row.parent; i >= 0; i = rows[i]!.parent) expanded.add(i);
      return expanded;
    });
  }

  function find(value: string): void {
    setQuery(value);
    if (!value) return;
    const normalized = value.toLowerCase();
    const first = rows.find((row) => row.search.includes(normalized));
    if (first) focusRow(first);
  }

  function step(delta: number): void {
    if (!matches.length) return;
    const index =
      matchIndex < 0
        ? delta < 0
          ? matches.length - 1
          : 0
        : (matchIndex + delta + matches.length) % matches.length;
    focusRow(matches[index]!);
  }

  function toggle(row: JsonRow): void {
    setActive(row.id);
    if (!row.count || row.limited) return;
    const expanded = new Set(open);
    if (expanded.has(row.id)) expanded.delete(row.id);
    else expanded.add(row.id);
    setOpen(expanded);
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    switch (event.key) {
      case "ArrowDown":
        setActive(visible[position + 1]?.id ?? selected.id);
        break;
      case "ArrowUp":
        setActive(visible[position - 1]?.id ?? selected.id);
        break;
      case "Home":
        setActive(0);
        break;
      case "End":
        setActive(visible.at(-1)!.id);
        break;
      case "ArrowRight":
        if (!open.has(selected.id)) toggle(selected);
        else if (selected.end > selected.id + 1) setActive(selected.id + 1);
        break;
      case "ArrowLeft":
        if (open.has(selected.id)) toggle(selected);
        else if (selected.parent >= 0) setActive(selected.parent);
        break;
      case "Enter":
      case " ":
        toggle(selected);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  // At most 48 rows plus the active descendant are mounted, independent of
  // the document size. The virtual region keeps the native scrollbar.
  const start = Math.max(
    0,
    Math.min(visible.length - windowSize, Math.floor(scroll / rowHeight) - 10)
  );
  const windowRows = visible.slice(start, start + windowSize);
  if (position >= 0 && (position < start || position >= start + windowSize))
    windowRows.push(selected);

  function renderRow(row: JsonRow, rowIndex: number): React.ReactElement {
    const root = row.parent < 0;
    const arrayItem = !root && rows[row.parent]!.type === "array";
    const label = root
      ? t("root")
      : arrayItem
        ? `[${row.index}]`
        : JSON.stringify(short(row.key));
    const container = row.type === "object" || row.type === "array";
    const expandable = !!row.count && !row.limited;
    const value = container
      ? row.type === "array"
        ? `[${row.count}]`
        : `{${row.count}}`
      : showValues
        ? short(source.slice(row.start, row.start + row.length))
        : "";
    const descriptor = row.limited
      ? t("depthLimit")
      : showTypes
        ? row.type
        : "";
    return (
      <div
        key={row.id}
        id={`${prefix}-${row.id}`}
        role="treeitem"
        aria-level={row.depth + 1}
        aria-posinset={row.index + 1}
        aria-setsize={root ? 1 : rows[row.parent]!.count}
        aria-selected={selected === row}
        aria-expanded={expandable ? open.has(row.id) : undefined}
        onClick={() => {
          tree.current?.focus({ preventScroll: true });
          toggle(row);
        }}
        className={cn(
          "absolute inset-x-0 flex cursor-pointer items-center gap-1.5 rounded-md pr-2 font-mono text-[13px]",
          selected === row
            ? "bg-primary/10 ring-primary/30 ring-1 ring-inset"
            : term && row.search.includes(term)
              ? "bg-amber-100 dark:bg-amber-900/40"
              : "hover:bg-muted"
        )}
        style={{
          height: rowHeight,
          top: rowIndex * rowHeight,
          paddingInlineStart: `min(${6 + row.depth * 16}px, 30%)`,
        }}
      >
        <span className="text-muted-foreground flex size-4 shrink-0 items-center justify-center">
          {expandable ? (
            <ChevronRight
              aria-hidden
              className={cn("size-4", open.has(row.id) && "rotate-90")}
            />
          ) : (
            <span className="size-1 rounded-full bg-current opacity-50" />
          )}
        </span>
        <span
          className={cn(
            "min-w-0 truncate whitespace-pre",
            arrayItem
              ? "text-muted-foreground"
              : "font-medium text-indigo-800 dark:text-indigo-300",
            value && "shrink-0",
            value && (value.length <= 7 ? "max-w-[60%]" : "max-w-[45%]")
          )}
        >
          {label}
          {!root && !arrayItem && value ? ":" : ""}
        </span>
        {value && (
          <span
            className={cn(
              "min-w-0 truncate whitespace-pre",
              container
                ? "text-muted-foreground"
                : row.type === "string"
                  ? "text-emerald-800 dark:text-emerald-300"
                  : "text-violet-800 dark:text-violet-300"
            )}
          >
            {value}
          </span>
        )}
        {descriptor && (
          <span
            className={cn(
              "text-muted-foreground ml-auto shrink-0 text-xs",
              !row.limited && value && "@max-[20rem]:sr-only"
            )}
          >
            {descriptor}
          </span>
        )}
      </div>
    );
  }

  const raw = source.slice(selected.start, selected.start + selected.length);
  return (
    <div className="@container flex h-full min-h-0 min-w-0 flex-col overflow-auto">
      <div className="flex shrink-0 items-center gap-1 border-b px-2 py-1">
        <label className="text-muted-foreground focus-within:ring-ring flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 focus-within:ring-2">
          <Search className="size-4 shrink-0" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(event) => find(event.target.value)}
            aria-label={t(showValues ? "search" : "searchKeys")}
            placeholder={t(showValues ? "search" : "searchKeys")}
            autoComplete="off"
            spellCheck={false}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter") {
                event.preventDefault();
                step(event.shiftKey ? -1 : 1);
              }
              if (event.key === "Escape") find("");
            }}
            className="text-foreground placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent py-1 text-sm focus-visible:outline-none @max-[20rem]:placeholder:text-[13px]"
          />
        </label>
        {term ? (
          <>
            <span
              role="status"
              className="text-muted-foreground text-xs whitespace-nowrap tabular-nums"
            >
              {matches.length
                ? t("matches", {
                    position: matchIndex < 0 ? "–" : matchIndex + 1,
                    count: matches.length,
                  })
                : t("noMatches")}
            </span>
            {matches.length > 0 && (
              <>
                <button
                  type="button"
                  className={control}
                  title={t("previous")}
                  aria-label={t("previous")}
                  onClick={() => step(-1)}
                >
                  <ArrowUp className="size-4" />
                </button>
                <button
                  type="button"
                  className={control}
                  title={t("next")}
                  aria-label={t("next")}
                  onClick={() => step(1)}
                >
                  <ArrowDown className="size-4" />
                </button>
              </>
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              className={control}
              title={t("expand")}
              aria-label={t("expand")}
              onClick={() =>
                setOpen(
                  new Set(
                    rows
                      .filter((row) => row.count && !row.limited)
                      .map((row) => row.id)
                  )
                )
              }
            >
              <UnfoldVertical className="size-4" />
            </button>
            <button
              type="button"
              className={control}
              title={t("collapse")}
              aria-label={t("collapse")}
              onClick={() => {
                setOpen(new Set());
                setActive(0);
              }}
            >
              <FoldVertical className="size-4" />
            </button>
          </>
        )}
      </div>
      <span className="sr-only" id={prefix}>
        {t("help")}
      </span>
      <div
        role="tree"
        ref={tree}
        tabIndex={0}
        aria-label={t("tree")}
        aria-describedby={prefix}
        aria-activedescendant={`${prefix}-${selected.id}`}
        onKeyDown={navigate}
        onScroll={(event) => setScroll(event.currentTarget.scrollTop)}
        className="focus-visible:ring-ring min-h-24 flex-1 overflow-auto px-1.5 focus-visible:ring-2 focus-visible:ring-inset"
      >
        <div
          className="relative"
          role="presentation"
          style={{ height: visible.length * rowHeight }}
        >
          {windowRows.map((row, index) =>
            renderRow(row, index === windowSize ? position : start + index)
          )}
        </div>
      </div>
      <div
        key={selected.id}
        className="bg-muted/50 shrink-0 border-t px-2 py-1"
      >
        <div className="flex min-h-10 items-center gap-2 pl-1.5">
          <code className="min-w-0 flex-1 overflow-x-auto text-[13px] whitespace-pre">
            {pointer || t("rootPointer")}
          </code>
          {showTypes && !selected.ambiguous && (
            <span className="text-muted-foreground hidden font-mono text-xs @max-[20rem]:block">
              {selected.type}
            </span>
          )}
          {selected.ambiguous ? (
            <span className="max-w-[55%] text-xs text-amber-900 dark:text-amber-300">
              {t("duplicate")}
            </span>
          ) : (
            <CopyValue value={pointer} path />
          )}
        </div>
        {showValues && <SelectedValue raw={raw} />}
      </div>
    </div>
  );
}
