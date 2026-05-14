"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";

type ThemeMode = "system" | "dark" | "light";
type Theme = "dark" | "light";

const STORAGE_KEY = "theme";
const CONSENT_KEY = "cookieConsent";

function getSystemTheme(): Theme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getStoredMode(): ThemeMode {
  if (typeof window === "undefined") return "system";
  if (localStorage.getItem(CONSENT_KEY) === "necessary-only") return "system";
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === "dark" || stored === "light" || stored === "system")
    return stored;
  return "system";
}

function getEffectiveTheme(mode: ThemeMode): Theme {
  return mode === "system" ? getSystemTheme() : mode;
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.remove("dark", "light");
  root.classList.add(theme);
}

let snapshotVersion = 0;
let listeners: (() => void)[] = [];
let mediaQuery: MediaQueryList | null = null;

function bumpVersion() {
  snapshotVersion++;
}

function handleSystemChange() {
  if (getStoredMode() === "system") {
    applyTheme(getSystemTheme());
    bumpVersion();
    listeners.forEach((l) => l());
  }
}

function subscribe(callback: () => void) {
  listeners.push(callback);

  if (typeof window !== "undefined" && !mediaQuery) {
    mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    mediaQuery.addEventListener("change", handleSystemChange);
  }

  return () => {
    listeners = listeners.filter((l) => l !== callback);
    if (listeners.length === 0 && mediaQuery) {
      mediaQuery.removeEventListener("change", handleSystemChange);
      mediaQuery = null;
    }
  };
}

function getSnapshot(): number {
  return snapshotVersion;
}

export function useTheme() {
  useSyncExternalStore(subscribe, getSnapshot);

  useEffect(() => {
    function forceSystem() {
      localStorage.removeItem(STORAGE_KEY);
      applyTheme(getSystemTheme());
      bumpVersion();
      listeners.forEach((l) => l());
    }
    window.addEventListener("forceSystemTheme", forceSystem);
    return () => window.removeEventListener("forceSystemTheme", forceSystem);
  }, []);

  const mode = getStoredMode();
  const theme = getEffectiveTheme(mode);

  const setMode = useCallback((newMode: ThemeMode) => {
    if (
      typeof window !== "undefined" &&
      localStorage.getItem("cookieConsent") === "necessary-only"
    ) {
      window.dispatchEvent(
        new CustomEvent("showCookieConsent", { detail: { reason: "theme" } }),
      );
      return;
    }
    localStorage.setItem(STORAGE_KEY, newMode);
    applyTheme(getEffectiveTheme(newMode));
    bumpVersion();
    listeners.forEach((l) => l());
  }, []);

  return { theme, mode, setMode };
}
