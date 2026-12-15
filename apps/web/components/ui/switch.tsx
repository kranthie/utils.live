"use client";

import * as React from "react";
import * as SwitchPrimitives from "@radix-ui/react-switch";

import { cn } from "@/lib/utils";

const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitives.Root
    className={cn(
      "focus-visible:ring-ring focus-visible:ring-offset-background group/switch peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
    ref={ref}
  >
    {/* Keep the track pill-shaped when the touch target expands to 44 px. */}
    <span className="bg-muted border-muted-foreground group-data-[state=checked]/switch:bg-primary group-data-[state=checked]/switch:border-primary pointer-events-none flex h-6 w-11 items-center rounded-full border-2 px-0.5 transition-colors">
      <SwitchPrimitives.Thumb className="bg-muted-foreground data-[state=checked]:bg-primary-foreground block size-4 rounded-full transition-transform data-[state=checked]:translate-x-5" />
    </span>
  </SwitchPrimitives.Root>
));
Switch.displayName = SwitchPrimitives.Root.displayName;

export { Switch };
