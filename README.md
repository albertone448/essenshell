# Essenshell

[Español](#español) · [English](#english)

---

## Español

**Essenshell**, by Albertone (`com.albertone.essenshell`), es una aplicación personal modular multiusuario construida sobre un núcleo compartido (_shell_) al que se conectan módulos independientes y activables por usuario (presentados en la interfaz como **miniapps**). Todo vive en una sola base de código en TypeScript para **Android (APK)** y **web (PWA)**.

### ¿Por qué existe?

Las herramientas personales suelen dispersar tareas, hábitos y utilidades en apps desconectadas con anuncios o suscripciones, u obligar a reconstruir autenticación, tema, navegación y notificaciones cada vez que surge una nueva necesidad. Essenshell resuelve esto con un **monolito modular**: el núcleo aporta la infraestructura común y cada módulo aporta únicamente su dominio, sus tablas y su interfaz.

### Miniapps actuales (`src/modules/`)

- **OnTrack** _(tareas, eventos y recordatorios)_: vistas de **Lista** y **Calendario** (`Mes` con puntos solo `Puntual`; detalle del día y `Semana` separando rutinas semanales debajo), **captura rápida por voz o texto** con confirmación previa (Gemini API vía Edge Function), series recurrentes (`RRULE`), **Tipos** con paleta categórica de 10 colores y filtros compartidos, suscripciones `.ics` / `webcal://` cada 12 h, avisos en Telegram con botones (`✓ Hecho` / `Omitir`) y resumen diario opcional por correo HTML.
- **OnPace** _(conciencia mensual y hábitos)_: cuaderno mensual con matriz cuadriculada de hábitos (vigencia por tramos activos/archivados día a día), gráfico de pulso SVG en vivo con línea escalonada de techo diario cuando cambian los hábitos vigentes, reflexiones diarias, mantra y metas mensuales, y recordatorios suaves por Telegram.
- **OnCube** _(cronómetro de cubos de Rubik)_: puzzles `3x3`, `2x2`, `4x4`, `5x5` y `Pyraminx` activables sin pérdida de tiempos, generación algorítmica de _scrambles_ (ejes, giros anchos `w` y capas/puntas de Pyraminx), cronómetro local continuo (`performance.now()` + `requestAnimationFrame`) táctil y con teclado (`Space`), métricas `PB`, `Ao5` (en tarjetas y en vivo en el cronómetro) y `Mo3` en historial completo, más guía y glosario integrados.

### Stack y arquitectura

**Stack principal:** Expo SDK 58 (React Native + React Native Web), TypeScript estricto, Expo Router, Supabase (Postgres 17, Auth, RLS InitPlan, Edge Functions en Deno), Telegram Bot API, Brevo HTTP API (`443`), EAS Build/Update y Vercel (PWA).

```text
+------------------------------------------------------------------+
|                Cliente Expo (Web PWA / Android APK)              |
|  app/ (Expo Router) -> src/core/ (Shell) -> src/modules/*        |
|                              |                  (Miniapps)       |
|                      src/shared/ (UI + tokens.ts)                |
+------------------------------+-----------------------------------+
                               | HTTPS (JWT / Publishable Key)
                               v
+------------------------------------------------------------------+
|                  Supabase (Postgres 17 + Auth + Deno)            |
|  - RLS ((select auth.uid()) = user_id) y RPCs públicas           |
|  - Edge Functions: auth username, Telegram, ICS sync, cron       |
+-----------------+----------------------------------+-------------+
                  |                                  |
                  v                                  v
   Telegram Bot API · Brevo API · .ics     cron-job.org (cada 2 min)
```

### Inicio rápido

**Requisitos:** Node.js **v24 LTS**, npm, Supabase CLI (`--remote`, sin Docker local) y EAS CLI.

```bash
npm install
cp .env.example .env.local
```

Completa las variables públicas en `.env.local` y ejecuta:

```bash
npm run web          # Abrir versión web SPA en local
npm run start        # Servidor Expo (Web / Expo Go)
npm run test         # Pruebas unitarias (Jest)
npm run typecheck    # Verificación estricta de TypeScript
npm run lint         # Reglas ESLint
npm run format:check # Verificar formato Prettier
npm run docs:check   # Validar frontmatter y enlaces en docs/
```

### Variables de entorno

#### Cliente (`.env.local`, Vercel y EAS)

| Variable                               | Propósito                         | Ejemplo ficticio                       |
| -------------------------------------- | --------------------------------- | -------------------------------------- |
| `EXPO_PUBLIC_SUPABASE_URL`             | URL pública del proyecto Supabase | `https://abcdefghijklmnop.supabase.co` |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave pública cliente de Supabase | `sb_publishable_ejemplo_no_secreto`    |

#### Edge Functions (solo en `supabase secrets set`, nunca en el cliente)

| Secreto                                                            | Propósito                                                       | Ejemplo ficticio                     |
| ------------------------------------------------------------------ | --------------------------------------------------------------- | ------------------------------------ |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` | Inyectados automáticamente por Supabase en Edge Functions       | `https://...` / `eyJ...`             |
| `TELEGRAM_BOT_TOKEN`                                               | Token de `@essenshell_bot`                                      | `123456:ABC-ejemplo-token`           |
| `TELEGRAM_WEBHOOK_SECRET`                                          | Validación `X-Telegram-Bot-Api-Secret-Token`                    | `whsec_ejemplo_aleatorio`            |
| `CRON_SECRET`                                                      | Validación `X-Cron-Secret` para `cron-heartbeat`                | `cron_ejemplo_aleatorio`             |
| `BREVO_API_KEY`                                                    | Envío de correos HTML sobre HTTPS `443`                         | `xkeysib-ejemplo-clave`              |
| `BREVO_SENDER_EMAIL` / `BREVO_SENDER_NAME`                         | Remitente verificado en Brevo                                   | `alertas@ejemplo.com` / `Essenshell` |
| `GEMINI_API_KEY`                                                   | Clave de Gemini API para captura rápida en `OnTrack`            | `AIzaSyEjemploClaveNoReal`           |
| `GEMINI_MODEL`                                                     | Modelo opcional de Gemini (por defecto `gemini-3.5-flash-lite`) | `gemini-3.5-flash-lite`              |

### CI/CD y despliegue

- **Flujo de ramas:** trabajo continuo en `testing`, integración a `main` mediante Pull Request con CI obligatorio (`.github/workflows/ci.yml` y `.github/workflows/docs-check.yml`).
- **Web (PWA):** despliegue automático en Vercel desde `main` (`npx expo export --platform web`).
- **Android (APK + OTA):** builds en la nube con EAS Build y actualizaciones JS instantáneas con `eas update --channel production`.
- **Backend:** migraciones (`supabase db push --remote`) y Edge Functions (`supabase functions deploy`) en Supabase; respaldos `pg_dump` semanales en repositorio privado separado.

### Documentación técnica (`docs/`)

- [Arquitectura del Sistema](./docs/architecture.md)
- [Guía de Desarrollo Local](./docs/local-development.md)
- [CI/CD y Despliegue](./docs/ci-cd-and-deployment.md)
- [Registro de Decisiones de Arquitectura (ADR)](./docs/architecture-decisions.md)
- [Runbook y Solución de Problemas](./docs/runbook-and-troubleshooting.md)
- [Definición viva de producto](./docs/app-personal-definicion.md)
- [Guía de implementación visual](./docs/Essenshell_Implementation_Guide.md)

[↑ Volver arriba](#essenshell)

---

## English

**Essenshell**, by Albertone (`com.albertone.essenshell`), is a multi-user personal modular application built around a shared core shell and independent, opt-in feature modules (presented as **miniapps** in the UI). It runs from a single strict-TypeScript codebase across **Android (APK)** and **web (PWA)**.

### Why it exists

Personal tools often scatter tasks, habits, and utilities across disconnected apps—or force rebuilding auth, theming, navigation, and notifications for every new idea. Essenshell uses a **modular monolith**: the shell owns shared infrastructure while each module owns its domain, SQL tables, and UI.

### Current Miniapps (`src/modules/`)

- **OnTrack** _(tasks, events & reminders)_: **List** and **Calendar** (`Month` with punctual-only preview dots; day detail and `Week` separating weekly routines below), **voice & text quick capture** with mandatory preview (Gemini API via Edge Function), recurring series (`RRULE`), customizable **Types** with a 10-color palette, 12 h `.ics` / `webcal://` calendar sync, Telegram alerts with inline actions (`Done` / `Omit`), and an optional daily HTML email digest.
- **OnPace** _(monthly mindfulness & habits)_: monthly habit grid with day-accurate active/archived periods, live SVG pulse chart with a subtle stepped daily ceiling line when active habits vary, daily reflections, monthly mantra & goals, and gentle Telegram reminders.
- **OnCube** _(Rubik's cube timer)_: opt-in `3x3`, `2x2`, `4x4`, `5x5`, and `Pyraminx` puzzles without losing historical solves, algorithmic scramble generation (axis-aware faces, wide turns, and Pyraminx layers/tips), high-precision local continuous timer (`performance.now()` + `requestAnimationFrame`) for touch and keyboard (`Space`), `PB`, live `Ao5` (on cards and inside the timer), `Mo3` in full history, and a built-in guide & glossary.

### Quick Start

**Prerequisites:** Node.js **v24 LTS**, npm, Supabase CLI (`--remote`, no local Docker required), and EAS CLI.

```bash
npm install
cp .env.example .env.local
npm run web
```

### Technical Documentation (`docs/`)

- [System Architecture](./docs/architecture.md)
- [Local Development Guide](./docs/local-development.md)
- [CI/CD & Deployment](./docs/ci-cd-and-deployment.md)
- [Architecture Decision Records (ADR)](./docs/architecture-decisions.md)
- [Runbook & Troubleshooting](./docs/runbook-and-troubleshooting.md)
- [Living Product Definition](./docs/app-personal-definicion.md)

[↑ Back to top](#essenshell)
