import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import type { AbstractIntlMessages } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { ToolPreferenceMigration } from "@/components/providers/tool-preference-migration";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { ToastProvider } from "@/components/providers/toast-provider";
import { KeyboardProvider } from "@/components/providers/keyboard-provider";
import { StartupGuard } from "@/components/layout/startup-guard";
import { StartupNotice } from "@/components/layout/startup-notice";
import { releaseId } from "@/lib/release-id";
import { GlobalSearch } from "@/components/search/global-search";
import { getToolCountLabel } from "@/lib/tools/get-tool";
import { workspaceMessages } from "@/i18n/workspace-messages";
import { routing } from "@/i18n/routing";
import "../globals.css";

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
const toolCountLabel = getToolCountLabel();

export function generateStaticParams(): Array<{ locale: string }> {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfcfb" },
    { media: "(prefers-color-scheme: dark)", color: "#101515" },
  ],
};

export const metadata: Metadata = {
  title: {
    default: "utils.live | Developer Utilities Platform",
    template: "%s | utils.live",
  },
  description: `${toolCountLabel} developer tools in one place. JSON formatters, encoders, converters, and more. Free and privacy-focused.`,
  keywords: [
    "developer tools",
    "online developer tools",
    "json formatter",
    "json formatter online",
    "base64 encoder",
    "base64 decode online",
    "uuid generator",
    "uuid generator online",
    "regex tester",
    "regex tester online",
    "md5 hash generator",
    "sha256 generator",
    "jwt decoder",
    "url encoder decoder",
    "utils",
    "utilities",
    "free developer tools",
  ],
  authors: [{ name: "utils.live" }],
  creator: "utils.live",
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION && {
    verification: {
      google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    },
  }),
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://utils.live",
    siteName: "utils.live",
    title: "utils.live | Developer Utilities Platform",
    description: `${toolCountLabel} developer tools in one place. JSON formatters, encoders, converters, and more.`,
    images: [
      {
        url: "https://utils.live/og/default.png",
        width: 1200,
        height: 630,
        alt: "utils.live - Free Developer Tools",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "utils.live | Developer Utilities Platform",
    description: `${toolCountLabel} developer tools in one place. JSON formatters, encoders, converters, and more.`,
    images: [
      {
        url: "https://utils.live/og/default.png",
        width: 1200,
        height: 630,
        alt: "utils.live - Free Developer Tools",
      },
    ],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

interface LocaleLayoutProps {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}

export default async function LocaleLayout({
  children,
  params,
}: LocaleLayoutProps): Promise<React.ReactElement> {
  const { locale } = await params;
  setRequestLocale(locale);

  // Load messages directly (avoids next-intl/config alias requirement with Turbopack)
  const messages: AbstractIntlMessages = (
    (await import(`@/messages/${locale}.json`)) as {
      default: AbstractIntlMessages;
    }
  ).default;

  // Keep catalog labels and marketing copy used exclusively by server
  // components out of every page's hydration data.
  const {
    toolMeta: _toolMeta,
    categoryMeta: _categoryMeta,
    subgroupMeta: _subgroup,
    categoryGroups: _groups,
    metadata: _metadata,
    footer: _footer,
    marketing,
    home,
    ...shared
  } = messages;
  const { hero, toolDemo } = home as AbstractIntlMessages;
  const { form } = (marketing as AbstractIntlMessages)
    .contact as AbstractIntlMessages;
  const recovery = (messages.editor as AbstractIntlMessages).recovery as {
    page: string;
    open: string;
  };
  const clientMessages = {
    ...shared,
    tools: workspaceMessages(messages),
    home: { hero, toolDemo },
    marketing: { contact: { form } },
  } as AbstractIntlMessages;

  return (
    <html
      lang={locale}
      data-page-build={releaseId()}
      className={`${sans.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <StartupGuard />
      </head>
      <body className="font-sans antialiased">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <StartupNotice page={recovery.page} open={recovery.open} />
        <NextIntlClientProvider locale={locale} messages={clientMessages}>
          <ToolPreferenceMigration />
          <ThemeProvider>
            <KeyboardProvider>
              {children}
              <GlobalSearch key={locale} />
              <ToastProvider />
            </KeyboardProvider>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
