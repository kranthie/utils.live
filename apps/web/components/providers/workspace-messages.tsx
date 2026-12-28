"use client";

import {
  NextIntlClientProvider,
  useLocale,
  useMessages,
  type AbstractIntlMessages,
} from "next-intl";
import type { ReactElement, ReactNode } from "react";

interface WorkspaceMessagesProps {
  children: ReactNode;
  groups: AbstractIntlMessages;
}

/** Merge on the client so shared messages cross the server boundary only once. */
export function WorkspaceMessages({
  children,
  groups,
}: WorkspaceMessagesProps): ReactElement {
  const locale = useLocale();
  const messages = useMessages();
  const tools = messages.tools as AbstractIntlMessages;
  return (
    <NextIntlClientProvider
      locale={locale}
      messages={{ ...messages, tools: { ...tools, ...groups } }}
    >
      {children}
    </NextIntlClientProvider>
  );
}
