import { getEncryptionKey } from "./keystore";
import { bytesToBase64, base64ToBytes } from "./encoding";

const ALGORITHM = "AES-GCM";
const NONCE_LENGTH = 12;

async function keyBytesToCryptoKey(keyBytes: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", keyBytes as BufferSource, ALGORITHM, false, [
    "encrypt",
    "decrypt",
  ]);
}

export async function encryptVault(
  plaintext: string
): Promise<string> {
  const keyBytes = getEncryptionKey();
  if (!keyBytes) throw new Error("Encryption key not available");

  const cryptoKey = await keyBytesToCryptoKey(keyBytes);
  const nonce = crypto.getRandomValues(new Uint8Array(NONCE_LENGTH));

  const encoded = new TextEncoder().encode(plaintext);
  const encrypted = await crypto.subtle.encrypt(
    { name: ALGORITHM, iv: nonce },
    cryptoKey,
    encoded
  );

  const combined = new Uint8Array(NONCE_LENGTH + encrypted.byteLength);
  combined.set(nonce);
  combined.set(new Uint8Array(encrypted), NONCE_LENGTH);

  return bytesToBase64(combined);
}

export async function decryptVault(
  encryptedData: string
): Promise<string> {
  if (!encryptedData) return "";

  const keyBytes = getEncryptionKey();
  if (!keyBytes) throw new Error("Encryption key not available");

  const cryptoKey = await keyBytesToCryptoKey(keyBytes);
  const combined = base64ToBytes(encryptedData);

  if (combined.length < NONCE_LENGTH + 1) {
    throw new Error("Invalid encrypted data");
  }

  const nonce = combined.slice(0, NONCE_LENGTH);
  const ciphertext = combined.slice(NONCE_LENGTH);

  const decrypted = await crypto.subtle.decrypt(
    { name: ALGORITHM, iv: nonce },
    cryptoKey,
    ciphertext
  );

  return new TextDecoder().decode(decrypted);
}
