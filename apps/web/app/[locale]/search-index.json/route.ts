import type { AbstractIntlMessages } from "next-intl";
import { routing } from "@/i18n/routing";
import { getLocalizedSearchIndex } from "@/lib/search-data";

export const dynamic = "force-static";

export function generateStaticParams(): { locale: string }[] {
  return routing.locales.map((locale) => ({ locale }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ locale: string }> }
): Promise<Response> {
  const { locale } = await params;
  const { default: messages } = (await import(`@/messages/${locale}.json`)) as {
    default: AbstractIntlMessages;
  };
  return Response.json(getLocalizedSearchIndex(messages));
}
