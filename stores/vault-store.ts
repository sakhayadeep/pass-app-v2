import { create } from "zustand";
import { encryptVault, decryptVault } from "@/src/lib/crypto";
import { csrfHeaders } from "@/src/lib/security/client-csrf";

export interface VaultEntry {
  id: string;
  name: string;
  url: string;
  username: string;
  password: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  pinned: boolean;
}

interface VaultState {
  entries: VaultEntry[];
  vaultVersion: number;
  isLoading: boolean;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  loadEntries: () => Promise<void>;
  addEntry: (
    entry: Omit<VaultEntry, "id" | "createdAt" | "updatedAt" | "pinned">
  ) => Promise<void>;
  updateEntry: (id: string, entry: Partial<VaultEntry>) => Promise<void>;
  deleteEntry: (id: string) => Promise<void>;
  togglePin: (id: string) => Promise<void>;
}

async function saveVault(
  entries: VaultEntry[],
  vaultVersion: number
): Promise<number> {
  const plaintext = JSON.stringify(entries);
  const encryptedData = await encryptVault(plaintext);

  const res = await fetch("/api/vault", {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...csrfHeaders() },
    body: JSON.stringify({ encryptedData, vaultVersion }),
  });

  if (res.status === 409) {
    throw new ConflictError();
  }

  if (!res.ok) throw new Error("Failed to save vault");

  return vaultVersion + 1;
}

class ConflictError extends Error {
  constructor() {
    super("Vault was modified by another session. Reloading...");
    this.name = "ConflictError";
  }
}

export const useVaultStore = create<VaultState>((set, get) => ({
  entries: [],
  vaultVersion: 0,
  isLoading: false,
  searchQuery: "",

  setSearchQuery: (query: string) => set({ searchQuery: query }),

  loadEntries: async () => {
    set({ isLoading: true });
    try {
      const res = await fetch("/api/vault");
      if (!res.ok) throw new Error("Failed to load vault");

      const data = await res.json();
      const encryptedData: string = data.encryptedData ?? "";
      const vaultVersion: number = data.vaultVersion ?? 0;

      if (!encryptedData) {
        set({ entries: [], vaultVersion, isLoading: false });
        return;
      }

      const decrypted = await decryptVault(encryptedData);
      const entries: VaultEntry[] = JSON.parse(decrypted);
      set({ entries, vaultVersion, isLoading: false });
    } catch {
      set({ isLoading: false });
    }
  },

  addEntry: async (entry) => {
    const now = new Date().toISOString();
    const newEntry: VaultEntry = {
      ...entry,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
      pinned: false,
    };

    const newEntries = [...get().entries, newEntry];

    try {
      const nextVersion = await saveVault(newEntries, get().vaultVersion);
      set({ entries: newEntries, vaultVersion: nextVersion });
    } catch (err) {
      if (err instanceof ConflictError) {
        await get().loadEntries();
      }
      throw err;
    }
  },

  updateEntry: async (id, entry) => {
    const newEntries = get().entries.map((e) =>
      e.id === id
        ? { ...e, ...entry, updatedAt: new Date().toISOString() }
        : e
    );

    try {
      const nextVersion = await saveVault(newEntries, get().vaultVersion);
      set({ entries: newEntries, vaultVersion: nextVersion });
    } catch (err) {
      if (err instanceof ConflictError) {
        await get().loadEntries();
      }
      throw err;
    }
  },

  deleteEntry: async (id) => {
    const newEntries = get().entries.filter((e) => e.id !== id);

    try {
      const nextVersion = await saveVault(newEntries, get().vaultVersion);
      set({ entries: newEntries, vaultVersion: nextVersion });
    } catch (err) {
      if (err instanceof ConflictError) {
        await get().loadEntries();
      }
      throw err;
    }
  },

  togglePin: async (id) => {
    const newEntries = get().entries.map((e) =>
      e.id === id
        ? { ...e, pinned: !e.pinned, updatedAt: new Date().toISOString() }
        : e
    );

    try {
      const nextVersion = await saveVault(newEntries, get().vaultVersion);
      set({ entries: newEntries, vaultVersion: nextVersion });
    } catch (err) {
      if (err instanceof ConflictError) {
        await get().loadEntries();
      }
      throw err;
    }
  },
}));
