"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CornerUpLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/utils";
import styles from "./prime-tree.module.css";

interface Branch {
  value: number;
  leaves: number[];
  children?: [Branch, Branch];
}

// Split the sorted list, not the number. The products are exact safe
// integers and the tree stays balanced even for a power of two.
function buildTree(leaves: number[]): Branch {
  const value = leaves.reduce((n, prime) => n * prime, 1);
  if (leaves.length === 1) return { value, leaves };
  const middle = Math.ceil(leaves.length / 2);
  return {
    value,
    leaves,
    children: [
      buildTree(leaves.slice(0, middle)),
      buildTree(leaves.slice(middle)),
    ],
  };
}

function widthAtDepth(node: Branch, depth: number): number {
  // A 44px target, or enough space for a wider number and its padding.
  const own = Math.max(44, String(node.value).length * 9 + 20);
  if (!node.children || depth === 0) return own;
  const [left, right] = node.children;
  return Math.max(
    own,
    widthAtDepth(left, depth - 1) + widthAtDepth(right, depth - 1)
  );
}

function TreeBranch({
  node,
  depth,
  root = false,
  highlight,
  select,
}: {
  node: Branch;
  depth: number;
  root?: boolean;
  highlight: number | null;
  select: (node: Branch) => void;
}): React.ReactElement {
  const t = useTranslations("tools.primeWorkspace");
  const ready = useHydrated();
  const prime = !node.children;
  const selected = prime && highlight === node.value;
  const chip = (
    <span
      className={cn(
        "grid min-h-9 min-w-9 place-items-center rounded-xl border px-1.5 font-mono text-sm font-semibold shadow-xs md:text-[15px]",
        prime ? "bg-brand text-brand-foreground border-transparent" : "bg-card",
        selected && "ring-primary ring-offset-muted ring-2 ring-offset-2",
        !root && "group-hover:border-primary"
      )}
    >
      {node.value}
    </span>
  );
  return (
    <div className={styles.branch}>
      {root ? (
        chip
      ) : (
        <button
          type="button"
          className="group inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl px-1"
          aria-label={t(prime ? "highlight" : "explore", { value: node.value })}
          aria-pressed={prime ? selected : undefined}
          disabled={!ready}
          onClick={() => select(node)}
        >
          {chip}
        </button>
      )}
      {node.children && depth > 0 && (
        <>
          <div className={styles.trunk} />
          <div className={styles.pair}>
            {node.children.map((child, i) => (
              <TreeBranch
                key={i}
                node={child}
                depth={depth - 1}
                highlight={highlight}
                select={select}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function PrimeTree({
  factors,
}: {
  factors: number[];
}): React.ReactElement {
  const t = useTranslations("tools.primeWorkspace");
  const tree = useMemo(() => buildTree(factors), [factors]);
  const [path, setPath] = useState<Branch[]>([]);
  const [highlight, setHighlight] = useState<number | null>(null);
  const chart = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(264);
  useEffect(() => {
    const target = chart.current;
    if (!target) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  const node = path.at(-1) ?? tree;
  const parent = path.at(-2) ?? tree;
  // Fold only the levels that would crowd the available space. Every
  // composite is still a button that opens its own subtree.
  let depth = 1;
  while (
    2 ** depth < node.leaves.length &&
    widthAtDepth(node, depth + 1) <= width
  )
    depth++;

  function navigate(next: Branch[]): void {
    setPath(next);
    setHighlight(null);
    chart.current?.focus({ preventScroll: true });
  }
  function select(child: Branch): void {
    if (child.children) navigate([...path, child]);
    else setHighlight(highlight === child.value ? null : child.value);
  }
  return (
    <div className="space-y-2">
      {path.length > 0 && (
        <div className="text-primary flex flex-wrap items-center justify-center gap-x-6 text-sm font-medium">
          <button
            type="button"
            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 hover:underline"
            onClick={() => navigate(path.slice(0, -1))}
          >
            <CornerUpLeft className="size-4" aria-hidden="true" />
            {t("back", { value: parent.value })}
          </button>
          {path.length > 1 && (
            <button
              type="button"
              className="min-h-11 cursor-pointer hover:underline"
              onClick={() => navigate([])}
            >
              {t("full")}
            </button>
          )}
        </div>
      )}
      <div
        ref={chart}
        className={cn(
          styles.plot,
          "bg-muted focus-visible:ring-ring overflow-x-auto rounded-xl py-4 focus-visible:ring-2 md:py-6"
        )}
        role="group"
        aria-label={t("tree")}
        tabIndex={-1}
      >
        <div
          className="mx-auto min-w-max"
          style={{ maxWidth: Math.max(260, widthAtDepth(node, depth) * 1.5) }}
        >
          <TreeBranch
            root
            node={node}
            depth={depth}
            highlight={highlight}
            select={select}
          />
        </div>
      </div>
      {node.children && (
        <p
          className="text-muted-foreground px-2 text-center text-[13px] leading-5"
          role="status"
        >
          {highlight !== null
            ? t("occurrences", {
                value: highlight,
                count: node.leaves.filter((f) => f === highlight).length,
                number: node.value,
              })
            : t("hint")}
        </p>
      )}
    </div>
  );
}
