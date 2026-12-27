# Code Battle Hub

Native app for **Code Battle Hub**, built with React Native, Expo (SDK 58), Expo Router, and strict TypeScript.

> **Branding Rule:** All user-facing names, launcher labels, splash screens, headers, and UI copy strictly use **Code Battle Hub**.

## Features (Phases 1–5)

- **Foundation:** Automatic OS Light/Dark theme (`useColorScheme()`), `ErrorBoundary`, `OfflineBanner`, Zod-validated environment (`EXPO_PUBLIC_API_BASE_URL`), hardware-encrypted `expo-secure-store`, and single-flight JWT refresh mutex (`apiClient.ts`).
- **Authentication & Security:** Email/username sign-in, cookie-free account creation, 2FA verification (TOTP & backup recovery codes), session persistence, and Active Devices & Sessions management.
- **Courses & Reader:** Live course catalog with instant search and category chips, course syllabus & PDF books, native lesson reader with copyable code blocks, interactive quizzes, and `+25 XP` completion sync.
- **Community & Leaderboard:** Community feed (posts, categories, upvotes, replies) and Global Leaderboard (Top 3 podium + 5 Arena modes).
- **Battle Arena & Code Playground:** All 4 canonical Battle Arena modes (`Coding Problem Battle`, `Coding Puzzle Battle`, `Hacking Battle (CTF)` with interactive VFS terminal, and `Problem Solving`), Rank Ladder modal, multi-language Code Playground, and debounced `cbh_draft:*` code draft autosave.
- **Production Polish:** Branded hexagon/diamond icons & adaptive/monochrome Android icons, automatic Light/Dark splash screen, guarded haptic feedback, `codebattlehub://` deep linking with styled `+not-found.tsx` fallback, and About/Legal links.

## Local Development

```bash
npm install
cp .env.example .env   # optional: override EXPO_PUBLIC_API_BASE_URL
npx expo start
```

## Deep Links

URL scheme: `codebattlehub://` (e.g., `codebattlehub://courses`, `codebattlehub://battle`, `codebattlehub://playground`).

## Building Android APK & Google Play AAB (EAS Build)

1. Install & sign in to EAS CLI (first time only):
   ```bash
   npx eas-cli login
   npx eas-cli build:configure
   ```
2. Build an installable **Android APK** (`preview` profile):
   ```bash
   npx eas-cli build -p android --profile preview
   ```
3. Build a **Google Play App Bundle (`.aab`)** (`production` profile):
   ```bash
   npx eas-cli build -p android --profile production
   ```

## Verification

```bash
npx tsc --noEmit
npx expo-doctor
```
