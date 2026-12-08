# Essenshell

[Español](#español) · [English](#english)

---

## Español

**Essenshell**, by Albertone (`com.albertone.essenshell`), es una aplicación personal modular construida sobre un núcleo compartido (_shell_) al que se conectan módulos independientes y activables por usuario (presentados en la interfaz como **miniapps**). Todo vive en una sola base de código en TypeScript para **Android (APK)** y **web (PWA)**.

### ¿Por qué existe?

La mayoría de apps personales obligan a dispersar tareas, hábitos y seguimiento en herramientas separadas, o a reconstruir autenticación, tema, navegación y notificaciones cada vez que se crea una herramienta nueva. Essenshell resuelve eso con un **monolito modular**: el núcleo se encarga de la infraestructura común y cada módulo aporta únicamente su dominio, sus tablas y su interfaz.

### Módulos actuales (Miniapps)

- **OnTrack** _(tareas, eventos y recordatorios)_: vistas de **Lista** y **Calendario** (`Mes` y `Semana`), series recurrentes (`RRULE`), **Tipos** personalizables con paleta categórica y filtros compartidos, suscripciones a calendarios públicos `.ics` / `webcal://` con sincronización automática cada 12 h, avisos estructurados por Telegram con botones interactivos (`Hecho` / `Omitir`) y resumen diario opcional por correo HTML.
- **OnPace** _(conciencia mensual y hábitos)_: cuaderno mensual con matriz cuadriculada de hábitos (con vigencia por tramos activos/archivados día a día), gráfico de pulso diario en vivo (con línea escalonada de techo diario cuando cambian los hábitos vigentes), reflexiones diarias personalizables, mantra y metas mensuales, y recordatorios suaves por Telegram.
- **OnCube** _(cronómetro de cubos de Rubik)_: puzzles `3x3` y `2x2` activables sin pérdida de datos históricos, generación algorítmica de _scrambles_ por ejes, cronómetro local continuo de alta precisión (`performance.now()` + `requestAnimationFrame`) con control táctil y teclado (`Space`), métricas `PB`, `Ao5` (en tarjetas y en vivo durante la sesión) y `Mo3` en historial completo, además de guía y glosario integrados.

### Arquitectura y stack

- **Núcleo (`src/core/`):** autenticación (correo o usuario), sesión persistente, navegación responsive (barra inferior, riel y barra lateral), tema claro/oscuro/sistema desde _design tokens_ + ambientación estacional automática, ajustes y servicio de notificaciones.
- **Módulos (`src/modules/`):** carpetas autocontenidas registradas en un registro central tipado; cada módulo es dueño de sus tablas y expone solo interfaces públicas (como su resumen en `Inicio`).
- **UI compartida (`src/shared/`):** componentes accesibles impulsados por tokens y utilidades comunes.
- **Enrutamiento (`app/`):** pantallas delgadas de Expo Router que delegan lógica y vista a `src/`.
- **Backend (`supabase/`):** migraciones SQL versionadas en Postgres 17 con Row Level Security estricto (`auth.uid() = user_id`) y Edge Functions en Deno.

**Stack principal:** Expo (React Native), TypeScript estricto, Expo Router, Supabase (Postgres, Auth, RLS, Edge Functions), Telegram Bot API, Brevo HTTP API (correos transaccionales), EAS Build/Update y Vercel (PWA).

### Estructura del repositorio

```text
essenshell/
├── app/                  # Rutas delgadas de Expo Router
├── src/
│   ├── core/             # Shell: auth, navegación, tema, ajustes, notificaciones, Supabase
│   ├── modules/          # Módulos independientes (OnTrack, OnPace, OnCube) + registro central
│   └── shared/           # Componentes UI y utilidades compartidas
├── assets/brand/         # Íconos, logos, variantes estacionales y fuentes Manrope
├── public/               # Favicons, manifiesto PWA e imagen Open Graph
├── supabase/
│   ├── migrations/       # Migraciones SQL versionadas
│   └── functions/        # Edge Functions (Deno) y módulos compartidos
└── .github/workflows/    # CI (lint, formato, tipos y pruebas)
```

### Puesta en marcha local

**Requisitos:** Node.js LTS (v24+), npm, Expo/EAS CLI y Supabase CLI (sin necesidad de Docker local).

```bash
npm install
cp .env.example .env.local
```

Completa `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` en `.env.local` _(nunca pongas claves de servicio, tokens de bot ni credenciales SMTP en el cliente)_.

```bash
npm run start        # Servidor de desarrollo Expo (Web / Expo Go)
npm run web          # Abrir versión web local
npm run android      # Ejecutar en dispositivo/emulador Android
npm run test         # Pruebas unitarias (Jest)
npm run typecheck    # Verificación estricta de TypeScript
npm run lint         # Reglas ESLint
npm run format:check # Verificar formato Prettier
```

### Despliegue y operación

- **Flujo de ramas:** desarrollo continuo y pruebas locales en `testing`, integración a `main` mediante Pull Request tras validación.
- **Web (PWA):** exportada como SPA (`npx expo export --platform web`) y desplegada automáticamente en Vercel desde `main`.
- **Android (APK + OTA):** compilación en la nube con EAS Build y actualizaciones JS al instante con EAS Update.
- **Backend (Supabase):** migraciones y Edge Functions desplegadas vía Supabase CLI (`supabase db push --remote`, `supabase functions deploy`).
- **Cron y respaldos:** un cron externo invoca `cron-heartbeat` (autenticado con `X-Cron-Secret`) para avisos, sincronización `.ics` y resúmenes; los respaldos semanales `pg_dump` corren en un flujo privado separado para mantener este repositorio libre de credenciales y volcados.

[↑ Volver arriba](#essenshell)

---

## English

**Essenshell**, by Albertone (`com.albertone.essenshell`), is a personal modular application built around a shared core shell and independent, opt-in feature modules (presented as **miniapps** in the UI). It runs from a single TypeScript codebase across **Android (APK)** and **web (PWA)**.

### Why it exists

Personal productivity tools often scatter tasks, habits, and reflections across disconnected apps—or force rebuilding auth, theming, navigation, and notifications for every new idea. Essenshell takes a **modular monolith** approach: the shell owns shared infrastructure, while each module owns its domain, tables, and UI.

### Current Modules (Miniapps)

- **OnTrack** _(tasks, events & reminders)_: **List** and **Calendar** (`Month` & `Week`) views, recurring series (`RRULE`), customizable **Types** with a 10-color palette and shared filtering, external `.ics` / `webcal://` calendar subscriptions with 12 h auto-sync, structured Telegram alerts with inline actions (`Done` / `Omit`), and an optional daily HTML digest email.
- **OnPace** _(monthly mindfulness & habits)_: monthly habit grid with day-accurate active/archived periods, live SVG pulse chart (with a subtle stepped daily ceiling line when active habits change mid-month), customizable daily reflections, monthly mantra & goals, and gentle Telegram reminders.
- **OnCube** _(Rubik's cube timer)_: opt-in `3x3` and `2x2` puzzles without losing historical solves, axis-aware algorithmic scramble generation, high-precision local continuous timer (`performance.now()` + `requestAnimationFrame`) with touch and keyboard (`Space`) controls, `PB`, live `Ao5` (on cards and inside the timer), and `Mo3` in full history, plus a built-in cubing guide & glossary.

### Architecture & Tech Stack

- **Core Shell (`src/core/`):** authentication (email or username), persistent sessions, responsive navigation (bottom bar, rail, sidebar), design-token theming (light/dark/system) with automatic seasonal accents, settings, and shared notification delivery.
- **Modules (`src/modules/`):** self-contained feature folders registered in a typed central registry; modules own their tables and communicate only through explicit public interfaces (such as Home summaries).
- **Shared UI (`src/shared/`):** accessible, token-driven UI primitives and shared utilities.
- **Routing (`app/`):** thin Expo Router screens delegating logic and presentation to `src/`.
- **Backend (`supabase/`):** versioned Postgres 17 migrations with strict Row Level Security (`auth.uid() = user_id`) and Deno Edge Functions.

**Tech Stack:** Expo (React Native), TypeScript (strict), Expo Router, Supabase (Postgres, Auth, RLS, Edge Functions), Telegram Bot API, Brevo HTTP API (transactional email), EAS Build/Update, and Vercel (Web PWA).

### Repository Structure

```text
essenshell/
├── app/                  # Thin Expo Router routes
├── src/
│   ├── core/             # Shell: auth, navigation, theme, settings, notifications, Supabase
│   ├── modules/          # Independent feature modules (OnTrack, OnPace, OnCube) + central registry
│   └── shared/           # Reusable UI components and utilities
├── assets/brand/         # App icons, logos, seasonal variants, and Manrope fonts
├── public/               # Web favicons, PWA manifest, and Open Graph image
├── supabase/
│   ├── migrations/       # Versioned SQL migrations
│   └── functions/        # Edge Functions (Deno) and shared modules
└── .github/workflows/    # CI (lint, format, typecheck, and unit tests)
```

### Local Setup

**Prerequisites:** Node.js LTS (v24+), npm, Expo/EAS CLI, and Supabase CLI (no local Docker required).

```bash
npm install
cp .env.example .env.local
```

Fill in `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local` _(never place service keys, bot tokens, or SMTP credentials in client environment files)_.

```bash
npm run start        # Start Expo dev server (Web / Expo Go)
npm run web          # Open web build locally
npm run android      # Launch on Android device/emulator
npm run test         # Run unit tests (Jest)
npm run typecheck    # Run TypeScript strict type checking
npm run lint         # Run ESLint checks
npm run format:check # Verify Prettier formatting
```

### Deployment & Operations

- **Branching workflow:** ongoing development and local testing on `testing`, promoted to `main` via Pull Request after verification.
- **Web (PWA):** exported as a single-page application (`npx expo export --platform web`) and automatically deployed to Vercel from `main`.
- **Android (APK + OTA):** cloud builds via EAS Build and instant JS-only updates via EAS Update.
- **Backend (Supabase):** migrations and Edge Functions deployed via Supabase CLI (`supabase db push --remote`, `supabase functions deploy`).
- **Cron & Backups:** an external cron calls `cron-heartbeat` (authenticated via `X-Cron-Secret`) for alerts, `.ics` sync, and summaries; automated weekly `pg_dump` backups run in a separate private workflow so this repository stays free of database credentials and dumps.

[↑ Back to top](#essenshell)
