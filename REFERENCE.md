# pass-app — Development Progress

## Project Overview

Zero-knowledge password manager built with Next.js (App Router). Encryption/decryption happens exclusively on the client. Server never sees plaintext passwords, vault entries, or encryption keys.

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16.2 (App Router) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS 4 |
| UI Library | shadcn/ui + @base-ui/react |
| State | Zustand 5 |
| Forms | React Hook Form + Zod 4 |
| Storage (dev) | AES-256-GCM encrypted JSON files |
| Storage (prod) | MongoDB 7 (native driver) |
| Crypto | Web Crypto API, `@noble/hashes` (Argon2id, HKDF-SHA256) |
| MFA | otplib, qrcode |
| Icons | lucide-react |

---

## Folder Structure

```
├── app/
│   ├── layout.tsx                          # Root server layout (fonts, anti-flicker script)
│   ├── client-layout.tsx                   # Client boundary (session check, redirects, Nav, AutoLogout, CookieConsentBanner)
│   ├── globals.css                         # Tailwind + CSS custom properties (light/dark)
│   ├── favicon.ico
│   ├── page.tsx                            # Login page (email, master password, MFA challenge)
│   ├── register/
│   │   └── page.tsx                        # Registration form
│   ├── vault/
│   │   ├── page.tsx                        # Dashboard (stats, search, cards, pin, delete, duplicates)
│   │   ├── new/
│   │   │   └── page.tsx                    # Add entry form
│   │   └── [id]/
│   │       ├── page.tsx                    # Entry detail view
│   │       └── edit/
│   │           └── page.tsx                # Edit entry form
│   ├── settings/
│   │   └── page.tsx                        # Change password, MFA setup/verify/disable, backup codes, security info
│   └── api/
│       ├── auth/
│       │   ├── register/route.ts           # POST — create user + session
│       │   ├── login/route.ts              # POST — verify auth verifier
│       │   ├── logout/route.ts             # POST — revoke session
│       │   ├── session/route.ts            # GET — check session validity
│       │   ├── salt/route.ts               # POST — return user's salt for key derivation
│       │   ├── change-password/route.ts    # POST — re-encrypt vault + update credentials
│       │   └── mfa/
│       │       ├── setup/route.ts          # POST — generate TOTP secret + URI
│       │       ├── enable/route.ts         # POST — verify code, store MFA data + backup codes
│       │       ├── disable/route.ts        # POST — remove MFA with TOTP verification
│       │       ├── verify/route.ts         # POST — complete MFA challenge, issue session
│       │       ├── status/route.ts         # GET — check if MFA is enabled
│       │       └── backup/route.ts         # POST — MFA challenge via backup code
│       └── vault/
│           ├── helpers.ts                  # getUserIdFromSession re-export
│           ├── route.ts                    # GET — load vault, PUT — save vault (concurrency check)
│           └── [id]/route.ts               # PUT — update vault, DELETE — delete vault
│
├── public/
│   ├── file.svg
│   ├── globe.svg
│   ├── next.svg
│   ├── vercel.svg
│   └── window.svg
│
├── components/
│   ├── nav.tsx                             # Sticky nav (logo, New/Vault/Settings, theme toggle, logout)
│   ├── auto-logout.tsx                     # 5-min inactivity timer + countdown badge
│   ├── cookie-consent-banner.tsx           # Cookie consent banner (accept all / reject non-essential)
│   ├── theme-toggle.tsx                    # System / Dark / Light cycle
│   ├── password-input.tsx                  # Input with show/hide toggle
│   ├── password-generator.tsx              # Dialog (length, char types, strength bar, copy/use)
│   ├── favicon.tsx                         # Google favicon service via next/image
│   └── ui/                                 # shadcn/ui primitives
│       ├── button.tsx
│       ├── card.tsx
│       ├── dialog.tsx
│       ├── dropdown-menu.tsx
│       ├── input.tsx
│       ├── label.tsx
│       ├── separator.tsx
│       ├── skeleton.tsx
│       ├── textarea.tsx
│       └── tooltip.tsx
│
├── hooks/
│   └── use-theme.ts                        # 3-mode system/dark/light with reactive listener
│
├── stores/
│   ├── auth-store.ts                       # Auth state, login/logout/register, checkSession, changePassword
│   ├── vault-store.ts                      # Vault entries CRUD, loadEntries, addEntry, updateEntry, deleteEntry, togglePin, conflict handling
│   └── mfa-store.ts                        # MFA setup/enable/disable state
│
├── lib/
│   └── utils.ts                            # cn() class merge, normalizeUrl()
│
├── src/
│   ├── lib/
│   │   ├── crypto/
│   │   │   ├── index.ts                    # Barrel — re-exports everything
│   │   │   ├── key-derivation.ts           # Argon2id + HKDF-SHA256 → authVerifier + encryptionKey
│   │   │   ├── encryption.ts               # AES-256-GCM encrypt/decrypt (Web Crypto API)
│   │   │   ├── keystore.ts                 # sessionStorage-backed encryption key cache
│   │   │   ├── encoding.ts                 # bytesToBase64, base64ToBytes, bytesToHex
│   │   │   ├── generate-password.ts        # Random password generator + strength scorer
│   │   │   └── mfa.ts                      # TOTP secret, backup codes, hashing
│   │   ├── auth/
│   │   │   ├── session.ts                  # getUserIdFromSession cookie reader
│   │   │   └── mfa-token-store.ts          # In-memory TTL store for MFA challenge tokens
│   │   ├── security/
│   │   │   ├── csrf.ts                     # Server: generateToken, requireCsrf, timingSafeEqual
│   │   │   ├── client-csrf.ts              # Client: read csrf_token cookie, return header
│   │   │   ├── rate-limiter.ts             # In-memory sliding window (10/60s)
│   │   │   └── logger.ts                   # Production-safe sanitized logging
│   │   └── validation/
│   │       └── schemas.ts                  # Zod schemas for all storage operations
│   │
│   ├── storage/
│   │   ├── interfaces/
│   │   │   └── storage.ts                  # StorageAdapter interface (18 methods)
│   │   ├── types/
│   │   │   └── index.ts                    # User, Session, Vault, Device, MfaData, RecoveryData, etc.
│   │   ├── factory/
│   │   │   └── create-storage.ts           # Env-based adapter selector
│   │   └── adapters/
│   │       ├── file/
│   │       │   ├── index.ts                # Assembles file adapter
│   │       │   ├── filesystem.ts           # AES-256-GCM encrypted read/write with atomic writes
│   │       │   ├── users.ts                # CRUD local-data/users/
│   │       │   ├── vaults.ts               # CRUD local-data/vaults/
│   │       │   ├── sessions.ts             # CRUD local-data/sessions/
│   │       │   ├── mfa.ts                  # CRUD local-data/mfa/
│   │       │   └── recovery.ts             # CRUD local-data/recovery/
│   │       └── mongodb/
│   │           ├── index.ts                # Assembles MongoDB adapter
│   │           ├── client.ts               # MongoClient with connection pooling, index creation
│   │           ├── users.ts                # CRUD users collection
│   │           ├── vaults.ts               # CRUD vaults collection
│   │           ├── sessions.ts             # CRUD sessions collection (TTL index on expiresAt)
│   │           ├── mfa.ts                  # CRUD mfa collection
│   │           └── recovery.ts             # CRUD recovery collection
│   │
│   ├── types/
│   │   ├── auth.ts                         # User, Session interfaces
│   │   ├── vault.ts                        # VaultEntry interface
│   │   └── index.ts                        # Barrel
│   └── config/
│
├── proxy.ts                                # Middleware — CSP headers, auth redirect, security headers
├── next.config.ts                          # remotePatterns for Google favicons
├── postcss.config.mjs
├── eslint.config.mjs
├── tsconfig.json
├── components.json                         # shadcn/ui configuration
└── local-data/                             # Encrypted JSON storage (dev mode, gitignored)
    ├── users/
    ├── vaults/
    ├── sessions/
    ├── mfa/
    ├── recovery/
    └── .encryption-key                     # Auto-generated 32-byte hex key
```

---

## Important Files Reference

| File | Purpose |
|---|---|
| `stores/auth-store.ts` | Auth state, login/logout/register actions, session check, changePassword with vault re-encryption |
| `stores/vault-store.ts` | Vault entries CRUD, loadEntries, addEntry, updateEntry, deleteEntry, togglePin, conflict handling |
| `stores/mfa-store.ts` | MFA setup, enable, disable state |
| `lib/crypto/keystore.ts` | `setEncryptionKey()` / `getEncryptionKey()` — reads/writes `sessionStorage` |
| `lib/crypto/key-derivation.ts` | Argon2id + HKDF-SHA256 key derivation from master password + salt |
| `lib/crypto/encryption.ts` | AES-256-GCM encrypt/decrypt (Web Crypto API) |
| `lib/crypto/encoding.ts` | bytesToBase64, base64ToBytes, bytesToHex |
| `lib/crypto/generate-password.ts` | Password generator + `passwordStrength()` scoring function |
| `lib/crypto/mfa.ts` | TOTP secret generation, backup codes, hashing |
| `components/auto-logout.tsx` | 5-min inactivity timer, tab-close detection, countdown badge |
| `components/cookie-consent-banner.tsx` | Fixed-bottom consent banner with "Accept all" / "Reject non-essential" options; re-prompted when theme toggle is blocked |
| `components/favicon.tsx` | Reusable Favicon — fetches site favicons via Google's service, uses `<Image />`, fallback on error |
| `components/password-generator.tsx` | Password generator dialog (length, char types, strength bar, copy/use) |
| `components/ui/tooltip.tsx` | `@base-ui/react/tooltip` wrapper — `side` + `sideOffset` on Positioner, `z-[100]` (above dialogs/overlays) |
| `proxy.ts` | Middleware — CSP headers, auth redirect for protected routes, security headers |
| `next.config.ts` | Remote patterns for external images (`www.google.com/s2/favicons`) |
| `hooks/use-theme.ts` | 3-mode theme with reactive system preference listener; blocks theme changes when cookie consent is "necessary-only", forces system theme |
| `lib/security/csrf.ts` | Server-side CSRF token generation and validation with timing-safe compare |
| `lib/security/client-csrf.ts` | Client-side CSRF header helper from cookie |
| `lib/security/rate-limiter.ts` | In-memory sliding window rate limiter (10 req/60s) |
| `lib/validation/schemas.ts` | Zod schemas for storage operations and form/API validation |
| `src/storage/adapters/file/filesystem.ts` | AES-256-GCM encrypted file I/O with atomic writes |
| `src/storage/adapters/mongodb/client.ts` | MongoClient setup, connection pooling, index creation |

---

## Build / Test Commands

```bash
npm run dev       # Start development server with hot reload
npm run build     # Full Next.js build (Turbopack + TypeScript)
npm run start     # Serve the production build
npm run lint      # ESLint — checks code quality and React hooks rules
```

---

## Vault Dashboard Features

| Feature | Detail |
|---|---|
| **Stats cards** | Total, Weak (strength ≤ 2), Duplicates (passwords shared across entries), No URL — each clickable to filter |
| **Filter by stats** | Click a stat card to toggle filtering; search works within active filter |
| **Duplicate grouping** | When "Duplicates" filter is active, entries are grouped by shared password with a header showing count |
| **Search** | Filters by name, URL, and username |
| **Favicons** | Site favicons displayed next to entry names (Google favicon service via `<Image />`, `remotePatterns` in `next.config.ts`) |
| **Entry cards** | Show username, color-coded password strength bar, and relative "Updated X ago" timestamp |
| **Entry detail** | Full entry view with copy buttons, show/hide password, created/updated timestamps |
| **Pin/Delete** | Pin entries to top; delete with confirmation dialog |

---

## Key Architectural Details

| Detail | Implementation |
|---|---|
| **Key derivation** | Argon2id (t=3, m=65536, p=1, dkLen=32) → HKDF-SHA256 with info strings "auth-verifier" / "encryption-key" |
| **Vault encryption** | AES-256-GCM via Web Crypto API — 12-byte random nonce, auth tag appended |
| **File storage encryption** | AES-256-GCM via Node.js crypto — 16-byte IV, atomic write pattern (.tmp → overwrite) |
| **Encryption key storage** | In-memory reference mirrored to `sessionStorage` (base64), never `localStorage`, never transmitted |
| **Auth** | Timing-safe comparison (`crypto.timingSafeEqual`) of hex auth verifiers |
| **CSRF** | Double-submit cookie pattern — 32-byte hex token, validated on all state-changing requests |
| **Rate limiting** | In-memory sliding window — 10 requests per 60 seconds per (IP + endpoint) key |
| **Sessions** | httpOnly cookies, UUID tokens, expiry checked on every read, TTL index in MongoDB |
| **MFA tokens** | In-memory `Map<string, MfaSession>` with 5-minute TTL, single-use consumption, periodic cleanup |
| **Concurrency** | Optimistic locking via `vaultVersion` counter — 409 Conflict triggers client reload |
| **Storage adapter selection** | Dynamic `import()` based on `STORAGE_PROVIDER` env var, both adapters implement full 18-method interface |
| **Cookie consent** | Fixed-bottom banner with "Accept all" / "Reject non-essential"; rejecting forces theme to system and blocks future theme writes to localStorage until consent is upgraded |
| **Logging** | Wrapped in `safeLog`/`safeError` — production mode sanitizes all output |

---

## Accessibility

| Detail | Implementation |
|---|---|
| **Tooltips** | `@base-ui/react/tooltip` wrapper in `components/ui/tooltip.tsx`, `z-[100]` stacks above dialogs. Used on all icon-only controls (nav, theme toggle, auto-logout timer, password show/hide, copy/delete/pin buttons, stat cards) |
| **Skip to content** | First focusable element in `<body>` (`app/layout.tsx`); `id="main-content"` on `<main>` (`app/client-layout.tsx`) |
| **Form labeling** | `aria-label` on every `<form>` (Sign in, MFA verification, Create account, Add/Edit entry, Change master password) |
| **Errors** | `role="alert"` on all error message blocks |
| **Loading states** | `role="status"` + `aria-label` on all spinners |
| **Keyboard** | Stat cards: `role="button"` + `tabIndex={0}` + `onKeyDown` (Enter/Space). Password show/hide: tab-indexable (`tabIndex={-1}` removed) |
| **ARIA** | `aria-pressed` on password generator toggles. `aria-label` on all icon-only buttons (logout, copy, show/hide, external links). `aria-hidden` on decorative digits. Dynamic `aria-label` on auto-logout timer |
| **Dialog focus** | Delete confirmation dialog sets `initialFocus` to popup container so VoiceOver reads `aria-labelledby` + `aria-describedby` instead of just the Delete button |
| **Landmarks** | Cookie consent banner: `role="dialog" aria-label`. Search: `<label className="sr-only">`. Skip-to-content link |

---

## Environment

```
Node: 20+
Package manager: npm
Platform: macOS / Windows
Git: yes
```
