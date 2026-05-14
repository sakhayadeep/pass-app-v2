"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { useTheme } from "@/hooks/use-theme";

const icons = {
  system: Monitor,
  light: Sun,
  dark: Moon,
} as const;

const labels: Record<string, string> = {
  system: "Switch to light mode",
  light: "Switch to dark mode",
  dark: "Switch to system theme",
};

export function ThemeToggle() {
  const { mode, setMode } = useTheme();

  const modes = ["system", "light", "dark"] as const;
  const nextMode = modes[(modes.indexOf(mode) + 1) % 3];
  const Icon = icons[mode];

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMode(nextMode)}
            aria-label={labels[mode]}
          >
            <Icon className="size-4" />
          </Button>
        }
      />
      <TooltipContent>{labels[mode]}</TooltipContent>
    </Tooltip>
  );
}
