# Code Battle Hub

**Live Web Platform:** [https://code-battle-hub.onrender.com/](https://code-battle-hub.onrender.com/)

## Overview

**Code Battle Hub** is a unified developer learning, coding practice, and competitive battle platform built to help programmers master real-world engineering skills from anywhere. This official React Native and Expo app brings structured programming courses, a fast native lesson reader with copyable code examples, a multi-language remote Code Playground, a unified 4-mode Battle Arena with live CTF terminal labs, and a vibrant developer community directly to your device — synced seamlessly with the live web platform using hardware-encrypted session security.

---

## Core Features

### Structured Learning & Interactive Lesson Reader
- **Searchable Course Catalog:** Browse `121+` courses across engineering tracks with instant search, dynamic category filter chips, difficulty badges, and PDF availability indicators.
- **Course Overview & Progress:** Track completion progress bars when signed in, review prerequisites and learning outcomes, jump right in with **Start / Continue Learning**, and download available **Course Book PDFs**.
- **Native Lesson Reader:** Clean reading layout with parsed headings, lists, callouts, and scrollable monospace code blocks featuring a 1-tap **Copy Code** button and toast confirmation.
- **Quizzes & XP Sync:** Built-in **Knowledge Check** quizzes with inline grading and explanations, Topic PDF access, Previous/Next lesson navigation, and verified **`+25 XP`** lesson completion syncing across Profile and Leaderboard.

### Unified 4-Mode Battle Arena (93 Verified Challenges)
1. **Coding Problem Battle (21 challenges)** — Algorithmic and implementation sprints with sample test runs and multi-language execution.
2. **Coding Puzzle Battle (20 challenges)** — Output prediction, runtime traps, bug spotting, and debug-and-patch challenges.
3. **Hacking Battle (CTF) (30 challenges)** — Authorized defensive cybersecurity labs featuring a built-in interactive virtual terminal console (`ls`, `pwd`, `cat`, `help`, `clear`) and constant-time flag verification.
4. **Problem Solving (22 challenges)** — Big-O complexity, concurrency, SQL/database logic, and systems architecture scenarios.
- Includes **Practice** and **Ranked** session modes, difficulty filtering, configurable match lengths, adaptive single-challenge launches, countdown timer, streak/combo badge, **Hint (-20% XP)** support, **Weighted Master Score**, **Developer Rank Badges & Difficulty Ladder** modal, and recent battle history.

### Multi-Language Code Playground
- Execute code in isolated remote sandboxes across supported languages (Python, JavaScript, TypeScript, C, C++, Java, C#, PHP, Go, Rust, Ruby, and SQLite) with built-in starter templates.
- Includes a monospace editor with line/character counters, collapsible `stdin` input, structured `stdout`/`stderr` output console, exit codes, runtime metrics, and 1-tap **Copy Code** / **Copy Output** actions.

### Debounced Code Draft Autosave & Undo
- Automatic local draft persistence (~500ms debounce) using `AsyncStorage` strictly for non-sensitive code drafts under `cbh_draft:*` keys (never credentials or auth tokens).
- Displays a `"Draft restored"` indicator when returning to an in-progress challenge or playground snippet, paired with **Reset Starter** and **Undo Reset** protection.

### Community Hub & Global Leaderboard
- **Community Feed:** Browse discussions with `Latest` / `Popular` sorting and category filters, publish new posts, upvote, reply in threads, and delete your own posts.
- **Global Leaderboard:** Segmented view highlighting the Top 3 podium and ranked developer standings across **Master** and individual Battle Arena modes, with the signed-in account clearly emphasized.

### Production-Grade Security & Account Sync
- **Authentication & 2FA:** Username/email password sign-in, cookie-free account creation (plus web OAuth handoff for Google/GitHub), and full **Two-Factor Authentication** supporting 6-digit TOTP codes and backup recovery codes.
- **Hardware-Encrypted Storage:** Access and refresh tokens are stored exclusively in `expo-secure-store` (with automatic single-flight JWT refresh rotation and auto-logout on revoked/expired sessions).
- **Active Devices & Sessions:** Monitor active Web and App sessions, revoke individual devices, or sign out other sessions directly from the Profile tab.

### Native UX & Resilience
- Strictly follows OS Light & Dark mode via `useColorScheme()` (zero manual theme toggles).
- Guarded haptic feedback (`expo-haptics`) on battle verdicts, quiz grading, mode switching, and code copies.
- Live offline connectivity banner (`expo-network`), global React `ErrorBoundary`, cold-start friendly loading copy, and `codebattlehub://` deep linking with a themed `+not-found.tsx` fallback.
- Branded hexagon/diamond app icon, adaptive/monochrome Android launcher icons, automatic Light/Dark splash screen, and About/Legal links (`Privacy & DPDP Notice`, `Grievance Redressal`).

---

## Tech Stack & Architecture

- **Framework:** Expo (`~58.1.5`), React Native (`0.88.2`), React (`19.3.0`), Expo Router (`~58.1.2`)
- **Language:** TypeScript (`~6.0.3`, `"strict": true`)
- **Data & Validation:** TanStack React Query (`^5.108.10`), Zod (`^4.6.7`)
- **Device & Security Modules:** `expo-secure-store`, `expo-network`, `expo-clipboard`, `expo-haptics`, `expo-web-browser`, `expo-splash-screen`, `@react-native-async-storage/async-storage` (drafts only)
- **Builds & Distribution:** EAS Build (`development`, `preview` APK, `production` AAB)

### Project Structure
```text
src/
  app/
    (tabs)/       # 5-tab shell: Home, Courses, Battle, Community, Profile
    (auth)/       # Sign In, Create Account, Two-Factor Verification
    battle/       # Unified Match Runner & native CTF VFS terminal
    course/       # Course Detail & Interactive Lesson Reader
    community/    # Discussion Detail & New Post modal
    playground.tsx
    +not-found.tsx
  components/     # ErrorBoundary, OfflineBanner, NoticeBanner, CodeBlock, ScreenShell, TabIcon
  config/         # Zod-validated public environment config (env.ts)
  context/        # Global AuthContext & session bootstrap
  lib/            # apiClient (single-flight refresh), secureStorage, draftStorage, queryClient, haptics, parser
  services/       # Typed API clients (auth, sessions, learning, community, leaderboard, battle, playground, config)
  theme/          # Automatic OS Light/Dark color palettes & typography tokens
```

---

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment (optional):**
   ```bash
   cp .env.example .env
   ```
   Defaults to `https://code-battle-hub.onrender.com` if unset. Never commit `.env` or place secrets in client code.
3. **Start the development server:**
   ```bash
   npx expo start
   ```

### Deep Links
URL scheme: `codebattlehub://` (for example: `codebattlehub://courses`, `codebattlehub://battle`, `codebattlehub://community`, `codebattlehub://playground`).

### EAS Builds (Android APK & Play Store AAB)
1. Sign in and link the project (first time only):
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

### Verification
```bash
npx tsc --noEmit
npx expo-doctor
```
