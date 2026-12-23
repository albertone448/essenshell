---
title: Arquitectura del Sistema
slug: architecture
description: Diseño del monolito modular de Essenshell, capas de código, modelo de datos en Supabase, flujos de autenticación e integraciones externas.
---

# Arquitectura del Sistema

**Essenshell** (`com.albertone.essenshell`) es un **monolito modular multiusuario** construido con Expo (React Native + React Native Web) sobre TypeScript estricto y un backend serverless en Supabase. Una única base de código genera la aplicación web (PWA en Vercel) y el paquete Android (APK en EAS Build con actualizaciones OTA vía EAS Update).

## Visión general y límites de responsabilidad

```text
+-----------------------------------------------------------------------+
|                       Cliente Expo (Web PWA / APK)                    |
|  app/ (Expo Router) -> src/core/ (Shell) -> src/modules/ (Miniapps)   |
|                              |                        |               |
|                      src/shared/ (UI basada en tokens.ts)             |
+------------------------------+------------------------+---------------+
                               | HTTPS (JWT / Publishable Key)
                               v
+-----------------------------------------------------------------------+
|                       Supabase (Postgres 17 + Auth)                   |
|  - Auth (email + OTP recovery vía Gmail SMTP)                         |
|  - Postgres 17 + RLS estricto ((select auth.uid()) = user_id)         |
|  - Edge Functions (Deno): login/recover, Telegram, ICS sync, cron     |
+------------------+----------------------------+-----------------------+
                   |                            |
                   v                            v
    +-----------------------------+   +-------------------------------+
    | Integraciones externas      |   | Operación externa             |
    | - Telegram Bot API          |   | - cron-job.org (cada 2 min)   |
    | - Brevo HTTP API (443)      |   | - Respaldos pg_dump (repo     |
    | - Feeds públicos .ics/webcal|   |   privado separado)           |
    +-----------------------------+   +-------------------------------+
```

### Reglas de aislamiento arquitectónico

1. **Propiedad del Shell (`src/core/`):** controla sesión, perfil, navegación responsive (`< 600 px` barra inferior, `600–1023 px` riel lateral, `≥ 1024 px` barra lateral), tema claro/oscuro/sistema desde `tokens.ts`, ambientación estacional automática (`SeasonalProvider`), gestión de miniapps (`user_modules`) e infraestructura de notificaciones.
2. **Propiedad de cada Módulo (`src/modules/<id>/`):** cada módulo (presentado como **miniapp** en la UI) es dueño exclusivo de su dominio, pantallas, utilidades puras, tablas SQL y RPCs.
3. **Cero lecturas cruzadas entre tablas:** un módulo nunca consulta tablas de otro ni las expone a `src/core/`. Toda comunicación hacia `Inicio` pasa por el contrato `ModuleDefinition.getHomeSummary` en `src/modules/types.ts`, respaldado por RPCs de solo lectura en Postgres.
4. **Registro estático tipado:** agregar un módulo consiste en crear su carpeta en `src/modules/<id>/` y registrarlo en `src/modules/registry.ts`.

## Capas del repositorio

| Capa | Ruta | Responsabilidad |
|---|---|---|
| Enrutamiento | `app/` | Rutas delgadas de Expo Router (`index`, `login`, `recover`, `onboarding`, `modules/[moduleId]`, `settings/*`). |
| Núcleo (Shell) | `src/core/` | `auth/`, `navigation/`, `notifications/`, `settings/`, `supabase/`, `theme/`. |
| Módulos (Miniapps) | `src/modules/` | `ontrack/`, `onpace/`, `oncube/`, `registry.ts`, `moduleState.ts`, `types.ts`. |
| UI compartida | `src/shared/` | Primitivos accesibles (`AppText`, `Button`, `SurfaceCard`, `TextField`, `DateTimePickers`, `LinkifiedText`, `EmptyState`, `StatusBadge`). |
| Base de datos | `supabase/migrations/` | Migraciones SQL versionadas (tablas, índices, triggers, RLS InitPlan y RPCs). |
| Funciones serverless | `supabase/functions/` | 8 Edge Functions en Deno + librerías compartidas en `_shared/`. |

## Módulos activos (Miniapps)

- **OnTrack (`ontrack`):** gestión de tareas, eventos y recordatorios con vistas `Lista` y `Calendario` (`Mes` con puntos estrictamente `Puntual`; detalle de día y `Semana` separando rutinas semanales debajo), captura rápida en lenguaje natural por voz o texto con confirmación previa (`ontrack-quick-capture` vía Gemini API), series recurrentes (`rrule@2.8.1`), Tipos con paleta categórica de 10 colores, suscripciones `.ics` / `webcal://` cada 12 h, avisos por Telegram con botones `✓ Hecho` / `Omitir` y resumen diario opcional por correo HTML.
- **OnPace (`onpace`):** cuaderno mensual con matriz cuadriculada de hábitos, vigencia día a día por tramos semiabiertos `[started_on, ended_on)`, gráfico de pulso SVG (`PulseChart`) con línea escalonada de techo diario cuando cambian los hábitos vigentes, reflexiones diarias, mantra y metas mensuales, más recordatorios suaves por Telegram.
- **OnCube (`oncube`):** cronómetro personal para cubos de Rubik (`3x3`, `2x2`, `4x4`, `5x5` y `Pyraminx` activables sin borrar tiempos), generación algorítmica extensible de *scrambles* (ejes, movimientos anchos `w` y capas/puntas de Pyraminx), cronómetro local de alta precisión (`performance.now()` + `requestAnimationFrame`) en modal a pantalla completa (táctil + `Space`), métricas `PB`, `Ao5` (en tarjetas y en vivo en el cronómetro) y `Mo3` en historial completo, más guía interactiva.

## Modelo de datos (Supabase Postgres 17)

Todas las tablas con datos de usuario incluyen `user_id` (FK a `auth.users(id) on delete cascade`) y políticas RLS evaluadas con `InitPlan` (`(select auth.uid()) = user_id`).

| Dominio | Tablas principales | RPCs públicas (`security invoker`) |
|---|---|---|
| Núcleo (Shell) | `profiles`, `user_modules`, `telegram_link_codes`, `auth_rate_limits` | — |
| `OnTrack` | `ontrack_types`, `ontrack_series`, `ontrack_items`, `ontrack_alerts`, `ontrack_daily_email_log`, `ontrack_calendar_subscriptions` | `ontrack_seed_default_types()`, `ontrack_get_home_summary()`, `ontrack_recalculate_pending_alerts()` |
| `OnPace` | `onpace_habits`, `onpace_habit_periods`, `onpace_habit_logs`, `onpace_reflection_fields`, `onpace_reflection_entries`, `onpace_months`, `onpace_monthly_goals`, `onpace_monthly_goal_items`, `onpace_notification_log` | `onpace_seed_defaults()`, `onpace_get_home_summary()` |
| `OnCube` | `oncube_puzzles`, `oncube_user_puzzles`, `oncube_solves` | `oncube_seed_defaults()`, `oncube_get_home_summary()`, `oncube_get_puzzle_overview()`, `oncube_get_puzzle_stats(p_puzzle_id)` |

## Edge Functions e integraciones externas

| Función | Verificación JWT | Propósito |
|---|---|---|
| `login-with-username` | Pública (rate-limited) | Resuelve `username -> email` en servidor e inicia sesión sin exponer el correo al cliente. |
| `recover-with-username` | Pública (rate-limited) | Inicia recuperación por código OTP de 6 dígitos vía Gmail SMTP devolviendo correo enmascarado. |
| `telegram-link-code` | JWT obligatorio | Genera código efímero de vinculación `t.me/essenshell_bot?start=<código>`. |
| `telegram-send-test` | JWT obligatorio | Envía un mensaje de prueba al chat vinculado del usuario. |
| `telegram-unlink` | JWT obligatorio | Desvincula `telegram_chat_id` del perfil del usuario. |
| `telegram-webhook` | Secreto `X-Telegram-Bot-Api-Secret-Token` | Procesa `/start <código>` y callbacks inline (`ot:done:<id>`, `ot:omit:<id>`). |
| `ontrack-sync-ics` | JWT obligatorio | Sincroniza manualmente una suscripción `.ics` / `webcal://` con protección SSRF. |
| `ontrack-quick-capture` | JWT obligatorio | Interpreta texto o audio en español mediante Gemini API (`responseSchema` JSON) usando `profiles.timezone` y `ontrack_types` activos para proponer un borrador de `OnTrack`. |
| `cron-heartbeat` | Secreto `X-Cron-Secret` | Invocada cada 2 min por `cron-job.org`: despacha alertas Telegram, caduca diarias, extiende horizonte a 90 días, envía correos diarios (Brevo HTTPS `443`), sincroniza `.ics` cada 12 h, despacha recordatorios de `OnPace` y evita la pausa por inactividad de Supabase Free. |

## Documentos relacionados

- [Decisiones de Arquitectura (ADR)](./architecture-decisions.md)
- [Desarrollo Local](./local-development.md)
- [CI/CD y Despliegue](./ci-cd-and-deployment.md)
- [Runbook y Solución de Problemas](./runbook-and-troubleshooting.md)
- [Definición viva de producto](./app-personal-definicion.md)
