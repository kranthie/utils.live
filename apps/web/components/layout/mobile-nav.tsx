"use client";

import { Wordmark } from "./wordmark";
import { useRef, useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import {
  BookOpen,
  ExternalLink,
  Menu,
  Home,
  Wrench,
  Search,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

interface MobileNavProps {
  onSearch: () => void;
  className?: string;
}

export function MobileNav({
  onSearch,
  className,
}: MobileNavProps): React.ReactElement {
  const t = useTranslations("mobileNav");
  const tNav = useTranslations("common.nav");
  const tHeader = useTranslations("header");
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();
  const openSearchAfterClose = useRef(false);
  const items = [
    { label: tNav("home"), href: "/", icon: Home },
    { label: tNav("tools"), href: "/tools", icon: Wrench },
    { label: tNav("guides"), href: "/blog", icon: BookOpen },
  ];

  return (
    <div className={cn("md:hidden", className)}>
      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11 touch-manipulation"
            aria-label={t("openMenu")}
          >
            <Menu className="h-6 w-6" />
          </Button>
        </SheetTrigger>
        <SheetContent
          side="left"
          aria-describedby={undefined}
          onCloseAutoFocus={() => {
            // Let the sheet release focus before handing it to the palette.
            if (openSearchAfterClose.current) {
              openSearchAfterClose.current = false;
              onSearch();
            }
          }}
          className="flex w-[min(300px,90vw)] flex-col gap-3 overflow-y-auto p-0 [&>button:last-child]:top-2 [&>button:last-child]:right-2 [&>button:last-child]:grid [&>button:last-child]:size-11 [&>button:last-child]:place-items-center"
        >
          <SheetHeader className="border-b p-4">
            <SheetTitle aria-label={t("title")} className="text-left">
              <Wordmark />
            </SheetTitle>
          </SheetHeader>

          <Button
            variant="outline"
            className="text-muted-foreground mx-3 h-11 shrink-0 justify-start gap-3"
            aria-haspopup="dialog"
            onClick={() => {
              openSearchAfterClose.current = true;
              setIsOpen(false);
            }}
          >
            <Search aria-hidden="true" />
            {t("searchLabel")}
          </Button>
          <nav
            aria-label={tHeader("primaryNav")}
            className="space-y-1 px-2 pb-4"
          >
            {items.map(({ label, href, icon: Icon }) => {
              const active =
                pathname === href || pathname.startsWith(href + "/");
              return (
                <Link
                  key={href}
                  href={href}
                  prefetch={false}
                  onClick={() => setIsOpen(false)}
                  aria-current={
                    active
                      ? pathname === href
                        ? "page"
                        : "location"
                      : undefined
                  }
                  className={cn(
                    "flex touch-manipulation items-center gap-3 rounded-lg px-3 py-3 text-base transition-colors",
                    active
                      ? "bg-primary/10 text-primary font-medium"
                      : "text-foreground hover:bg-muted"
                  )}
                >
                  <Icon aria-hidden="true" className="size-5" />
                  {label}
                </Link>
              );
            })}
            <a
              href="https://github.com/kranthie/utils.live"
              target="_blank"
              rel="noopener noreferrer"
              className="text-foreground hover:bg-muted flex items-center gap-3 rounded-lg px-3 py-3 text-base"
            >
              <ExternalLink aria-hidden="true" className="size-5" />
              {tHeader("githubAriaLabel")}
            </a>
          </nav>
        </SheetContent>
      </Sheet>
    </div>
  );
}
