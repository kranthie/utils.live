import { ChevronDown } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ToolIcon } from "@/components/shared/tool-icon";

interface Category {
  id: string;
  name: string;
  icon: string;
  toolCount: number;
  href: string;
}

export async function CategoryShowcase({
  categories,
}: {
  categories: Category[];
}): Promise<React.ReactElement> {
  const t = await getTranslations("home.categoryShowcase");
  const renderGrid = (items: Category[]): React.ReactElement => (
    <div className="grid grid-cols-1 gap-x-5 sm:grid-cols-2 lg:grid-cols-4">
      {items.map(({ id, href, name, toolCount }) => (
        <Link
          key={id}
          href={href}
          prefetch={false}
          className="group hover:bg-muted focus-visible:ring-ring flex min-h-14 items-center gap-3 rounded-lg px-2 py-2.5 transition-colors focus-visible:ring-2"
        >
          <ToolIcon id={id} className="size-8 rounded-lg [&>svg]:size-[17px]" />
          <span className="flex-1 text-sm font-medium wrap-anywhere">
            {name}
          </span>
          <span className="text-muted-foreground text-xs tabular-nums">
            <span aria-hidden="true">{toolCount}</span>
            <span className="sr-only">
              {t("toolsCount", { count: toolCount })}
            </span>
          </span>
        </Link>
      ))}
    </div>
  );
  return (
    <section
      aria-labelledby="home-categories"
      className="bg-card border-y py-8 sm:py-12"
    >
      <div className="site-width">
        <h2 id="home-categories" className="section-title mb-4">
          {t("heading")}
        </h2>
        {renderGrid(categories.slice(0, 8))}
        {categories.length > 8 && (
          <details className="group/more">
            <summary className="text-primary mt-2 flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 rounded-lg px-2 text-sm font-medium hover:underline [&::-webkit-details-marker]:hidden">
              {t("viewAllCategories")}
              <ChevronDown
                className="size-4 group-open/more:rotate-180"
                aria-hidden="true"
              />
            </summary>
            {renderGrid(categories.slice(8))}
          </details>
        )}
      </div>
    </section>
  );
}
