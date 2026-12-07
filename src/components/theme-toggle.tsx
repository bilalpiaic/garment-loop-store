"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function subscribe() {
  return () => {};
}

/**
 * Light / dark toggle. Persists via next-themes (localStorage) and defaults to
 * system preference until the shopper picks a mode.
 */
export function ThemeToggle({
  className,
  compact = false,
}: {
  className?: string;
  /** Icon-only control for the dense header toolbar. */
  compact?: boolean;
}) {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  function toggle() {
    setTheme(isDark ? "light" : "dark");
  }

  if (!mounted) {
    return (
      <span
        className={cn(
          buttonVariants({ variant: "ghost", size: "icon" }),
          compact ? "size-11 sm:size-9" : "size-11",
          "pointer-events-none opacity-0",
          className,
        )}
        aria-hidden
      />
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Light theme" : "Dark theme"}
      className={cn(
        buttonVariants({ variant: "ghost", size: compact ? "icon" : "default" }),
        compact
          ? "size-11 sm:size-9"
          : "h-11 w-full justify-start gap-2.5 rounded-none px-2 text-[15px] font-medium text-olive hover:bg-transparent hover:text-olive",
        className,
      )}
    >
      {isDark ? <Sun className="size-5" /> : <Moon className="size-5" />}
      {compact ? null : <span>{isDark ? "Light theme" : "Dark theme"}</span>}
    </button>
  );
}
