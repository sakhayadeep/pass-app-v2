"use client";

import { useEffect, useRef, useState } from "react";
import { useAuthStore } from "@/stores/auth-store";

const INACTIVITY_MS = 5 * 60 * 1000;
const TICK_MS = 1000;

export function AutoLogout() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const logout = useAuthStore((s) => s.logout);
  const [remaining, setRemaining] = useState(INACTIVITY_MS);
  const lastActivity = useRef(0);

  useEffect(() => {
    if (!isAuthenticated) return;

    lastActivity.current = Date.now();

    if (!sessionStorage.getItem("encryption-key")) {
      logout();
      return;
    }

    function onInteraction(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (target.closest("a, button, [role='button']")) {
        lastActivity.current = Date.now();
        setRemaining(INACTIVITY_MS);
      }
    }

    document.addEventListener("click", onInteraction);

    const id = setInterval(() => {
      const elapsed = Date.now() - lastActivity.current;
      const left = Math.max(0, INACTIVITY_MS - elapsed);
      setRemaining(left);
      if (left <= 0) logout();
    }, TICK_MS);

    return () => {
      document.removeEventListener("click", onInteraction);
      clearInterval(id);
    };
  }, [isAuthenticated, logout]);

  if (!isAuthenticated) return null;

  const mins = Math.floor(remaining / 60000);
  const secs = Math.floor((remaining % 60000) / 1000);

  return (
    <div
      className="fixed bottom-4 right-4 z-[60] rounded-md border bg-background px-2.5 py-1 text-xs tabular-nums text-muted-foreground shadow-sm"
      role="timer"
      tabIndex={0}
      title="Auto-logout timer"
      aria-label={`${mins} minute${mins !== 1 ? "s" : ""} and ${secs} second${secs !== 1 ? "s" : ""} remaining until auto logout`}
    >
      <span aria-hidden="true">{mins}:{secs.toString().padStart(2, "0")}</span>
    </div>
  );
}
