# Zero Knowledge Password Manager — Development Master Plan

## Project Overview

### Project Name

`pass-app`

### Goal

Build a modern, secure, zero-knowledge password manager using Next.js where:

* The server never sees plaintext passwords
* Encryption and decryption happen only on the client
* User secrets are cryptographically protected
* Sync works securely across devices

This project is NOT just a CRUD app.

This is a cryptography-heavy security product.

Every architectural decision must prioritize:

1. Security
2. Correctness
3. Simplicity
4. Auditability
5. Predictability

---

# Core Philosophy

## Zero Knowledge Principle

The backend must NEVER know:

* User master password
* Encryption keys
* Vault plaintext
* OTP seeds
* Recovery secrets

The backend may only know:

* Encrypted blobs
* Metadata
* Public identifiers
* Authentication verifier material (safe derivations only)

---

# Database Strategy

## Production Database

Use:

* MongoDB

## Local Development Storage

Use:

* File-based JSON storage
* Local encrypted storage adapter

---

# Storage Philosophy

The application must support interchangeable storage adapters.

The business logic layer must NEVER directly depend on MongoDB.

Instead:

```text id="m9k57u"
Application Logic
        │
        ▼
Storage Interface Layer
        │
 ┌──────┴──────┐
 ▼             ▼
Mongo Adapter  File Adapter
```

---

# Storage Adapter Requirements

Every storage adapter must implement the same interface.

## Required Operations

* createUser
* getUserByEmail
* saveVault
* loadVault
* updateVault
* deleteVault
* createSession
* revokeSession
* listDevices
* saveRecoveryData

---

# Local File Storage Rules

## Purpose

Local file storage exists ONLY for:

* Development
* Offline prototyping
* Debugging
* Rapid testing

## File Storage Restrictions

### NEVER

* Store plaintext vaults
* Store unencrypted credentials
* Store decrypted recovery data

### ALWAYS

* Encrypt before writing to disk
* Validate schema before persistence
* Use atomic writes
* Use versioned file formats

---

# Suggested Local Storage Structure

```text id="3uxbvm"
local-data/
│
├── users/
│   ├── user-id.json
│
├── vaults/
│   ├── vault-id.json
│
├── sessions/
│   ├── session-id.json
│
└── metadata/
```

---

# MongoDB Philosophy

MongoDB stores ONLY encrypted application data.

MongoDB must never contain:

* Plaintext passwords
* Plaintext vault entries
* Master passwords
* Raw encryption keys

---

# MongoDB Collection Design

## Suggested Collections

```text id="l95m8m"
users
vaults
devices
sessions
recovery
audit_logs
sharing
```

---

# Suggested User Document

```json id="n8cv42"
{
  "_id": "...",
  "email": "...",
  "authVerifier": "...",
  "publicKey": "...",
  "createdAt": "...",
  "updatedAt": "..."
}
```

---

# Suggested Vault Document

```json id="dxhxg9"
{
  "_id": "...",
  "userId": "...",
  "encryptedVault": "...",
  "vaultVersion": 1,
  "updatedAt": "..."
}
```

---

# Suggested Storage Architecture

```text id="mkv6ju"
src/
├── storage/
│   ├── adapters/
│   │   ├── mongodb/
│   │   └── file/
│   │
│   ├── interfaces/
│   │   └── storage.ts
│   │
│   ├── factory/
│   │   └── create-storage.ts
│   │
│   └── types/
```

---

# Storage Interface Example

```ts id="uh5cdo"
export interface StorageAdapter {
  createUser(data: CreateUserInput): Promise<User>;

  getUserByEmail(email: string): Promise<User | null>;

  saveVault(data: SaveVaultInput): Promise<void>;

  loadVault(userId: string): Promise<EncryptedVault | null>;

  createSession(data: SessionInput): Promise<void>;

  revokeSession(sessionId: string): Promise<void>;
}
```

---

# Environment-Based Adapter Selection

Use environment configuration.

## Example

```text id="h6r3im"
STORAGE_PROVIDER=file
```

OR

```text id="6m58n2"
STORAGE_PROVIDER=mongodb
```

---

# Important Architectural Rule

The application should never know WHICH database is being used.

Only the storage layer should know.

---

# ABSOLUTE RULES

## NEVER

* Never store plaintext passwords
* Never log secrets
* Never print encryption keys
* Never expose secrets in URLs
* Never store master passwords
* Never trust client input
* Never use custom cryptography
* Never invent encryption algorithms
* Never disable security checks
* Never hardcode secrets
* Never use localStorage for sensitive vault data
* Never skip validation
* Never silently swallow cryptographic errors
* Never auto-fill without user consent
* Never keep decrypted vault in memory longer than necessary
* Never run the program yourself
* Never execute `npm run dev`
* Never execute `pnpm dev`
* Never execute `next dev`
* Never start local servers
* Never run migrations
* Never seed databases
* Never execute tests unless explicitly instructed by the owner

The owner will run everything manually.

---

# ALWAYS

* Use audited crypto libraries only
* Prefer Web Crypto API
* Use TypeScript strictly
* Encrypt before network transmission
* Validate all schemas
* Keep modules isolated
* Write deterministic code
* Write defensive code
* Use secure defaults
* Handle cryptographic failures explicitly
* Minimize attack surface
* Assume compromise is possible
* Use memory-safe patterns where possible
* Use readonly types where appropriate
* Use async cryptographic operations

---

# Recommended Tech Stack

## Frontend

* Next.js (App Router)
* React
* TypeScript
* Tailwind CSS
* shadcn/ui
* Zustand or Jotai
* React Hook Form
* Zod

---

## Backend

* Next.js Route Handlers
* MongoDB
* Mongoose or MongoDB Native Driver
* Redis (optional)
* WebAuthn support

---

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

---

## Cryptography

Use ONLY established standards.

### Required Algorithms

| Purpose              | Recommended             |
| -------------------- | ----------------------- |
| Key Derivation       | Argon2id                |
| Symmetric Encryption | AES-256-GCM             |
| Key Wrapping         | AES-KW or HKDF strategy |
| Hashing              | SHA-256                 |
| Public Key Crypto    | X25519 or Ed25519       |
| Randomness           | crypto.getRandomValues  |

---

# Recommended Dependencies

## Core Dependencies

```bash id="u5k6l0"
next
react
react-dom
typescript
```

---

## MongoDB

```bash id="z4pt8r"
mongodb
mongoose
```

Use either:

* Native MongoDB Driver
  OR
* Mongoose

Prefer the native driver for lower abstraction and better control.

---

## File Storage Utilities

```bash id="e3e9q5"
fs-extra
```

---

## UI

```bash id="6m3g2w"
tailwindcss
shadcn-ui
lucide-react
class-variance-authority
clsx
tailwind-merge
```

---

## Forms

```bash id="1drqvb"
react-hook-form
zod
@hookform/resolvers
```

---

## State Management

```bash id="m9x4md"
zustand
```

OR

```bash id="2t7h5x"
jotai
```

---

## Authentication

```bash id="t7r6n2"
next-auth
@simplewebauthn/browser
@simplewebauthn/server
```

---

## Cryptography

```bash id="mf7x7j"
@noble/hashes
@noble/ciphers
argon2-browser
```

Prefer native Web Crypto API whenever possible.

---

# Module-Wise Development Instructions

# Storage Layer Development Instructions

## Build Order

1. Define storage interfaces
2. Define shared storage types
3. Build file adapter
4. Build MongoDB adapter
5. Build adapter factory
6. Add validation layer
7. Add encryption boundary enforcement

---

# File Adapter Rules

## Must Support

* Atomic writes
* Safe directory creation
* File locking strategy
* Schema validation
* Versioned persistence

## Must Avoid

* Large in-memory caching
* Plaintext temporary files
* Unsafe overwrite operations

---

# MongoDB Adapter Rules

## Must Support

* Connection pooling
* Retry strategies
* Timeouts
* Indexed collections
* Optimistic concurrency

## Must Avoid

* Large document bloat
* Unbounded queries
* Dynamic collection names

---

# Recommended MongoDB Indexes

## Users

```text id="pn2d3i"
email
```

---

## Sessions

```text id="6oc2rw"
userId
expiresAt
```

---

## Vaults

```text id="ahx59f"
userId
updatedAt
```

---

# Local Development Philosophy

Local storage mode should mimic production behavior as closely as possible.

Meaning:

* Encryption must still happen
* Validation must still happen
* Session rules must still happen

Only the persistence layer changes.

---

# Production Philosophy

Production mode must assume:

* Database compromise is possible
* Network interception is possible
* Session theft attempts are possible
* Timing attacks are possible

Design defensively.

---

# Final Reminder

This project is security software.

Security software must be:

* Predictable
* Auditable
* Minimal
* Explicit
* Defensive

If unsure:

* Choose simplicity
* Choose safety
* Choose explicitness
* Choose standard cryptography
* Choose maintainability

Never prioritize convenience over security.

---
Refer @REFERENCE.md before starting development
---

## Development strategy

* Always create a todo list before starting to work on any issue. Breakdown complex tasks into smaller easy to manage tasks.

---

And again:

DO NOT RUN THE APPLICATION.
