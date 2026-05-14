# pass-app

**A zero-knowledge password manager.** Encryption and decryption happen entirely on your device. The server never sees your master password, vault entries, or encryption keys.

---

## Features

| Feature | Implementation |
|---|---|
| **Zero-knowledge auth** | Argon2id + HKDF-SHA256 key derivation on the client; only a verifier hash reaches the server |
| **AES-256-GCM vault encryption** | Web Crypto API — encrypt/decrypt exclusively in the browser |
| **Session-based auth** | httpOnly cookies, auto-logout after 5 minutes of inactivity, tab-close detection |
| **CSRF protection** | Double-submit cookie pattern with timing-safe comparison |
| **Rate limiting** | In-memory sliding window (10 requests per 60s per key) on auth endpoints |
| **Password generator** | Configurable length (4–128), character types, exclude ambiguous, strength scoring (0–8) |
| **Two-factor auth (TOTP)** | QR code setup, verify-and-enable, backup codes (8 x XXXX-XXXXX), disable with code |
| **Master password change** | Re-encrypts entire vault with new key, validates old password, supports MFA challenge |
| **Vault dashboard** | Stats cards (total, weak, duplicates, no URL), search by name/URL/username, duplicate grouping |
| **Entry management** | Add, view (with copy buttons), edit, delete, pin to top |
| **Site favicons** | Google favicon service via `next/image` with `remotePatterns` config |
| **Theme support** | System / dark / light — reactive to `prefers-color-scheme` |
| **Storage backends** | Encrypted file-based JSON (dev) or MongoDB (production) — interchangeable via env var |

---

## Security Architecture

### Zero-Knowledge Principle

The backend **never** knows:

- Your master password
- Encryption keys
- Vault plaintext
- OTP seeds
- Recovery secrets

The backend may only know encrypted blobs, public identifiers, and authentication verifier material.

### Key Derivation Flow (Client-Side)

```
Master Password
       │
       ▼
   Argon2id (t=3, m=65536, p=1, dkLen=32)
       │
       ▼
   HKDF-SHA256 ──┬──► authVerifier (hex) ──► sent to server
                  │
                  └──► encryptionKey (raw) ──► sessionStorage (never sent)
```

The encryption key lives only in `sessionStorage` and in-memory. It is never persisted to `localStorage` or transmitted over the network.

### Encryption-at-Rest

- **Vault entries**: AES-256-GCM via Web Crypto API (12-byte nonce, auth tag appended)
- **File storage (dev mode)**: AES-256-GCM via Node.js `crypto` module (16-byte IV, atomic writes)
- **MongoDB (production)**: Only encrypted blobs are stored; the database never holds plaintext

### Concurrency Control

Vault writes use optimistic concurrency with a `vaultVersion` counter. On a 409 Conflict, the client reloads the vault and the user retries the operation.

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16.2 (App Router) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS 4 |
| UI | shadcn/ui + @base-ui/react + lucide-react |
| State | Zustand 5 |
| Forms | React Hook Form + Zod 4 |
| Cryptography | Web Crypto API, @noble/hashes (Argon2id, HKDF-SHA256) |
| MFA | otplib, qrcode |
| Storage (dev) | AES-256-GCM encrypted JSON files |
| Storage (prod) | MongoDB 7 (native driver) |

---

## Project Structure

```
├── app/
│   ├── layout.tsx                          # Root server layout (fonts, anti-flicker script)
│   ├── client-layout.tsx                   # Client boundary (session check, redirects, Nav, AutoLogout)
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
│   │           └── page.tsx               # Edit entry form
│   ├── settings/
│   │   └── page.tsx                        # Change password, MFA setup, security info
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
│       └── textarea.tsx
│
├── hooks/
│   └── use-theme.ts                        # useSyncExternalStore — reactive system/media listener
│
├── stores/
│   ├── auth-store.ts                       # Zustand — login, register, logout, checkSession, changePassword
│   ├── vault-store.ts                      # Zustand — loadEntries, addEntry, updateEntry, deleteEntry, togglePin
│   └── mfa-store.ts                        # Zustand — setup, enable, disable MFA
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
│   │   │   └── create-storage.ts           # Dynamic import based on STORAGE_PROVIDER env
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

## Getting Started

### Prerequisites

- **Node.js** 20+ and **npm**

### Quick Start

```bash
# Clone the repository
git clone https://github.com/your-org/pass-app.git
cd pass-app

# Install dependencies
npm install

# Set up environment (defaults to file-based storage — no database needed)
cp .env.example .env

# Build the application
npm run build

# Start the production server
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

For development with hot reload, use `npm run dev` instead.

---

### File Storage Mode (Default — No Database Required)

Out of the box, the app stores encrypted JSON files in `local-data/`. All data is encrypted with AES-256-GCM using an auto-generated key. No separate database setup is needed — ideal for evaluation and local development.

### MongoDB Mode (Production / Cross-Device Sync)

Edit `.env`:

```
STORAGE_PROVIDER=mongodb
MONGODB_URI=mongodb://localhost:27017
MONGODB_DB_NAME=pass-app
```

The MongoDB adapter creates indexes automatically on startup (unique email index, TTL index on sessions).

---

## Environment Variables

See [.env.example](.env.example) for full documentation.

| Variable | Default | Description |
|---|---|---|
| `STORAGE_PROVIDER` | `file` | `file` (encrypted JSON) or `mongodb` |
| `MONGODB_URI` | — | Connection string (required if `STORAGE_PROVIDER=mongodb`) |
| `MONGODB_DB_NAME` | `pass-app` | Database name |
| `FILE_STORAGE_ENCRYPTION_KEY` | auto-generated | 32-byte hex key for AES-256-GCM file encryption |

---

## Development Commands

```bash
npm run dev       # Start development server with hot reload
npm run build     # Full Next.js build (Turbopack + TypeScript)
npm run start     # Serve the production build
npm run lint      # ESLint — checks code quality and React hooks rules
```

---

## Storage Architecture

The application never knows which database is in use. Business logic speaks only to the `StorageAdapter` interface:

```
Application Logic
        │
        ▼
StorageAdapter Interface (18 methods)
        │
  ┌─────┴─────┐
  ▼           ▼
File        MongoDB
Adapter     Adapter
```

Both adapters implement the same contract: `createUser`, `getUserByEmail`, `getUserById`, `updateUser`, `saveVault`, `loadVault`, `updateVault`, `deleteVault`, `createSession`, `getSession`, `revokeSession`, `listDevices`, `saveRecoveryData`, `getRecoveryData`, `getMfaData`, `setMfaData`, `clearMfaData`.

Selection is environment-driven via `STORAGE_PROVIDER` — the factory dynamically imports the correct adapter module.

---

## Security Measures

| Measure | Implementation |
|---|---|
| **Key derivation** | Argon2id (t=3, m=65536, p=1) → HKDF-SHA256 — two independent 32-byte keys |
| **Vault encryption** | AES-256-GCM — 12-byte random nonce per encryption |
| **File storage encryption** | AES-256-GCM — 16-byte IV, atomic write pattern (.tmp → overwrite) |
| **Encryption key storage** | `sessionStorage` + in-memory only; never `localStorage`, never transmitted |
| **Authentication** | Timing-safe comparison (`crypto.timingSafeEqual`) of verifier hashes |
| **CSRF** | Double-submit cookie pattern — 32-byte hex token, validated server-side |
| **Rate limiting** | In-memory sliding window — 10 requests per 60 seconds per endpoint |
| **Session management** | httpOnly cookies, expiry checked on every read, auto-revocation on logout |
| **MFA tokens** | In-memory store with 5-minute TTL, single-use consumption |
| **Concurrency** | Optimistic locking via `vaultVersion` — 409 Conflict triggers client reload |
| **Logging** | Sanitized in production — error messages only, no secrets |
| **Input validation** | Zod schemas on every storage operation — both file and MongoDB adapters |
| **Middleware** | CSP headers, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` |

---

## License

MIT
