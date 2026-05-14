const UPPERCASE = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const LOWERCASE = "abcdefghijklmnopqrstuvwxyz";
const DIGITS = "0123456789";
const SYMBOLS = "!@#$%^&*()_-+=<>?/{}~|";
const AMBIGUOUS = "0OIl1";

export interface PasswordOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

const DEFAULTS: PasswordOptions = {
  length: 24,
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: true,
  excludeAmbiguous: true,
};

function uniformIndex(max: number): number {
  const limit = 256 - (256 % max);
  const bytes = new Uint8Array(1);
  let index: number;
  do {
    crypto.getRandomValues(bytes);
    index = bytes[0];
  } while (index >= limit);
  return index % max;
}

function pickCharacter(chars: string): string {
  return chars[uniformIndex(chars.length)];
}

function shuffleArray(arr: string[]): string[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = uniformIndex(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function generatePassword(options: Partial<PasswordOptions> = {}): string {
  const opts = { ...DEFAULTS, ...options };

  let chars = "";
  if (opts.uppercase) chars += UPPERCASE;
  if (opts.lowercase) chars += LOWERCASE;
  if (opts.numbers) chars += DIGITS;
  if (opts.symbols) chars += SYMBOLS;

  if (opts.excludeAmbiguous) {
    for (const ch of AMBIGUOUS) {
      chars = chars.replaceAll(ch, "");
    }
  }

  if (!chars) chars = LOWERCASE;

  const password: string[] = [];
  for (let i = 0; i < opts.length; i++) {
    password.push(pickCharacter(chars));
  }

  return shuffleArray(password).join("");
}

export function passwordStrength(password: string): { label: string; score: number; color: string } {
  let score = 0;

  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (password.length >= 20) score += 1;

  if (/[a-z]/.test(password)) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^a-zA-Z0-9]/.test(password)) score += 1;

  const hasAlpha = /[a-zA-Z]/.test(password);
  const hasNum = /[0-9]/.test(password);
  const hasSym = /[^a-zA-Z0-9]/.test(password);
  if ((hasAlpha && hasNum) || (hasAlpha && hasSym) || (hasNum && hasSym)) score += 1;
  if (hasAlpha && hasNum && hasSym) score += 1;

  if (score <= 2) return { label: "Weak", score: 0.25, color: "bg-red-500" };
  if (score <= 4) return { label: "Fair", score: 0.5, color: "bg-yellow-500" };
  if (score <= 6) return { label: "Strong", score: 0.75, color: "bg-blue-500" };
  return { label: "Very Strong", score: 1, color: "bg-green-500" };
}
