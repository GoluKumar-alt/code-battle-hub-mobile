# Code Battle Hub

Mobile client for **Code Battle Hub**, built with React Native, Expo, Expo Router, and strict TypeScript.

> **Branding Rule:** All user-facing names, launcher labels, splash screens, headers, and UI copy strictly use **Code Battle Hub**. The repository folder name (`code-battle-hub-mobile`) is strictly for source control.

## Phase 1 Architecture

- `src/app/` — Expo Router file-based navigation with a 5-tab shell (`Home`, `Courses`, `Battle`, `Community`, `Profile`).
- `src/config/env.ts` — Zod-validated public environment configuration (`EXPO_PUBLIC_API_BASE_URL`).
- `src/theme/` — High-contrast Light & Dark palettes driven strictly by the OS color scheme (`useColorScheme()`).
- `src/lib/secureStorage.ts` — Hardware-encrypted token storage via `expo-secure-store` (no credentials in `AsyncStorage`).
- `src/lib/apiClient.ts` — Centralized HTTP client with `/api/mobile/*` envelope handling, 15s `AbortController` timeout, internal `User-Agent`, and single-flight 401 refresh mutex.
- `src/lib/queryClient.ts` — TanStack Query configuration skipping retries on `401`, `403`, and `404`.
- `src/services/mobileConfig.ts` — Zod-validated `GET /api/mobile/config` client.
- `src/components/` — `ErrorBoundary`, `OfflineBanner`, `ScreenShell`, and `TabIcon`.

## Environment Setup

Copy `.env.example` to `.env` if you need to override the backend URL:

```bash
cp .env.example .env
```

Never commit `.env` or store secrets in client code. Only `EXPO_PUBLIC_*` variables are exposed to the mobile bundle.

## Development

```bash
npm install
npx expo start
```

## Verification

```bash
npx tsc --noEmit
npx expo-doctor
```
