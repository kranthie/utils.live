import "./globals.css";
import { ThemeProvider } from "@/components/providers/theme-provider";
import {
  MissingContent,
  MissingPageProvider,
} from "@/components/layout/missing-content";
import { defaultLocale } from "@/i18n/config";
import { RecoveryFrame } from "@/components/layout/recovery-frame";
import labels from "@/messages/en.json";
import { releaseId } from "@/lib/release-id";
import { Geist, Geist_Mono } from "next/font/google";

const sans = Geist({
  subsets: ["latin"],
  display: "swap",
  variable: "--type-sans",
});
const mono = Geist_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--type-code",
});

export const metadata = {
  title: "Page not found | utils.live",
  referrer: "no-referrer",
};

export default function NotFound(): React.ReactElement {
  const locale = defaultLocale;
  return (
    <html
      lang={locale}
      data-page-build={releaseId()}
      className={sans.variable + " " + mono.variable}
      suppressHydrationWarning
    >
      <body className="font-sans antialiased">
        <MissingPageProvider
          locale={locale}
          messages={{
            common: {
              nav: labels.common.nav,
              theme: labels.common.theme,
              actions: { retry: labels.common.actions.retry },
            },
            errors: { notFound: labels.errors.notFound },
            tools: { search: labels.tools.search },
          }}
        >
          <ThemeProvider>
            <RecoveryFrame>
              <MissingContent />
            </RecoveryFrame>
          </ThemeProvider>
        </MissingPageProvider>
      </body>
    </html>
  );
}
