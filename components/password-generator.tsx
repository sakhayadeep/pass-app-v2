"use client";

import { useState, useCallback } from "react";
import { Shuffle, Copy, Check, WandSparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  generatePassword,
  passwordStrength,
  type PasswordOptions,
} from "@/src/lib/crypto/generate-password";

const DEFAULTS: PasswordOptions = {
  length: 24,
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: true,
  excludeAmbiguous: true,
};

interface PasswordGeneratorProps {
  onSelect: (password: string) => void;
}

export function PasswordGenerator({ onSelect }: PasswordGeneratorProps) {
  const [open, setOpen] = useState(false);
  const [opts, setOpts] = useState<PasswordOptions>(DEFAULTS);
  const [password, setPassword] = useState("");
  const [copied, setCopied] = useState(false);

  const regenerate = useCallback(() => {
    setPassword(generatePassword(opts));
  }, [opts]);

  function toggle(key: keyof PasswordOptions) {
    setOpts((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function handleLength(e: React.ChangeEvent<HTMLInputElement>) {
    setOpts((prev) => ({ ...prev, length: Number(e.target.value) }));
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(password);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function handleUse() {
    onSelect(password);
    setOpen(false);
  }

  const strength = passwordStrength(password);

  const toggleOptions: { key: keyof PasswordOptions; label: string }[] = [
    { key: "uppercase", label: "A-Z" },
    { key: "lowercase", label: "a-z" },
    { key: "numbers", label: "0-9" },
    { key: "symbols", label: "!@#$%" },
    { key: "excludeAmbiguous", label: "No ambiguous" },
  ];

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (v) regenerate(); }}>
      <DialogTrigger
        render={
          <Button type="button" variant="outline" size="icon" title="Generate password">
            <WandSparkles className="size-4" />
          </Button>
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Generate Password</DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          <div className="relative">
            <div className="rounded-lg border bg-muted/30 px-3 py-3 font-mono text-center text-lg tracking-wider break-all">
              {password}
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className={cn("h-full rounded-full transition-all", strength.color)}
                  style={{ width: `${strength.score * 100}%` }}
                />
              </div>
              <span className="text-xs text-muted-foreground">{strength.label}</span>
            </div>
          </div>

          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="flex-1" onClick={regenerate}>
              <Shuffle className="size-3.5" />
              Regenerate
            </Button>
            <Button variant="outline" size="sm" className="flex-1" onClick={handleCopy}>
              {copied ? (
                <><Check className="size-3.5" /> Copied</>
              ) : (
                <><Copy className="size-3.5" /> Copy</>
              )}
            </Button>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Length: {opts.length}</Label>
              <input
                type="range"
                min={4}
                max={128}
                value={opts.length}
                onChange={handleLength}
                className="w-3/5 h-2 rounded-full appearance-none cursor-pointer bg-muted accent-primary [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {toggleOptions.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => toggle(key)}
                aria-pressed={!!opts[key]}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                  opts[key]
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-input text-muted-foreground hover:border-muted-foreground/30"
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2 pt-2">
          <Button variant="outline" className="flex-1" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button className="flex-1" onClick={handleUse}>
            Use This Password
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
