"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

const CONSENT_KEY = "cookieConsent";

export function CookieConsentBanner() {
  const [reason, setReason] = useState<string | null>(null);
  const { 0: visible, 1: setVisible } = useState(() => {
    if (typeof window === "undefined") return false;
    const stored = localStorage.getItem(CONSENT_KEY);
    return stored !== "accepted" && stored !== "necessary-only";
  });

  useEffect(() => {
    function handler(e: CustomEvent) {
      setReason(e.detail?.reason ?? null);
      setVisible(true);
    }
    window.addEventListener(
      "showCookieConsent",
      handler as EventListener,
    );
    return () =>
      window.removeEventListener(
        "showCookieConsent",
        handler as EventListener,
      );
  }, [setReason, setVisible]);

  function handleAccept() {
    localStorage.setItem(CONSENT_KEY, "accepted");
    setVisible(false);
  }

  function handleNecessaryOnly() {
    localStorage.setItem(CONSENT_KEY, "necessary-only");
    window.dispatchEvent(new CustomEvent("forceSystemTheme"));
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-50 border-t bg-background p-4 shadow-lg"
      role="dialog"
      aria-label="Cookie consent"
    >
      <div className="mx-auto flex max-w-4xl flex-col items-start gap-4 sm:flex-row sm:items-center">
        <p className="text-sm text-muted-foreground">
          {reason === "theme"
            ? "To save your theme preference locally, please accept non-essential storage."
            : "We use essential cookies for authentication and security. We also store your theme preference locally for convenience. No tracking or analytics cookies are used."}
        </p>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" size="sm" onClick={handleNecessaryOnly}>
            Reject non-essential
          </Button>
          <Button size="sm" onClick={handleAccept}>
            Accept all
          </Button>
        </div>
      </div>
    </div>
  );
}
