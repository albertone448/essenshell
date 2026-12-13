---
title: CI/CD y Despliegue
slug: ci-cd-and-deployment
description: Estrategia de ramas, workflows de GitHub Actions, quality gates y despliegue en Vercel, EAS y Supabase.
---

# CI/CD y Despliegue

Essenshell opera con integración continua en GitHub Actions y despliegue automatizado/gestionado en tres superficies: **Vercel** (Web PWA), **EAS** (Android APK + OTA) y **Supabase** (Postgres + Edge Functions).

## Estrategia de ramas y Pull Requests

```text
testing (desarrollo continuo y pruebas locales)
   │
   ├── commits Conventional Commits
   ├── validación local (lint, format, typecheck, test, docs:check)
   └── Pull Request hacia main (CI obligatorio en verde)
          │
          v
main (producción)
   ├── Auto-deploy Web PWA en Vercel
   ├── EAS Update OTA manual para cambios solo JS (APK)
   └── Sincronización fast-forward de testing <- main tras merge
```

- **Nunca se hacen commits directos a `main`.** Todo cambio pasa por `testing` y se integra vía Pull Request usando `.github/pull_request_template.md`.
- Tras fusionar un PR en `main`, `testing` se sincroniza con `origin/main` mediante fast-forward para evitar divergencias.

## Workflows de GitHub Actions

### 1. CI de código (`.github/workflows/ci.yml`)

Se ejecuta automáticamente en cada `push` y `pull_request` hacia `main` sobre `ubuntu-latest` con **Node.js 24**:

1. `npm ci` — instalación determinista desde `package-lock.json`.
2. `npm run lint` — ESLint (`expo lint`).
3. `npm run format:check` — verificación de estilo Prettier.
4. `npx expo customize tsconfig.json` — generación de tipos de Expo Router.
5. `npm run typecheck` — verificación estricta de tipos (`tsc --noEmit`).
6. `npm test` — ejecución completa de pruebas unitarias Jest.

### 2. Validación Documentation-as-Code (`.github/workflows/docs-check.yml`)

Se ejecuta en cada `push` y `pull_request` hacia `main` y corre `node scripts/validate-docs.mjs` para verificar frontmatter YAML, `slug`, encabezados `# ` y existencia real de todos los enlaces relativos en `README.md` y `docs/*.md`.

## Despliegue por superficie

### Web (PWA en Vercel)

Configurado en `vercel.json`:

- **Comando de build:** `npx expo export --platform web`
- **Directorio de salida:** `dist`
- **Rewrites SPA:** `/(.*) -> /index.html` para soportar recargas directas en cualquier ruta de Expo Router.
- **Headers:** `Content-Type: application/manifest+json; charset=utf-8` en `/manifest.webmanifest`.
- **Variables en Vercel:** `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

### Android (APK + OTA en EAS)

Configurado en `eas.json` y `app.json` (`runtimeVersion.policy: "appVersion"`):

- **Cambios solo de JavaScript / UI (flujo habitual):** se publican sin recompilar el APK mediante EAS Update:

```bash
eas update --channel production --environment production --message "Descripción breve del cambio" --non-interactive
```

- **Cambios nativos (nuevos plugins/módulos nativos o subida de SDK):** requieren nueva compilación en la nube con `eas build --platform android --profile production` (genera un APK instalable directamente, sin Play Store).

### Backend (Supabase)

- **Migraciones SQL:** `supabase db push --remote` seguido de `supabase db advisors --remote` para confirmar 0 advertencias de seguridad o rendimiento.
- **Edge Functions:** `supabase functions deploy <nombre>` (añadiendo `--no-verify-jwt` para `cron-heartbeat`, `telegram-webhook`, `login-with-username` y `recover-with-username`).
- **Secretos en producción:** gestionados con `supabase secrets set` (nunca en el repositorio).

### Operación programada y respaldos

- **Cron externo:** `cron-job.org` llama cada **2 minutos** a la Edge Function `cron-heartbeat` con el encabezado `X-Cron-Secret`.
- **Respaldos semanales:** un workflow privado separado en `albertone448/essenshell-backups` ejecuta `pg_dump` (Postgres 17, esquemas `public` y `auth`), valida la integridad con `pg_restore --list` y conserva artefactos privados durante 90 días, manteniendo este repositorio libre de credenciales y volcados.

## Documentos relacionados

- [Arquitectura del Sistema](./architecture.md)
- [Desarrollo Local](./local-development.md)
- [Runbook y Solución de Problemas](./runbook-and-troubleshooting.md)
