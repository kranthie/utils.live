import type { ReactNode } from "react";
import { setRequestLocale } from "next-intl/server";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

interface ToolsLayoutProps {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}

export default async function ToolsLayout({
  children,
  params,
}: ToolsLayoutProps): Promise<React.ReactElement> {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main
        id="main-content"
        className="site-width min-w-0 flex-1 py-2 sm:py-6"
      >
        {children}
      </main>
      <Footer />
    </div>
  );
}
