# Capacitor Mobile App — Implementation Plan

## Status: Ready to start (next development session)

---

## Overview

Add native iOS and Android support to the existing `pass-app` Next.js codebase using Capacitor, without breaking the existing web deployment.

## Architecture

```
Capacitor Mobile App (device)            Your Server (untouched)
┌─────────────────────────────┐          ┌──────────────────────────┐
│  WebView loads Next.js      │          │  Next.js (Server Mode)   │
│  static build from device   │───HTTPS──│  │                       │
│                             │          │  ├── API routes          │
│  sessionStorage + Secure    │          │  ├── Middleware          │
│  Storage (Keychain/Keystore)│          │  ├── Storage adapters    │
│                             │          │  └── MongoDB             │
│  Biometrics (FaceID/Touch)  │          └──────────────────────────┘
└─────────────────────────────┘
```

### Key Design Decision: Token-Based Auth for Mobile

The existing web app uses **httpOnly cookies** for auth — sent automatically by the browser, read server-side via `next/headers`. This **does not work** when the mobile app makes cross-origin requests (WebView loads from `file://` or `capacitor://`, API is on `https://yourdomain.com`).

**Solution:** Add Bearer token auth alongside cookies. The server accepts both. The mobile app stores the token in Capacitor Secure Storage (Keychain/Keystore).

### Auth Flow Comparison

```
Web:
  Browser ──POST /api/auth/login──→ Server
  Browser ←──set-cookie: session_token─── Server
  Browser ──GET /api/vault (cookie auto-sent)──→ Server

Mobile:
  App ──POST https://yourdomain.com/api/auth/login──→ Server
  App ←──{ ..., sessionToken }─── Server
  App stores token in Capacitor Secure Storage (Keychain)
  App ──GET /api/vault (Authorization: Bearer <token>)──→ Server
```

---

## Full Todo List

### Phase 0: Prerequisites & Project Setup

- [ ] **0.1 — Install system dependencies**
  - [ ] Xcode (latest stable, via Mac App Store) — needed for iOS builds
  - [ ] Xcode Command Line Tools: `xcode-select --install`
  - [ ] Android Studio (latest stable) — needed for Android builds
  - [ ] Android SDK (API 34+), set `ANDROID_HOME` env var
  - [ ] JDK 17+ (`brew install openjdk@17`)
  - [ ] CocoaPods: `sudo gem install cocoapods`

- [ ] **0.2 — Install npm packages**

  ```bash
  npm install @capacitor/core
  npm install -D @capacitor/cli
  npm install -D @capacitor/android
  npm install -D @capacitor/ios
  ```

- [ ] **0.3 — Verify existing build works**

  ```bash
  npm run build
  npm run lint
  ```

---

### Phase 1: Initialize Capacitor in Same Repo

- [ ] **1.1 — Run cap init**

  ```bash
  npx cap init pass-app com.passapp.mobile
  ```

  Creates `capacitor.config.ts` at repo root.

- [ ] **1.2 — Configure `capacitor.config.ts`**

  ```ts
  import type { CapacitorConfig } from "@capacitor/cli";

  const config: CapacitorConfig = {
    appId: "com.passapp.mobile",
    appName: "PassApp",
    webDir: ".next",
    server: {
      androidScheme: "https",
    },
    plugins: {
      SplashScreen: {
        launchShowDuration: 2000,
        backgroundColor: "#ffffff",
      },
    },
  };

  export default config;
  ```

  `androidScheme: "https"` ensures Android WebView treats all requests as HTTPS.

- [ ] **1.3 — Build web app & copy to Capacitor**

  ```bash
  npm run build
  npx cap copy
  npx cap sync
  ```

- [ ] **1.4 — Add native platforms**

  ```bash
  npx cap add android
  npx cap add ios
  ```

  Creates `android/` and `ios/` directories at repo root. These are standard native projects (Gradle for Android, Xcode for iOS).

- [ ] **1.5 — Update `.gitignore`**

  Append to existing `.gitignore`:

  ```
  # Capacitor native projects
  android/
  ios/
  ```

  > **Note:** Committing `android/` and `ios/` is optional. Gitignoring is fine for solo dev. Commit them if using CI/CD for mobile builds.

- [ ] **1.6 — Verify native projects open**

  ```bash
  npx cap open android   # Should launch Android Studio
  npx cap open ios       # Should launch Xcode
  ```

  Do NOT build/run yet — the app will fail because API calls go to wrong URLs.

---

### Phase 2: Server-Side Changes (Backward Compatible)

The server must accept **both** cookie-based auth (web) and token-based auth (mobile). Web users are completely unaffected.

- [ ] **2.1 — Create `src/lib/auth/extract-session.ts`**

  Utility that reads session token from either:
  1. `Authorization: Bearer <token>` header (mobile), OR
  2. `session_token` cookie via `next/headers` (web, existing behavior)

  ```ts
  import { createStorage } from "@/src/storage/factory/create-storage";

  export async function getUserIdFromRequest(
    request: Request
  ): Promise<string | null> {
    // Try Bearer token first (mobile)
    const authHeader = request.headers.get("Authorization");
    if (authHeader?.startsWith("Bearer ")) {
      const sessionToken = authHeader.slice(7);
      const storage = await createStorage();
      const session = await storage.getSession(sessionToken);
      return session?.userId ?? null;
    }

    // Fall back to cookie (web) — uses existing next/headers logic
    const { getUserIdFromSession } = await import(
      "@/src/lib/auth/session"
    );
    return getUserIdFromSession();
  }
  ```

- [ ] **2.2 — Modify `app/api/auth/login/route.ts`**

  Return the `sessionToken` in the response body so the mobile app can store it.

  **Change:** After creating the session (around line 67), modify the JSON response:

  ```ts
  return NextResponse.json({
    id: user.id,
    email: user.email,
    sessionToken,       // NEW — for mobile auth
    csrfToken,
  });
  ```

  Web clients ignore the extra field. No breakage.

- [ ] **2.3 — Modify `app/api/auth/register/route.ts`**

  Same change — return `sessionToken` in response body after session creation.

- [ ] **2.4 — Modify `app/api/auth/mfa/verify/route.ts`**

  Return `sessionToken` in the MFA completion response (after creating the session).

- [ ] **2.5 — Modify all API routes to use `getUserIdFromRequest`**

  Replace `getUserIdFromSession()` with `getUserIdFromRequest(request)` in these files:

  | File | Method(s) |
  |---|---|
  | `app/api/vault/route.ts` | GET, PUT |
  | `app/api/vault/[id]/route.ts` | PUT, DELETE |
  | `app/api/auth/logout/route.ts` | POST |
  | `app/api/auth/session/route.ts` | GET |
  | `app/api/auth/change-password/route.ts` | POST |
  | `app/api/auth/mfa/setup/route.ts` | POST |
  | `app/api/auth/mfa/enable/route.ts` | POST |
  | `app/api/auth/mfa/disable/route.ts` | POST |
  | `app/api/auth/mfa/status/route.ts` | GET |

  For each file:
  1. Import `getUserIdFromRequest` instead of `getUserIdFromSession`
  2. Pass `request` to the new function
  3. Do NOT touch the cookie-writing logic (login, register, MFA verify) — web still needs cookies.

  **`app/api/vault/helpers.ts`** currently re-exports `getUserIdFromSession`. Keep that file as-is (it's still used by the cookie path in `extract-session.ts`).

- [ ] **2.6 — Handle CSRF for mobile**

  Mobile requests from the local WebView are same-origin (origin = `capacitor://localhost` or `file://`), so CSRF is not a risk. The server currently requires CSRF for all state-changing requests (PUT, POST, DELETE).

  **Change in `src/lib/security/csrf.ts`:** Skip CSRF validation when `Authorization: Bearer` header is present (a Bearer token proves the request is authenticated and originated from the app).

  ```diff
   export async function requireCsrf(request: Request): Promise<NextResponse | null> {
  +  // Skip CSRF for Bearer-authenticated requests (mobile)
  +  if (request.headers.get("Authorization")?.startsWith("Bearer ")) {
  +    return null;
  +  }
  +
     const cookieStore = await cookies();
     const cookieToken = cookieStore.get(COOKIE_NAME)?.value;
     const headerToken = request.headers.get(HEADER_NAME) ?? undefined;
     // ... rest unchanged
   }
  ```

- [ ] **2.7 — Add CORS headers for mobile**

  The server must accept cross-origin requests from the mobile WebView.

  **Change in `proxy.ts`:** Add CORS headers. Since the matcher currently excludes `api` routes (`matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"]`), we need to include API routes.

  ```diff
   const CSP = [
     // ... unchanged
   ].join("; ");

   export function proxy(request: NextRequest) {
     const { pathname } = request.nextUrl;
  +  const isApiRoute = pathname.startsWith("/api");

     const isProtected = protectedRoutes.some(
       (route) => pathname === route || pathname.startsWith(`${route}/`)
     );

     let response: NextResponse;

  -  if (isProtected) {
  +  if (isApiRoute) {
  +    // Handle CORS preflight for mobile API requests
  +    if (request.method === "OPTIONS") {
  +      return new NextResponse(null, {
  +        status: 204,
  +        headers: {
  +          "Access-Control-Allow-Origin": "*",
  +          "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  +          "Access-Control-Allow-Headers": "Content-Type, Authorization, X-CSRF-Token",
  +          "Access-Control-Allow-Credentials": "true",
  +          "Access-Control-Max-Age": "86400",
  +        },
  +      });
  +    }
  +    response = NextResponse.next();
  +  } else if (isProtected) {
       const sessionToken = request.cookies.get("session_token")?.value;
       if (!sessionToken) {
         const url = new URL("/", request.url);
         return NextResponse.redirect(url);
       }
       response = NextResponse.next();
     } else {
       response = NextResponse.next();
     }

  +  // Add CORS headers to all API responses
  +  if (isApiRoute) {
  +    response.headers.set("Access-Control-Allow-Origin", "*");
  +    response.headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  +    response.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-CSRF-Token");
  +    response.headers.set("Access-Control-Allow-Credentials", "true");
  +  }

     response.headers.set("Content-Security-Policy", CSP);
     // ... rest unchanged
   }

  +export const config = {
  +  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
  +};
  ```

  > **Important:** Change the matcher to include `api` routes (remove `api` from the exclusion pattern). The original matcher `"/((?!api|_next/static|_next/image|favicon.ico).*)"` excluded API routes from middleware. Since we now need CORS on API routes, the matcher must include them.

  > **Security note:** `Access-Control-Allow-Origin: "*"` is fine during development. For production, restrict to your app's specific origin(s) if possible. However, since this is a zero-knowledge app (only encrypted data is transmitted), the risk is limited.

- [ ] **2.8 — Verify web still works**

  ```bash
  npm run build
  npm run lint
  ```

  Test the web app manually:
  - Login, logout
  - Vault CRUD
  - Settings page

---

### Phase 3: Client-Side Changes (Stores & Auth)

- [ ] **3.1 — Create `src/lib/api-client.ts`**

  A fetch wrapper that handles:
  1. Prepend `NEXT_PUBLIC_API_URL` to relative paths when on mobile
  2. Attach `Authorization: Bearer` token from auth storage
  3. Attach CSRF headers (for web — will be ignored by server when Bearer is present)
  4. Handle 401 responses (clear token)

  ```ts
  import { csrfHeaders } from "@/src/lib/security/client-csrf";
  import { getAuthToken, clearAuthToken } from "./mobile-auth";

  const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

  export async function apiFetch(
    path: string,
    options: RequestInit = {}
  ): Promise<Response> {
    const url = `${API_BASE}${path}`;
    const headers = new Headers(options.headers);

    // Attach auth token if available
    const token = getAuthToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    // Attach CSRF token for web
    // (server skips CSRF when Bearer token is present)
    const csrf = csrfHeaders();
    for (const [key, val] of Object.entries(csrf)) {
      headers.set(key, val);
    }

    const res = await fetch(url, { ...options, headers });

    // If 401, clear token (session expired)
    if (res.status === 401) {
      await clearAuthToken();
    }

    return res;
  }
  ```

- [ ] **3.2 — Create `src/lib/mobile-auth.ts`**

  Platform-adaptive auth token storage that works on both web (in-memory) and mobile (Capacitor Preferences with fallback to in-memory).

  Uses `@capacitor/preferences` (installed later in Phase 5; the import is dynamic so it won't fail on web).

  ```ts
  let _inMemoryToken: string | null = null;

  export function isCapacitor(): boolean {
    return typeof (window as any)?.Capacitor?.isNative !== "undefined";
  }

  export async function setAuthToken(token: string | null): Promise<void> {
    _inMemoryToken = token;
    if (token) {
      if (isCapacitor()) {
        const { Preferences } = await import("@capacitor/preferences");
        await Preferences.set({ key: "auth_token", value: token });
      }
    } else {
      if (isCapacitor()) {
        const { Preferences } = await import("@capacitor/preferences");
        await Preferences.remove({ key: "auth_token" });
      }
    }
  }

  export function getAuthToken(): string | null {
    return _inMemoryToken;
  }

  export async function loadAuthToken(): Promise<string | null> {
    if (isCapacitor()) {
      const { Preferences } = await import("@capacitor/preferences");
      const { value } = await Preferences.get({ key: "auth_token" });
      if (value) {
        _inMemoryToken = value;
      }
      return value ?? null;
    }
    return _inMemoryToken;
  }

  export async function clearAuthToken(): Promise<void> {
    _inMemoryToken = null;
    if (isCapacitor()) {
      const { Preferences } = await import("@capacitor/preferences");
      await Preferences.remove({ key: "auth_token" });
    }
  }
  ```

  > **Note on `isCapacitor()`:** On web, `(window as any).Capacitor` is undefined, so the dynamic `import("@capacitor/preferences")` is never called. The `@capacitor/preferences` package is only loaded at runtime on a real device. This means the web app never needs to bundle it.

- [ ] **3.3 — Modify `stores/auth-store.ts`**

  **3.3a — Add imports at top:**

  ```ts
  import { apiFetch } from "@/src/lib/api-client";
  import {
    setAuthToken,
    clearAuthToken,
    loadAuthToken,
  } from "@/src/lib/mobile-auth";
  ```

  **3.3b — Replace all `fetch("/api/...")` calls with `apiFetch("/api/...")`:**

  | Location | Current | New |
  |---|---|---|
  | Login — salt request (line 44) | `fetch("/api/auth/salt", ...)` | `apiFetch("/api/auth/salt", ...)` |
  | Login — login request (line 56) | `fetch("/api/auth/login", ...)` | `apiFetch("/api/auth/login", ...)` |
  | MFA verify (line 85) | `fetch("/api/auth/mfa/verify", ...)` | `apiFetch(...)` |
  | Backup code verify (line 108) | `fetch("/api/auth/mfa/backup", ...)` | `apiFetch(...)` |
  | Register salt (line 134) | `fetch("/api/auth/salt", ...)` | `apiFetch(...)` |
  | Register create (line 146) | `fetch("/api/auth/register", ...)` | `apiFetch(...)` |
  | Session check (line 167) | `fetch("/api/auth/session", ...)` | `apiFetch(...)` |
  | Logout (line 180) | `fetch("/api/auth/logout", ...)` | `apiFetch(...)` |
  | Change password salt (line 200) | `fetch("/api/auth/salt", ...)` | `apiFetch(...)` |
  | Change password (line 218) | `fetch("/api/auth/change-password", ...)` | `apiFetch(...)` |

  **3.3c — After successful login, call `setAuthToken`:**

  ```ts
  // After login completes successfully (around line 77):
  const { sessionToken } = await res.json();  // already parsing, add sessionToken
  if (sessionToken) {
    await setAuthToken(sessionToken);
  }
  ```

  **3.3d — After successful register, call `setAuthToken`:**

  ```ts
  // After register completes (around line 159):
  const { sessionToken } = await res.json();
  if (sessionToken) {
    await setAuthToken(sessionToken);
  }
  ```

  **3.3e — In `logout()`:**

  ```ts
  await clearAuthToken();  // before or after the API call
  ```

  **3.3f — In `checkSession()`:**

  ```ts
  // At the start, try to load persisted token:
  await loadAuthToken();

  // If token exists, use it for the session check
  // (apiFetch attaches it automatically)
  const res = await apiFetch("/api/auth/session");

  // On 401, clear token:
  if (res.status === 401) {
    await clearAuthToken();
  }
  ```

- [ ] **3.4 — Modify `stores/vault-store.ts`**

  **3.4a — Add import:**
  ```ts
  import { apiFetch } from "@/src/lib/api-client";
  ```

  **3.4b — Replace all `fetch("/api/...")` calls with `apiFetch("/api/...")`:**

  | Location | Current | New |
  |---|---|---|
  | `loadEntries` | `fetch("/api/vault")` | `apiFetch("/api/vault")` |
  | Save vault (PUT) | `fetch("/api/vault", { method: "PUT", ... })` | `apiFetch(...)` |
  | Update single entry (PUT) | `fetch(\`/api/vault/${id}\`, { method: "PUT", ... })` | `apiFetch(...)` |
  | Delete entry (DELETE) | `fetch(\`/api/vault/${id}\`, { method: "DELETE", ... })` | `apiFetch(...)` |

  No CSRF-related changes needed here — `apiFetch` handles CSRF headers automatically.

- [ ] **3.5 — Modify `stores/mfa-store.ts`**

  **3.5a — Add import:**
  ```ts
  import { apiFetch } from "@/src/lib/api-client";
  ```

  **3.5b — Replace all `fetch("/api/auth/mfa/...")` calls with `apiFetch(...)`:**

  | Endpoint | Change |
  |---|---|
  | `mfa/setup` | `fetch("/api/auth/mfa/setup")` → `apiFetch(...)` |
  | `mfa/enable` | `fetch("/api/auth/mfa/enable", ...)` → `apiFetch(...)` |
  | `mfa/disable` | `fetch("/api/auth/mfa/disable", ...)` → `apiFetch(...)` |
  | `mfa/status` | `fetch("/api/auth/mfa/status")` → `apiFetch(...)` |

- [ ] **3.6 — Create `src/lib/mobile-storage.ts`**

  Platform-adaptive storage for encryption keys. On mobile, uses Capacitor Preferences (upgraded to Secure Storage later in Phase 5). On web, falls through to the existing `sessionStorage`-based `keystore.ts`.

  ```ts
  import { bytesToBase64, base64ToBytes } from "@/src/lib/crypto/encoding";
  import { setEncryptionKey as setWebKey, getEncryptionKey as getWebKey } from "@/src/lib/crypto/keystore";

  let _encryptionKey: Uint8Array | null = null;

  function isCapacitor(): boolean {
    return typeof (window as any)?.Capacitor?.isNative !== "undefined";
  }

  export async function setMobileEncryptionKey(key: Uint8Array | null): Promise<void> {
    _encryptionKey = key;
    if (key) {
      if (isCapacitor()) {
        const { Preferences } = await import("@capacitor/preferences");
        await Preferences.set({ key: "encryption-key", value: bytesToBase64(key) });
      } else {
        setWebKey(key);
      }
    } else {
      if (isCapacitor()) {
        const { Preferences } = await import("@capacitor/preferences");
        await Preferences.remove({ key: "encryption-key" });
      } else {
        setWebKey(null);
      }
    }
  }

  export async function getMobileEncryptionKey(): Promise<Uint8Array | null> {
    if (_encryptionKey) return _encryptionKey;

    if (isCapacitor()) {
      const { Preferences } = await import("@capacitor/preferences");
      const { value } = await Preferences.get({ key: "encryption-key" });
      if (value) {
        try {
          _encryptionKey = base64ToBytes(value);
        } catch {
          await Preferences.remove({ key: "encryption-key" });
        }
      }
    } else {
      _encryptionKey = getWebKey();
    }

    return _encryptionKey;
  }

  export async function clearMobileEncryptionKey(): Promise<void> {
    _encryptionKey = null;
    if (isCapacitor()) {
      const { Preferences } = await import("@capacitor/preferences");
      await Preferences.remove({ key: "encryption-key" });
    } else {
      setWebKey(null);
    }
  }
  ```

- [ ] **3.7 — Replace keystore usages with mobile-storage**

  Search all callers of `setEncryptionKey` and `getEncryptionKey` from `@/src/lib/crypto/keystore` and switch them to `setMobileEncryptionKey` / `getMobileEncryptionKey` from `@/src/lib/mobile-storage`.

  **Find callers:**
  ```bash
  grep -rn "setEncryptionKey\|getEncryptionKey" --include="*.ts" --include="*.tsx" src/ app/ stores/
  ```

  Expected locations:
  - `stores/auth-store.ts` — login flow (calls `setEncryptionKey` after key derivation)
  - `stores/vault-store.ts` — `loadEntries` (calls `getEncryptionKey` to decrypt vault)

  For each caller:
  - Change import from `@/src/lib/crypto` (or `@/src/lib/crypto/keystore`) to `@/src/lib/mobile-storage`
  - Keep the function call signatures the same (they accept/return the same types)
  - NOTE: The new functions are async, so any `setEncryptionKey(key)` becomes `await setMobileEncryptionKey(key)` and `getEncryptionKey()` becomes `await getMobileEncryptionKey()`

- [ ] **3.8 — Verify client-layout already handles mobile auth**

  **`app/client-layout.tsx`** currently calls `checkSession()` on mount, which:
  1. Calls `loadAuthToken()` (from 3.3f) to load any persisted token
  2. Calls `apiFetch("/api/auth/session")` to verify
  3. Sets `isAuthenticated` based on result
  4. Redirects to `/` if not authenticated

  **No changes needed** to this file for basic mobile auth. The existing redirect logic works the same whether cookies or Bearer tokens are used.

  However, add a note: if the middleware (`proxy.ts`) is not running (which it isn't in Capacitor), the client-side auth guard in `client-layout.tsx` IS the auth guard. This is already correct.

- [ ] **3.9 — Handle external links for mobile**

  `window.open(url, "_blank")` may not work as expected in Capacitor WebView. Replace with Capacitor's Browser plugin.

  **Create `src/lib/external-link.ts`:**

  ```ts
  function isCapacitor(): boolean {
    return typeof (window as any)?.Capacitor?.isNative !== "undefined";
  }

  export async function openExternal(url: string): Promise<void> {
    if (isCapacitor()) {
      const { Browser } = await import("@capacitor/browser");
      await Browser.open({ url });
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  }
  ```

  **Update callers:**
  - `app/vault/page.tsx` — external link button in entry cards
  - `app/vault/[id]/page.tsx` — external link in detail view

  For each, change from `window.open(url)` to `openExternal(url)`.

- [ ] **3.10 — Ensure `NEXT_PUBLIC_API_URL` is documented**

  Create or update `.env.example`:

  ```
  # Web (empty = same-origin, which is correct for web)
  NEXT_PUBLIC_API_URL=

  # Mobile (set to your deployed server URL before mobile build)
  # NEXT_PUBLIC_API_URL=https://your-app.vercel.app
  ```

  The web app works with `NEXT_PUBLIC_API_URL=""` (empty string), which means all `fetch("/api/...")` calls go to the same origin. The mobile build sets this to the deployed server URL.

- [ ] **3.11 — Verify build passes**

  ```bash
  npm run build
  npm run lint
  ```

---

### Phase 4: First Mobile Test

- [ ] **4.1 — Build web app & copy to Capacitor**

  ```bash
  npm run build
  npx cap copy
  npx cap sync
  ```

- [ ] **4.2 — Set environment for mobile**

  Before building, export the API URL:

  ```bash
  export NEXT_PUBLIC_API_URL=https://your-deployed-app.vercel.app
  npm run build
  npx cap copy
  ```

  Or create a `.env.production` file (used by Next.js during build):

  ```
  NEXT_PUBLIC_API_URL=https://your-deployed-app.vercel.app
  ```

- [ ] **4.3 — Run on Android emulator**

  ```bash
  npx cap run android
  ```

  Test flows:
  - Login with email + master password
  - Vault list loads
  - Add a new entry
  - Edit an entry
  - Delete an entry
  - Logout

- [ ] **4.4 — Run on iOS simulator**

  ```bash
  npx cap run ios
  ```

  Test same flows as Android.

- [ ] **4.5 — Debug common issues**

  | Symptom | Likely Cause | Fix |
  |---|---|---|
  | Blank white screen | `webDir` points to wrong directory | Check `webDir: ".next"` in `capacitor.config.ts`. Ensure `npx cap copy` ran after build. |
  | Network errors | `NEXT_PUBLIC_API_URL` not set or wrong | Verify env var is set correctly for the build. Check CORS headers on server. |
  | 401 on all requests | Auth token not being sent | Check `apiFetch` is being used. Verify Bearer token is set after login. |
  | Login returns error | Server CORS blocking preflight | Check `proxy.ts` handles OPTIONS requests. Check browser devtools network tab. |
  | iOS: blank page, no errors | App Transport Security blocking HTTP | If using HTTP for dev, add `NSAppTransportSecurity` to `ios/App/App/Info.plist`. |
  | Auth fails after app restart | Token not persisted | Check `loadAuthToken()` is called in `checkSession()`. Check Preferences storage. |

---

### Phase 5: Native Plugins

- [ ] **5.1 — Install all native plugins**

  ```bash
  npm install @capacitor/splash-screen
  npm install @capacitor/status-bar
  npm install @capacitor/clipboard
  npm install @capacitor/browser
  npm install @capacitor/preferences
  npm install @capacitor/keyboard
  npm install @capacitor/app
  npm install @capacitor-community/biometric-auth
  npm install @capacitor-community/secure-storage
  ```

  Then sync:

  ```bash
  npx cap sync
  ```

- [ ] **5.2 — Splash screen**

  Configure in `capacitor.config.ts` (initial config already done in 1.2). Customize:

  ```ts
  SplashScreen: {
    launchShowDuration: 1500,
    backgroundColor: "#ffffff",
    androidSplashResourceName: "splash",
    androidScaleType: "CENTER_CROP",
    showSpinner: false,
  },
  ```

  The splash screen should use your app's brand color. For dark mode, you may want a different background color — this requires configuring separately in each native project's theme files.

- [ ] **5.3 — Status bar**

  Match the app's light/dark theme. Add to `app/client-layout.tsx` (or `hooks/use-theme.ts`):

  ```ts
  import { useEffect } from "react";
  import { useTheme } from "@/hooks/use-theme";

  function isCapacitor(): boolean {
    return typeof (window as any)?.Capacitor?.isNative !== "undefined";
  }

  // Inside your component:
  const { theme } = useTheme();

  useEffect(() => {
    async function updateStatusBar() {
      if (!isCapacitor()) return;
      const { StatusBar, Style } = await import("@capacitor/status-bar");
      if (theme === "dark") {
        await StatusBar.setStyle({ style: Style.Dark });
        await StatusBar.setBackgroundColor({ color: "#000000" });
      } else {
        await StatusBar.setStyle({ style: Style.Light });
        await StatusBar.setBackgroundColor({ color: "#ffffff" });
      }
    }
    updateStatusBar();
  }, [theme]);
  ```

- [ ] **5.4 — Biometric vault unlock**

  Use `@capacitor-community/biometric-auth` to require FaceID / TouchID / fingerprint before the vault can be decrypted.

  **5.4a — Create `src/lib/biometric-auth.ts`:**

  ```ts
  function isCapacitor(): boolean {
    return typeof (window as any)?.Capacitor?.isNative !== "undefined";
  }

  export interface BiometricResult {
    verified: boolean;
    error?: string;
  }

  export async function requireBiometrics(
    reason = "Authenticate to unlock your vault"
  ): Promise<BiometricResult> {
    if (!isCapacitor()) {
      // Web: no biometrics, just allow
      return { verified: true };
    }

    try {
      const { BiometricAuth } = await import("@capacitor-community/biometric-auth");
      const result = await BiometricAuth.verifyIdentity({
        reason,
        title: "PassApp",
        maxAttempts: 3,
      });
      return { verified: result.verified };
    } catch (error) {
      return { verified: false, error: String(error) };
    }
  }
  ```

  **5.4b — Integration in vault store:**

  In `stores/vault-store.ts`, in the `loadEntries()` function, call `requireBiometrics()` before attempting to get the encryption key:

  ```ts
  import { requireBiometrics } from "@/src/lib/biometric-auth";

  // Inside loadEntries:
  const biometric = await requireBiometrics();
  if (!biometric.verified) {
    throw new Error(biometric.error ?? "Biometric authentication failed");
  }

  const encryptionKey = await getMobileEncryptionKey();
  // ... rest of decryption
  ```

  **5.4c — Optional: Biometric toggle in settings**

  Add a toggle in `app/settings/page.tsx` that lets users enable/disable biometric requirement. Store the preference in localStorage (web) or Preferences (mobile).

- [ ] **5.5 — Upgrade to secure storage**

  Replace `@capacitor/preferences` with `@capacitor-community/secure-storage` in:
  - `src/lib/mobile-auth.ts`
  - `src/lib/mobile-storage.ts`

  `SecureStorage` uses iOS Keychain / Android EncryptedSharedPreferences (hardware-backed encryption).

  **Update pattern:**

  ```ts
  import { SecureStorage } from "@capacitor-community/secure-storage";
  const storage = new SecureStorage();

  // Set
  await storage.set({ key: "auth_token", value: token });

  // Get
  const { value } = await storage.get({ key: "auth_token" });

  // Remove
  await storage.remove({ key: "auth_token" });
  ```

  > **Important:** Test this on a real device. The `SecureStorage` plugin requires additional native configuration on some Android versions.

- [ ] **5.6 — Clipboard**

  Capacitor's Clipboard plugin works on iOS (where `navigator.clipboard` is restricted in some contexts).

  **Update `app/vault/[id]/page.tsx`** — the copy button:

  ```diff
   async function copyToClipboard(text: string, label: string) {
  +  if (typeof (window as any)?.Capacitor?.isNative !== "undefined") {
  +    const { Clipboard } = await import("@capacitor/clipboard");
  +    await Clipboard.write({ string: text, label });
  +  } else {
       await navigator.clipboard.writeText(text);
  +  }
     // ... existing success feedback
   }
  ```

  Apply to all three copy buttons: password, username, TOTP secret.

- [ ] **5.7 — Keyboard handling (iOS)**

  iOS WebView keyboard can overlap form inputs. Install and configure:

  ```ts
  // In app/client-layout.tsx
  useEffect(() => {
    async function setupKeyboard() {
      if (typeof (window as any)?.Capacitor?.isNative === "undefined") return;
      const { Keyboard } = await import("@capacitor/keyboard");
      await Keyboard.setScroll({ isScroll: true });
    }
    setupKeyboard();
  }, []);
  ```

  For more precise control, use `keyboardWillShow` / `keyboardWillHide` listeners to scroll the active input into view.

- [ ] **5.8 — Back button handling (Android)**

  Android hardware back button should navigate back, not exit the app:

  ```ts
  // In app/client-layout.tsx
  useEffect(() => {
    async function setupBackButton() {
      if (typeof (window as any)?.Capacitor?.isNative === "undefined") return;
      const { App } = await import("@capacitor/app");
      App.addListener("backButton", ({ canGoBack }) => {
        if (canGoBack) {
          window.history.back();
        } else {
          App.exitApp();
        }
      });
    }
    setupBackButton();
    return () => {
      // Cleanup if needed (App.removeAllListeners)
    };
  }, []);
  ```

---

### Phase 6: Polish & Platform-Specifics

- [ ] **6.1 — Safe area insets (iOS notch + home indicator)**

  Add CSS to `app/globals.css`:

  ```css
  body {
    padding-top: env(safe-area-inset-top);
    padding-bottom: env(safe-area-inset-bottom);
    padding-left: env(safe-area-inset-left);
    padding-right: env(safe-area-inset-right);
  }
  ```

  This prevents content from being hidden under the notch or home indicator on iOS devices.

- [ ] **6.2 — Server-side Bearer extraction readme**

  Document that the server now extracts sessions from either:
  1. `Authorization: Bearer <token>` header (mobile)
  2. `session_token` cookie (web)

  The mobile app does NOT need cookies to work. The web app is unchanged.

- [ ] **6.3 — App icon**

  Generate app icons (1024x1024) and add them to native projects:

  - **Android:** Replace `android/app/src/main/res/mipmap-*/ic_launcher.png`
  - **iOS:** Replace `ios/App/App/Assets.xcassets/AppIcon.appiconset/` images

  Use a tool like `icon.kitchen` or `appicon.co` to generate all required sizes from a single source image.

- [ ] **6.4 — App display name**

  - **Android:** Update `android/app/src/main/res/values/strings.xml`
    ```xml
    <string name="app_name">PassApp</string>
    ```
  - **iOS:** Update `ios/App/App/Info.plist` → `CFBundleDisplayName`

- [ ] **6.5 — Version alignment**

  Sync Android `versionCode` / `versionName` and iOS `CFBundleVersion` / `CFBundleShortVersionString` with `package.json` version.

  For automated sync, add a script to `package.json`:

  ```json
  "scripts": {
    "mobile:sync-version": "node scripts/sync-mobile-version.js"
  }
  ```

- [ ] **6.6 — App transport security (iOS)**

  In `ios/App/App/Info.plist`, configure ATS for production:

  ```xml
  <key>NSAppTransportSecurity</key>
  <dict>
    <key>NSAllowsArbitraryLoads</key>
    <false/>
  </dict>
  ```

  If your server URL is known, add it as an exception instead of disabling ATS entirely.

- [ ] **6.7 — Deep links / Universal links (optional)**

  If you want users to click a link on their phone and open the app (e.g., password reset):

  - **Android:** Add intent filters in `android/app/src/main/AndroidManifest.xml`
  - **iOS:** Add associated domain in `ios/App/App/Info.plist`
  - Configure `capacitor.config.ts`:
    ```ts
    server: {
      deepLinkScheme: "passapp",
    }
    ```

---

### Phase 7: Build for Distribution

- [ ] **7.1 — Android: Generate signed release build**

  1. Generate a keystore (one time):
     ```bash
     keytool -genkey -v \
       -keystore passapp.keystore \
       -alias passapp \
       -keyalg RSA \
       -keysize 2048 \
       -validity 10000
     ```

  2. Place `passapp.keystore` in `android/app/`

  3. Create `android/keystore.properties`:
     ```
     storePassword=your-keystore-password
     keyPassword=your-key-password
     keyAlias=passapp
     storeFile=passapp.keystore
     ```

  4. Build release AAB (for Google Play):
     ```bash
     cd android && ./gradlew bundleRelease
     ```

     Output: `android/app/build/outputs/bundle/release/app-release.aab`

  5. Build release APK (for sideloading):
     ```bash
     cd android && ./gradlew assembleRelease
     ```

     Output: `android/app/build/outputs/apk/release/app-release.apk`

  > **Security:** Commit the keystore properties file to a secure place (NOT in the repo). The keystore itself should be backed up securely — losing it means you cannot publish updates to the Google Play Store.

- [ ] **7.2 — iOS: Archive for App Store**

  1. Open Xcode:
     ```bash
     npx cap open ios
     ```

  2. Configure signing:
     - Select your team in Xcode → Signing & Capabilities
     - Use a distribution certificate (requires Apple Developer Program membership, $99/year)

  3. Archive:
     - Xcode → Product → Archive

  4. Upload to App Store Connect:
     - In the Organizer window, click "Distribute App"
     - Follow the prompts (App Store Connect, upload)

  > **Note:** iOS distribution requires an Apple Developer account. The $99/year fee is separate from Capacitor or any other tool.

- [ ] **7.3 — CORS hardening for production**

  In `proxy.ts`, change `Access-Control-Allow-Origin: "*"` to your specific domain(s):

  ```ts
  const ALLOWED_ORIGINS = [
    "capacitor://localhost",
    "https://your-app.vercel.app",
  ];

  const origin = request.headers.get("origin") ?? "";
  if (ALLOWED_ORIGINS.includes(origin)) {
    response.headers.set("Access-Control-Allow-Origin", origin);
  }
  ```

  This prevents arbitrary websites from making cross-origin requests to your API.

---

## Files Changed Summary

### New Files (to Create)

| File | Purpose | Created In |
|---|---|---|
| `capacitor.config.ts` | Capacitor project configuration | 1.1 |
| `src/lib/api-client.ts` | Fetch wrapper with base URL + Bearer token + CSRF | 3.1 |
| `src/lib/mobile-auth.ts` | Cross-platform auth token storage | 3.2 |
| `src/lib/mobile-storage.ts` | Cross-platform encryption key storage | 3.6 |
| `src/lib/external-link.ts` | Platform-aware external link handler | 3.9 |
| `src/lib/auth/extract-session.ts` | Server-side: extract user from header or cookie | 2.1 |
| `src/lib/biometric-auth.ts` | Biometric authentication wrapper | 5.4a |

### Modified Files

| File | Change | Phase |
|---|---|---|
| `.gitignore` | Add `android/`, `ios/` | 1.5 |
| `proxy.ts` | Add CORS headers, include API routes in matcher | 2.7 |
| `src/lib/security/csrf.ts` | Skip CSRF when Bearer token present | 2.6 |
| `app/api/auth/login/route.ts` | Return `sessionToken` in body | 2.2 |
| `app/api/auth/register/route.ts` | Return `sessionToken` in body | 2.3 |
| `app/api/auth/mfa/verify/route.ts` | Return `sessionToken` in body | 2.4 |
| `app/api/vault/route.ts` | Use `getUserIdFromRequest(request)` | 2.5 |
| `app/api/vault/[id]/route.ts` | Use `getUserIdFromRequest(request)` | 2.5 |
| `app/api/auth/logout/route.ts` | Use `getUserIdFromRequest(request)` | 2.5 |
| `app/api/auth/session/route.ts` | Use `getUserIdFromRequest(request)` | 2.5 |
| `app/api/auth/change-password/route.ts` | Use `getUserIdFromRequest(request)` | 2.5 |
| `app/api/auth/mfa/setup/route.ts` | Use `getUserIdFromRequest(request)` | 2.5 |
| `app/api/auth/mfa/enable/route.ts` | Use `getUserIdFromRequest(request)` | 2.5 |
| `app/api/auth/mfa/disable/route.ts` | Use `getUserIdFromRequest(request)` | 2.5 |
| `app/api/auth/mfa/status/route.ts` | Use `getUserIdFromRequest(request)` | 2.5 |
| `stores/auth-store.ts` | Replace `fetch` → `apiFetch`, manage auth token | 3.3 |
| `stores/vault-store.ts` | Replace `fetch` → `apiFetch`, add biometric check | 3.4, 5.4b |
| `stores/mfa-store.ts` | Replace `fetch` → `apiFetch` | 3.5 |
| `app/vault/[id]/page.tsx` | Clipboard: use Capacitor plugin on mobile | 5.6 |
| `app/vault/page.tsx` | External links: use Capacitor Browser | 3.9 |
| `app/vault/[id]/page.tsx` | External links: use Capacitor Browser | 3.9 |
| `app/client-layout.tsx` | Status bar theme sync, keyboard handling, back button | 5.3, 5.7, 5.8 |
| `app/globals.css` | Safe area insets | 6.1 |
| `.env.example` | Document `NEXT_PUBLIC_API_URL` | 3.10 |

### Files Unchanged (But Callers Updated)

| File | Why No Direct Change |
|---|---|
| `src/lib/crypto/keystore.ts` | Still used by web; mobile uses `mobile-storage.ts` instead |
| `src/lib/auth/session.ts` | Still used by the cookie fallback path in `extract-session.ts` |
| `src/lib/security/client-csrf.ts` | Still used by `apiFetch` (server ignores CSRF when Bearer present) |

---

## New npm Packages

### Core (Phase 0)
```
@capacitor/core
@capacitor/cli (dev)
@capacitor/android (dev)
@capacitor/ios (dev)
```

### Native Plugins (Phase 5)
```
@capacitor/splash-screen
@capacitor/status-bar
@capacitor/clipboard
@capacitor/browser
@capacitor/preferences
@capacitor/keyboard
@capacitor/app
@capacitor-community/biometric-auth
@capacitor-community/secure-storage
```

---

## What Stays Unchanged (Web Deployment Not Affected)

| Aspect | Why |
|---|---|
| `npm run dev` | Unchanged — still serves web on `localhost:3000` |
| `npm run build` | Unchanged — same production build for Vercel/Netlify |
| `npm run start` | Unchanged — same Next.js production server |
| Vercel deployment | Unchanged — same build command, no Capacitor files involved |
| API routes | Backward compatible — cookie auth still works on web |
| All page components | Modified to use `apiFetch` which degrades to regular `fetch` when `NEXT_PUBLIC_API_URL` is empty |
| Zustand stores | `apiFetch` is a drop-in replacement for `fetch` with same signature |
| Middleware (proxy.ts) | Modified to add CORS — auth redirect behavior unchanged for web requests |
| Crypto layer | Web Crypto API + @noble/hashes — zero changes |
| Storage layer | Only used server-side — zero changes |

---

## Testing Checklist

### Web (must still work perfectly)
- [ ] Login with email + master password
- [ ] MFA challenge (if enabled)
- [ ] Vault loads and displays entries
- [ ] Add new entry
- [ ] Edit entry
- [ ] Delete entry
- [ ] Pin/unpin entry
- [ ] Filter by stat cards + search
- [ ] Change master password
- [ ] MFA setup / enable / disable
- [ ] View recovery codes
- [ ] Logout
- [ ] Auto-logout timer
- [ ] Theme toggle
- [ ] Cookie consent banner
- [ ] Skip-to-content link works
- [ ] All tooltips display on icon hover/focus
- [ ] All error messages have `role="alert"`
- [ ] All forms have `aria-label`

### Mobile (Android + iOS)
- [ ] Login with email + master password (Bearer token)
- [ ] MFA challenge (if enabled)
- [ ] Vault loads and displays entries
- [ ] Add new entry
- [ ] Edit entry
- [ ] Delete entry
- [ ] Pin/unpin entry
- [ ] Filter by stat cards + search
- [ ] Logout
- [ ] Auto-logout timer
- [ ] Copy password to clipboard
- [ ] External links open in Capacitor Browser (not system browser)
- [ ] Biometric unlock works
- [ ] App icon displays correctly
- [ ] Splash screen shows on cold start
- [ ] Status bar matches theme (light/dark)
- [ ] iOS: Safe area insets respected (not under notch)
- [ ] iOS: Keyboard doesn't overlap form inputs
- [ ] Android: Back button navigates back (not exit)
- [ ] Auth persists across app restarts (token in secure storage)
- [ ] Auth clears on logout

### Edge Cases
- [ ] Network error while loading vault
- [ ] Server returns 401 (session expired) → redirect to login
- [ ] Vault conflict (409) → reload prompt
- [ ] App killed and restarted while logged in → restore session from secure storage
- [ ] Biometric auth fails → show retry / fallback to master password
