"use client";

import { PageError, type PageErrorProps } from "@/components/layout/page-error";
import { RecoveryFrame } from "@/components/layout/recovery-frame";

export default function ErrorPage(props: PageErrorProps): React.ReactElement {
  return (
    <RecoveryFrame>
      <PageError {...props} />
    </RecoveryFrame>
  );
}
