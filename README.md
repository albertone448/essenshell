# Essenshell

**Essenshell**, by Albertone (`com.albertone.essenshell`), is a personal modular application built around a shared core shell and independent, opt-in feature modules. It runs from a single TypeScript codebase across Android (APK via EAS Build) and web (PWA via Vercel).

## Architecture

Essenshell follows a **modular monolith** architecture:

- **Core Shell (`src/core/`):** Owns authentication, session persistence, responsive navigation, design-token theming, user settings, Supabase client, and shared notification delivery infrastructure (Telegram Bot API).
- **Modules (`src/modules/`):** Independent feature directories registered through a central typed registry. Modules never query another module's tables directly; cross-module communication goes through explicit public interfaces.
- **Shared UI (`src/shared/`):** Accessible, token-driven UI primitives shared across the shell and modules.
- **Routing (`app/`):** Thin Expo Router screens delegating business logic and presentation to `src/`.
- **Backend (`supabase/`):** Versioned Postgres migrations with strict Row Level Security (`auth.uid() = user_id`) and Deno Edge Functions.

## Tech Stack

- **Frontend:** Expo (React Native), TypeScript (strict), Expo Router, Lucide icons
- **Backend:** Supabase (Postgres, Auth, RLS, Edge Functions)
- **Notifications:** Telegram Bot API (server-triggered)
- **Builds & Hosting:** EAS Build (Android APK), EAS Update (JS OTA), Vercel (Web PWA)
- **Operations:** External cron trigger + automated weekly `pg_dump` backups

## Repository Structure

```text
essenshell/
├── app/                  # Thin Expo Router routes
├── src/
│   ├── core/             # Shell: auth, navigation, notifications, settings, supabase, theme
│   ├── modules/          # Independent feature modules + central registry
│   └── shared/           # Reusable UI components and utilities
├── assets/brand/         # App icons, splash screens, logos, and Manrope fonts
├── public/               # Web favicons, PWA icons, manifest, and Open Graph image
├── supabase/
│   ├── migrations/       # Versioned SQL migrations
│   └── functions/        # Supabase Edge Functions (Deno)
├── docs/                 # Project specifications, tokens, and brand guidelines
└── .github/workflows/    # CI checks and scheduled database backups
```

## Prerequisites

- Node.js LTS (v24+) and npm
- Expo & EAS CLI (`npm install -g eas-cli`)
- Supabase CLI (standalone binary, no local Docker required for cloud workflow)
- Vercel CLI (`npm install -g vercel`)

## Local Setup

1. Install dependencies:

```bash
npm install
```

2. Create your local environment file from `.env.example`:

```bash
cp .env.example .env.local
```

Fill in `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Never place private service/secret keys, SMTP credentials, or bot tokens in client environment files.

3. Run the app:

```bash
npm run start        # Start Expo dev server (Expo Go / Web)
npm run web          # Open web build locally
npm run android      # Launch on Android device/emulator
npm run lint         # Run ESLint checks
npm run format:check # Verify Prettier formatting
npm run typecheck    # Run TypeScript strict type checking
npm run test         # Run unit tests (Jest)
```

## Deployment & Operations

- **Web (PWA):** Exported as a single-page application (`npx expo export --platform web`) and deployed automatically to Vercel on pushes to `main` (configured via `vercel.json` and `public/index.html`).
- **Android (APK):** Built in the cloud with EAS Build (`eas build --platform android --profile production`) and updated over-the-air for JS-only changes via EAS Update (`eas update --channel production --environment production -p android`).
- **Backend (Supabase):** Migrations and Edge Functions are deployed through Supabase CLI without local Docker (`supabase db push --remote`, `supabase functions deploy <name> --use-api --no-verify-jwt`).
- **Cron & Backups:** An external daily cron calls `cron-heartbeat` (authenticated with `X-Cron-Secret`) to keep Supabase active and serve as the future notification trigger. Automated weekly Postgres 17 `pg_dump` backups run in a dedicated private operations repository (`essenshell-backups`) so this codebase stays free of database credentials and dumps.
