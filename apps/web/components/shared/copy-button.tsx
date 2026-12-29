"use client";

import { toast } from "sonner";
import { Copy, Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useClipboard } from "@/hooks/use-clipboard";
import { cn } from "@/lib/utils";

interface CopyButtonProps {
  /** Disambiguate adjacent copy controls for assistive technology. */
  ariaLabel?: string;
  /** Show a primary action with a short visible label. */
  label?: string;
  /**
   * The value to copy to clipboard
   */
  value: string;
  /**
   * Button size variant
   * @default "default"
   */
  size?: "sm" | "default" | "lg";
  /**
   * Callback when copy completes
   */
  onCopy?: () => void;
  /**
   * Additional CSS classes
   */
  className?: string;
}

export function CopyButton({
  ariaLabel,
  label,
  value,
  size = "default",
  onCopy,
  className,
}: CopyButtonProps): React.ReactElement {
  const { copy, copied } = useClipboard();
  const t = useTranslations("common.actions");
  const hint = t(copied ? "copied" : "copy");

  const handleCopy = async (): Promise<void> => {
    const success = await copy(value);
    if (!success) {
      toast.error(t("copyFailed"), { id: "clipboard-error" });
      return;
    }
    toast.dismiss("clipboard-error");
    onCopy?.();
  };

  const iconSize = size === "sm" ? 14 : size === "lg" ? 20 : 16;

  return (
    <>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant={label ? "default" : "outline"}
              size={size === "default" ? "icon" : size}
              onClick={(): void => void handleCopy()}
              className={cn("transition-colors", className)}
              aria-label={copied ? hint : (ariaLabel ?? hint)}
            >
              {copied ? (
                <Check
                  className={
                    label ? undefined : "text-green-700 dark:text-green-300"
                  }
                  size={iconSize}
                />
              ) : (
                <Copy size={iconSize} />
              )}
              {label && <span>{label}</span>}
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>{hint}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      {/* ARIA live region for screen reader announcement */}
      <span aria-live="polite" aria-atomic="true" className="sr-only">
        {copied ? hint : ""}
      </span>
    </>
  );
}
