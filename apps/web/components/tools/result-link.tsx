"use client";

import type { ComponentProps } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { openUnitQuery, type UnitQuery } from "@/lib/tools/unit-navigation";

type LinkProps = Omit<ComponentProps<typeof Link>, "onNavigate">;

// Keep the ordinary href usable with new tabs and assistive technology.
// Transfer quantities only on same-tab navigation.
export function ResultLink({
  conversion,
  ...props
}: LinkProps & {
  conversion?: UnitQuery;
}): React.ReactElement {
  if (!conversion) return <Link {...props} />;
  return <ConversionLink {...props} conversion={conversion} />;
}

function ConversionLink({
  conversion,
  ...props
}: LinkProps & {
  conversion: UnitQuery;
}): React.ReactElement {
  const router = useRouter();
  return (
    <Link
      {...props}
      onNavigate={(event) => {
        event.preventDefault();
        openUnitQuery(conversion, (path) => router.push(path));
      }}
    />
  );
}
