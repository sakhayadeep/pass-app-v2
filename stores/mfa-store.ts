import { create } from "zustand";

interface MfaState {
  setupSecret: string | null;
  setupUri: string | null;
  backupCodes: string[] | null;
  isEnabling: boolean;
  isDisabling: boolean;
  error: string | null;

  startSetup: () => Promise<void>;
  enable: (code: string) => Promise<void>;
  disable: (code: string) => Promise<void>;
  reset: () => void;
}

export const useMfaStore = create<MfaState>((set) => ({
  setupSecret: null,
  setupUri: null,
  backupCodes: null,
  isEnabling: false,
  isDisabling: false,
  error: null,

  startSetup: async () => {
    set({ error: null, setupSecret: null, setupUri: null });
    try {
      const res = await fetch("/api/auth/mfa/setup", { method: "POST" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to start MFA setup");
      }
      const { secret, uri } = await res.json();
      set({ setupSecret: secret, setupUri: uri });
    } catch (e) {
      set({ error: e instanceof Error ? e.message : "Failed to start MFA setup" });
      throw e;
    }
  },

  enable: async (code: string) => {
    set({ isEnabling: true, error: null });
    try {
      const res = await fetch("/api/auth/mfa/enable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to enable MFA");
      }
      const { backupCodes } = await res.json();
      set({ backupCodes, isEnabling: false, setupSecret: null, setupUri: null });
    } catch (e) {
      set({
        isEnabling: false,
        error: e instanceof Error ? e.message : "Failed to enable MFA",
      });
      throw e;
    }
  },

  disable: async (code: string) => {
    set({ isDisabling: true, error: null });
    try {
      const res = await fetch("/api/auth/mfa/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to disable MFA");
      }
      set({ isDisabling: false });
    } catch (e) {
      set({
        isDisabling: false,
        error: e instanceof Error ? e.message : "Failed to disable MFA",
      });
      throw e;
    }
  },

  reset: () => {
    set({
      setupSecret: null,
      setupUri: null,
      backupCodes: null,
      isEnabling: false,
      isDisabling: false,
      error: null,
    });
  },
}));
