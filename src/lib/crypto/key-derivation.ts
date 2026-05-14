import { argon2idAsync } from "@noble/hashes/argon2.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";

export async function deriveKeys(
  masterPassword: string,
  salt: Uint8Array
): Promise<{ authVerifier: string; encryptionKey: Uint8Array }> {
  if (!masterPassword) throw new Error("Master password is required");
  if (!salt || salt.length === 0) throw new Error("Salt is required");

  const masterKey = await argon2idAsync(masterPassword, salt, {
    t: 3,
    m: 65536,
    p: 1,
    dkLen: 32,
  });

  const authVerifierBytes = hkdf(
    sha256,
    masterKey,
    salt,
    new TextEncoder().encode("auth-verifier"),
    32
  );
  const encryptionKey = hkdf(
    sha256,
    masterKey,
    salt,
    new TextEncoder().encode("encryption-key"),
    32
  );

  return {
    authVerifier: bytesToHex(authVerifierBytes),
    encryptionKey,
  };
}
