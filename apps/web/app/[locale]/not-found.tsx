import { MissingContent } from "@/components/layout/missing-content";
import { RecoveryFrame } from "@/components/layout/recovery-frame";

export default function NotFoundPage(): React.ReactElement {
  return (
    <RecoveryFrame>
      <MissingContent />
    </RecoveryFrame>
  );
}
