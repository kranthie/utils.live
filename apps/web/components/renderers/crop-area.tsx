"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  clipBox,
  dragBox,
  projectedPixel,
  type Point,
  type Pixels,
  type Rectangle,
  type CropControls,
} from "@/lib/tools/image-workspace";

export function CropArea({
  size,
  region,
  select,
}: CropControls & { size: Pixels }): React.ReactElement {
  const t = useTranslations("tools.crop");
  const [draft, setDraft] = useState<Rectangle>();
  const start = useRef<Point | undefined>(undefined);
  const visible = clipBox(draft ?? region, size);
  const coords =
    "X " +
    visible.x +
    ", Y " +
    visible.y +
    ", " +
    visible.width +
    " × " +
    visible.height +
    " px";
  function position(event: React.PointerEvent): Point {
    return projectedPixel(
      { x: event.clientX, y: event.clientY },
      event.currentTarget.getBoundingClientRect(),
      size
    );
  }
  function cancel(): void {
    start.current = undefined;
    setDraft(undefined);
  }
  function move(x: number, y: number): void {
    select({
      ...visible,
      x: Math.max(0, Math.min(size.width - visible.width, x)),
      y: Math.max(0, Math.min(size.height - visible.height, y)),
    });
  }
  return (
    <button
      type="button"
      className="crop-surface"
      aria-label={t("hint") + " " + coords}
      title={coords}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        start.current = position(event);
      }}
      onPointerMove={(event) => {
        if (
          start.current &&
          event.currentTarget.hasPointerCapture(event.pointerId)
        )
          setDraft(dragBox(start.current, position(event)));
      }}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onPointerUp={(event) => {
        const first = start.current;
        if (!first || !event.currentTarget.hasPointerCapture(event.pointerId))
          return;
        const last = position(event);
        cancel();
        if (first.x === last.x && first.y === last.y) {
          move(
            first.x - Math.floor(visible.width / 2),
            first.y - Math.floor(visible.height / 2)
          );
        } else select(dragBox(first, last));
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && start.current) {
          cancel();
          event.preventDefault();
          return;
        }
        const dx =
          event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
        const dy =
          event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
        if (!dx && !dy) return;
        event.preventDefault();
        if (event.shiftKey)
          select(
            clipBox(
              {
                ...visible,
                width: visible.width + dx,
                height: visible.height + dy,
              },
              size
            )
          );
        else move(visible.x + dx, visible.y + dy);
      }}
    >
      <span
        style={{
          left: (visible.x / size.width) * 100 + "%",
          top: (visible.y / size.height) * 100 + "%",
          width: (visible.width / size.width) * 100 + "%",
          height: (visible.height / size.height) * 100 + "%",
        }}
      />
    </button>
  );
}
