const TOKEN_TTL = 5 * 60 * 1000;
const CLEANUP_INTERVAL = 60 * 1000;

interface MfaSession {
  userId: string;
  expiresAt: number;
  consumed: boolean;
}

const store = new Map<string, MfaSession>();

let cleanupTimer: ReturnType<typeof setInterval> | null = null;

function startCleanup(): void {
  if (cleanupTimer) return;
  cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [token, session] of store.entries()) {
      if (session.expiresAt < now) {
        store.delete(token);
      }
    }
    if (store.size === 0 && cleanupTimer) {
      clearInterval(cleanupTimer);
      cleanupTimer = null;
    }
  }, CLEANUP_INTERVAL);
}

export function createMfaToken(userId: string): string {
  const token = crypto.randomUUID();
  store.set(token, {
    userId,
    expiresAt: Date.now() + TOKEN_TTL,
    consumed: false,
  });
  startCleanup();
  return token;
}

export function getMfaToken(token: string): { userId: string } | null {
  const session = store.get(token);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    store.delete(token);
    return null;
  }
  if (session.consumed) return null;
  return { userId: session.userId };
}

export function consumeMfaToken(token: string): string | null {
  const session = store.get(token);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    store.delete(token);
    return null;
  }
  if (session.consumed) return null;
  session.consumed = true;
  return session.userId;
}
