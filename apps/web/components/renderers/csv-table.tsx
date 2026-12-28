"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { previewDelimited, type DataGrid } from "@utils-live/tools/csv-preview";
import { displayRows, type GridSort } from "@/lib/tools/csv-grid";
import { CopyButton } from "@/components/shared/copy-button";
import "@/styles/csv.css";

const ROWS = 25;
const COLUMNS = 20;

function Pager({
  offset,
  total,
  columns,
  move,
}: {
  offset: number;
  total: number;
  columns?: boolean;
  move: (next: number) => void;
}): React.ReactElement {
  const text = useTranslations("tools.csvColumns");
  const t = useTranslations("tools.grid");
  const limit = columns ? COLUMNS : ROWS;
  const range = {
    first: total ? offset + 1 : 0,
    last: Math.min(total, offset + limit),
    total,
  };
  const label = columns ? text("range", range) : t("rows", range);
  return (
    <div className="csv-pages" role="group" aria-label={label}>
      <span aria-live="polite">{label}</span>
      {total > limit && (
        <>
          <button
            type="button"
            aria-label={text("previous")}
            disabled={offset === 0}
            onClick={() => move(offset - limit)}
          >
            <ChevronLeft />
          </button>
          <button
            type="button"
            aria-label={text("next")}
            disabled={offset + limit >= total}
            onClick={() => move(offset + limit)}
          >
            <ChevronRight />
          </button>
        </>
      )}
    </div>
  );
}

interface Position {
  row: number;
  col: number;
}

function Sheet({
  grid,
  numbered,
}: {
  grid: DataGrid;
  numbered: boolean;
}): React.ReactElement {
  const t = useTranslations("tools.grid");
  const text = useTranslations("tools.csvColumns");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<GridSort>();
  const [rowOffset, setRowOffset] = useState(0);
  const [colOffset, setColOffset] = useState(0);
  const [selected, setSelected] = useState<Position>();
  const scroll = useRef<HTMLDivElement>(null);
  const ids = useMemo(
    () => displayRows(grid, query, sort),
    [grid, query, sort]
  );
  const visible = ids.slice(rowOffset, rowOffset + ROWS);
  const columns = grid.columns.slice(colOffset, colOffset + COLUMNS);
  const name = (index: number): string =>
    grid.columns[index]?.trim()
      ? grid.columns[index]
      : t("column", { n: index + 1 });
  const active = selected ? grid.rows[selected.row]?.[selected.col] : undefined;
  const focus = selected ?? { row: visible[0], col: colOffset };

  function move(next: number, across = false): void {
    setSelected(undefined);
    if (across) {
      setColOffset(next);
      if (scroll.current) scroll.current.scrollLeft = 0;
    } else {
      setRowOffset(next);
      if (scroll.current) scroll.current.scrollTop = 0;
    }
  }

  function navigate(
    event: KeyboardEvent<HTMLButtonElement>,
    row: number,
    col: number
  ): void {
    switch (event.key) {
      case "ArrowUp":
        row--;
        break;
      case "ArrowDown":
        row++;
        break;
      case "ArrowRight":
        col++;
        break;
      case "ArrowLeft":
        col--;
        break;
      case "Home":
        col = colOffset;
        break;
      case "End":
        col = colOffset + columns.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    if (
      visible[row] === undefined ||
      col < colOffset ||
      col >= colOffset + columns.length
    )
      return;
    scroll.current
      ?.querySelector<HTMLButtonElement>(
        '[data-coord="' + row + "-" + col + '"]'
      )
      ?.focus();
  }

  return (
    <div className="csv-sheet">
      <div className="csv-search">
        <label>
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            aria-label={t("search")}
            placeholder={t("search")}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              move(0);
            }}
          />
        </label>
        <Pager offset={rowOffset} total={ids.length} move={move} />
        {grid.columns.length > COLUMNS && (
          <Pager
            offset={colOffset}
            total={grid.columns.length}
            columns
            move={(offset) => move(offset, true)}
          />
        )}
        {grid.total > grid.rows.length && (
          <span className="text-primary basis-full">
            {t("preview", { count: grid.rows.length, total: grid.total })}
          </span>
        )}
      </div>
      <div className="csv-scroll" ref={scroll}>
        <table aria-label={t("table")}>
          <thead>
            <tr>
              {numbered && <th scope="col">#</th>}
              {columns.map((_, index) => {
                const col = index + colOffset;
                const sorted = sort?.column === col;
                const Icon = !sorted
                  ? ArrowUpDown
                  : sort.descending
                    ? ArrowDown
                    : ArrowUp;
                return (
                  <th
                    scope="col"
                    key={col}
                    aria-sort={
                      !sorted
                        ? undefined
                        : sort.descending
                          ? "descending"
                          : "ascending"
                    }
                  >
                    <button
                      type="button"
                      title={name(col)}
                      onClick={() => {
                        move(0);
                        setSort(
                          !sorted
                            ? { column: col, descending: false }
                            : sort.descending
                              ? undefined
                              : { column: col, descending: true }
                        );
                      }}
                    >
                      <span>{name(col)}</span>
                      <Icon size={14} aria-hidden="true" />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.map((row, r) => (
              <tr key={row}>
                {numbered && <th scope="row">{row + 1}</th>}
                {columns.map((_, index) => {
                  const col = index + colOffset;
                  const val = grid.rows[row]?.[col];
                  return (
                    <td key={col}>
                      <button
                        type="button"
                        data-coord={r + "-" + col}
                        tabIndex={
                          focus.row === row && focus.col === col ? 0 : -1
                        }
                        aria-pressed={
                          selected?.row === row && selected.col === col
                        }
                        onFocus={() => setSelected({ row, col })}
                        onClick={() => setSelected({ row, col })}
                        onKeyDown={(event) => navigate(event, r, col)}
                      >
                        {val?.length ? (
                          <span>{val.slice(0, 300)}</span>
                        ) : (
                          <i>{val === undefined ? "—" : text("empty")}</i>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {!visible.length && <p className="p-6 text-center">{text("empty")}</p>}
      </div>
      <div className="csv-cell">
        {selected ? (
          <>
            <div className="min-w-0 flex-1">
              <div className="truncate">
                {t("inspect", {
                  row: selected.row + 1,
                  name: name(selected.col),
                })}
              </div>
              <code dir="auto">
                {active === undefined ? "—" : active || text("empty")}
              </code>
            </div>
            {active !== undefined && active !== "" && (
              <CopyButton
                key={selected.row + "-" + selected.col}
                ariaLabel={t("copy")}
                value={active}
              />
            )}
          </>
        ) : (
          <span>{t("hint")}</span>
        )}
      </div>
    </div>
  );
}

export function CsvTable({
  grid,
  source,
  options,
  tsv,
}: {
  grid?: DataGrid;
  source: string;
  options?: Record<string, unknown>;
  tsv: boolean;
}): React.ReactElement {
  const t = useTranslations("tools.grid");
  const data = useMemo(
    () =>
      grid ??
      previewDelimited(source, {
        header: options?.header !== false && options?.includeHeader !== false,
        delimiter:
          typeof options?.delimiter === "string" ? options.delimiter : ",",
        tsv,
      }),
    [grid, source, options, tsv]
  );
  if (!data)
    return (
      <p role="status" className="p-4 text-sm">
        {t("invalid")}
      </p>
    );
  return <Sheet grid={data} numbered={options?.showLineNumbers !== false} />;
}
