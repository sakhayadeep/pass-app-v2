import { create } from "zustand";
import {
  deriveKeys,
  setEncryptionKey,
  encryptVault,
  decryptVault,
} from "@/src/lib/crypto";
import { base64ToBytes, bytesToBase64 } from "@/src/lib/crypto";
import { csrfHeaders } from "@/src/lib/security/client-csrf";

interface User {
  id: string;
  email: string;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  mfaToken: string | null;
  mfaEmail: string | null;
  login: (email: string, masterPassword: string) => Promise<void>;
  verifyMfa: (code: string) => Promise<void>;
  verifyBackupCode: (code: string) => Promise<void>;
  register: (email: string, masterPassword: string) => Promise<void>;
  logout: () => void;
  checkSession: () => Promise<void>;
  changeMasterPassword: (
    currentPassword: string,
    newPassword: string,
    totpCode?: string
  ) => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  mfaToken: null,
  mfaEmail: null,

  login: async (email: string, masterPassword: string) => {
    try {
      const saltRes = await fetch("/api/auth/salt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      if (!saltRes.ok) throw new Error("Invalid credentials");

      const { salt } = await saltRes.json();
      const saltBytes = base64ToBytes(salt);

      const { authVerifier, encryptionKey } = await deriveKeys(
        masterPassword,
        saltBytes
      );

      setEncryptionKey(encryptionKey);

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, authVerifier }),
      });

      if (!res.ok) throw new Error("Login failed");

      const data = await res.json();

      if (data.mfaRequired) {
        set({ mfaToken: data.mfaToken, mfaEmail: email });
        return;
      }

      set({ user: data, isAuthenticated: true });
    } catch {
      setEncryptionKey(null);
      throw new Error("Invalid credentials");
    }
  },

  verifyMfa: async (code: string) => {
    const { mfaToken } = useAuthStore.getState();
    if (!mfaToken) throw new Error("MFA session not found. Please log in again.");

    const res = await fetch("/api/auth/mfa/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mfaToken, code }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Invalid verification code");
    }

    const data = await res.json();
    set({ user: { id: data.id, email: data.email }, mfaToken: null, mfaEmail: null, isAuthenticated: true });
  },

  verifyBackupCode: async (code: string) => {
    const { mfaToken } = useAuthStore.getState();
    if (!mfaToken) throw new Error("MFA session not found. Please log in again.");

    const res = await fetch("/api/auth/mfa/backup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mfaToken, code }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Invalid backup code");
    }

    const data = await res.json();
    set({ user: { id: data.id, email: data.email }, mfaToken: null, mfaEmail: null, isAuthenticated: true });
  },

  register: async (email: string, masterPassword: string) => {
    try {
      const saltBytes = crypto.getRandomValues(new Uint8Array(16));
      const { authVerifier, encryptionKey } = await deriveKeys(
        masterPassword,
        saltBytes
      );

      setEncryptionKey(encryptionKey);

      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          authVerifier,
          salt: bytesToBase64(saltBytes),
        }),
      });

      if (!res.ok) throw new Error("Registration failed");

      const user: User = await res.json();
      set({ user, isAuthenticated: true });
    } catch {
      setEncryptionKey(null);
      throw new Error("Registration failed");
    }
  },

  logout: async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore network errors — still clear client state
    }
    setEncryptionKey(null);
    set({ user: null, isAuthenticated: false });
  },

  checkSession: async () => {
    try {
      const res = await fetch("/api/auth/session");
      if (res.ok) {
        const user: User = await res.json();
        set({ user, isAuthenticated: true, isLoading: false });
      } else {
        setEncryptionKey(null);
        set({ user: null, isAuthenticated: false, isLoading: false });
      }
    } catch {
      setEncryptionKey(null);
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },

  changeMasterPassword: async (
    currentPassword: string,
    newPassword: string,
    totpCode?: string
  ) => {
    const user = useAuthStore.getState().user;
    if (!user) throw new Error("Not authenticated");

    const saltRes = await fetch("/api/auth/salt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email }),
    });

    if (!saltRes.ok) throw new Error("Failed to verify current password");

    const { salt } = await saltRes.json();
    const saltBytes = base64ToBytes(salt);

    const { authVerifier: currentAuthVerifier, encryptionKey: currentKey } =
      await deriveKeys(currentPassword, saltBytes);

    setEncryptionKey(currentKey);

    try {
      const vaultRes = await fetch("/api/vault");
      if (!vaultRes.ok) throw new Error("Failed to load vault");

      const { encryptedData, vaultVersion = 0 } = await vaultRes.json();

      let plaintext = "";
      if (encryptedData) {
        plaintext = await decryptVault(encryptedData);
      }

      const newSaltBytes = crypto.getRandomValues(new Uint8Array(16));
      const { authVerifier: newAuthVerifier, encryptionKey: newKey } =
        await deriveKeys(newPassword, newSaltBytes);

      setEncryptionKey(newKey);
      const newEncryptedVault = plaintext ? await encryptVault(plaintext) : "";
      setEncryptionKey(currentKey);

      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          currentAuthVerifier,
          newAuthVerifier,
          newSalt: bytesToBase64(newSaltBytes),
          encryptedVault: newEncryptedVault,
          vaultVersion,
          ...(totpCode ? { totpCode } : {}),
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to change master password");
      }

      setEncryptionKey(newKey);
    } catch (e) {
      setEncryptionKey(currentKey);
      throw e;
    }
  },
}));
