import { bytesToBase64, base64ToBytes } from "./encoding";

const STORAGE_KEY = "encryption-key";

let _encryptionKey: Uint8Array | null = null;

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function setEncryptionKey(key: Uint8Array | null): void {
  _encryptionKey = key;
  if (isBrowser()) {
    if (key) {
      sessionStorage.setItem(STORAGE_KEY, bytesToBase64(key));
    } else {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  }
}

export function getEncryptionKey(): Uint8Array | null {
  if (_encryptionKey) return _encryptionKey;

  if (isBrowser()) {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        _encryptionKey = base64ToBytes(stored);
      } catch {
        sessionStorage.removeItem(STORAGE_KEY);
      }
    }
  }

  return _encryptionKey;
}
