import { createHash, randomBytes } from "node:crypto";

export function generateTotpSecret(): string {
  const key = randomBytes(20);
  return base32Encode(key);
}

export function totpUri(secret: string, email: string, issuer = "PassApp"): string {
  const encodedSecret = encodeURIComponent(secret);
  const encodedEmail = encodeURIComponent(email);
  const encodedIssuer = encodeURIComponent(issuer);
  return `otpauth://totp/${encodedIssuer}:${encodedEmail}?secret=${encodedSecret}&issuer=${encodedIssuer}&algorithm=SHA1&digits=6&period=30`;
}

const BACKUP_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateBackupCodes(count = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const part1 = randomBytes(3)
      .reduce((acc, b) => acc + BACKUP_CODE_CHARS[b % BACKUP_CODE_CHARS.length], "");
    const part2 = randomBytes(5)
      .reduce((acc, b) => acc + BACKUP_CODE_CHARS[b % BACKUP_CODE_CHARS.length], "");
    codes.push(`${part1}-${part2}`);
  }
  return codes;
}

export function hashBackupCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

function base32Encode(buf: Buffer): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  let output = "";
  for (let i = 0; i < buf.length; i++) {
    value = (value << 8) | buf[i];
    bits += 8;
    while (bits >= 5) {
      output += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += alphabet[(value << (5 - bits)) & 31];
  }
  const pad = 8 - (output.length % 8 || 8);
  if (pad < 8) output += "=".repeat(pad);
  return output;
}
