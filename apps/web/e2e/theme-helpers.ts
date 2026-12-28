import { expect, type Locator, type Page } from "@playwright/test";

export async function chooseTheme(
  page: Page,
  theme: "Light" | "Dark"
): Promise<void> {
  await page.getByRole("button", { name: "Toggle theme" }).first().click();
  const item = page.getByRole("menuitem", { name: theme, exact: true });
  await item.click();
  // The modal menu keeps the page aria-hidden until its exit animation ends.
  await expect(item).toBeHidden();
  await expect(page.locator("html")).toHaveClass(
    new RegExp(theme.toLowerCase())
  );
}

// Paint the background layers as the browser does, including translucent
// panels and CSS colors such as oklch(). Monaco paints its canvas separately.
export async function minimumContrast(
  nodes: Locator,
  part: "text" | "border" | "placeholder" = "text",
  surface?: Locator
): Promise<number> {
  const canvasColor = await surface?.evaluate(
    (node) => getComputedStyle(node).backgroundColor
  );
  return nodes.evaluateAll(
    (elements, { part, canvasColor }) => {
      if (!elements.length) return 0;
      const ctx = document.createElement("canvas").getContext("2d")!;
      const paint = (color: string): void => {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
      };
      const luminance = (): number => {
        const pixel = ctx.getImageData(0, 0, 1, 1).data;
        return [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
          const v = pixel[i]! / 255;
          return (
            sum +
            weight * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
          );
        }, 0);
      };
      const ratios = elements.map((element) => {
        ctx.clearRect(0, 0, 1, 1);
        if (canvasColor) {
          paint(canvasColor);
        } else {
          const backgrounds: string[] = [];
          for (let el: Element | null = element; el; el = el.parentElement)
            backgrounds.push(getComputedStyle(el).backgroundColor);
          backgrounds.reverse().forEach(paint);
        }
        const bg = luminance();
        const style = getComputedStyle(
          element,
          part === "placeholder" ? "::placeholder" : null
        );
        paint(part === "border" ? style.borderTopColor : style.color);
        const fg = luminance();
        return (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05);
      });
      return Math.min(...ratios);
    },
    { part, canvasColor }
  );
}
