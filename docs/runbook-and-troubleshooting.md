---
title: Runbook y Solución de Problemas
slug: runbook-and-troubleshooting
description: Guía operativa para diagnosticar y resolver fallos reales en entorno local, Supabase, Edge Functions, Telegram, Brevo, Vercel y EAS.
---

# Runbook y Solución de Problemas

Procedimientos de diagnóstico y mitigación basados en los fallos reales del stack de Essenshell.

## 1. Pruebas Jest fallan con `Node.js detected but native WebSocket not found`

- **Síntoma:** suites como `registry.test.ts` o `navigationUtils.test.ts` fallan al importar `@supabase/supabase-js` (`@supabase/realtime-js`), o `expo lint` advierte `Node.js (v20.x) is outdated`.
- **Causa:** la shell activa está usando Node 20 en lugar de Node 24 LTS.
- **Solución:**

```bash
nvm use 24
node -v   # debe mostrar v24.x
npm test
```

## 2. `supabase db push` falla con `connect ECONNREFUSED 127.0.0.1:54322`

- **Síntoma:** `DbConnectError` intentando conectarse a Postgres local.
- **Causa:** el proyecto no usa Docker local; la CLI de Supabase apunta a local por defecto si no se pasa `--remote`.
- **Solución:**

```bash
supabase db push --remote
supabase db advisors --remote
```

## 3. Advertencias en `supabase db advisors --remote`

- **Síntoma:** aparecen alertas de `rls_disabled_in_public`, `auth_rls_initplan` o `unindexed_foreign_keys` tras añadir una migración.
- **Causa:** tabla pública sin `enable row level security`, uso directo de `auth.uid()` sin subconsulta `(select auth.uid())`, o columna FK sin índice.
- **Solución:** corregir mediante migración SQL y revalidar hasta obtener `0` advertencias de esquema (la única advertencia esperada en plan Free es `auth_leaked_password_protection` a nivel global de Auth).

## 4. `cron-heartbeat` o `telegram-webhook` devuelven `401 Unauthorized` o `403 Forbidden`

- **Síntoma:** `cron-job.org` registra fallo HTTP 401/403 o Telegram no procesa `/start` ni los botones `Hecho`/`Omitir`.
- **Causas probables:**
  1. La función fue redesplegada sin `--no-verify-jwt`, haciendo que el gateway de Supabase exija un JWT de usuario.
  2. El secreto `CRON_SECRET` o `TELEGRAM_WEBHOOK_SECRET` no coincide con el encabezado `X-Cron-Secret` o `X-Telegram-Bot-Api-Secret-Token`.
- **Solución:**

```bash
# Redesplegar sin verificación JWT en el gateway
supabase functions deploy cron-heartbeat --no-verify-jwt
supabase functions deploy telegram-webhook --no-verify-jwt

# Verificar secretos cargados (solo lista nombres, nunca imprime valores)
supabase secrets list
```

## 5. Mensajes de Telegram fallan con HTTP `400 Bad Request`

- **Síntoma:** un aviso de `OnTrack` con caracteres especiales (`<`, `>`, `&`, `"`) no se entrega en HTML.
- **Mitigación integrada:** `_shared/telegram.ts` escapa el HTML y hace respaldo automático a texto plano ante HTTP 400.
- **Verificación:** revisar logs de `cron-heartbeat` o `telegram-webhook` en **Supabase Dashboard → Edge Functions → Logs** y confirmar que `TELEGRAM_BOT_TOKEN` siga vigente.

## 6. Resumen diario por correo de `OnTrack` no llega

- **Lista de verificación:**
  1. En **Ajustes → Avisos y horario**, confirmar que los avisos globales estén activos, que `OnTrack` no esté silenciado y que **Resumen diario de OnTrack por correo** esté activado.
  2. Verificar que el proyecto de Supabase tenga configurados `BREVO_API_KEY` y `BREVO_SENDER_EMAIL` (remitente verificado en Brevo).
  3. Consultar `public.ontrack_daily_email_log` en Supabase para ver si el envío del día quedó en `sent`, `skipped` o `failed` con `error_message`.
  4. Verificar en Brevo que no se haya superado la cuota diaria del plan Free (300 correos/día).

## 7. Proyecto de Supabase pausado por inactividad (plan Free)

- **Síntoma:** errores de red/conexión generalizados en login y consultas tras varios días sin actividad.
- **Causa:** `cron-job.org` dejó de invocar `cron-heartbeat` durante más de 7 días.
- **Solución:** reactivar el proyecto en **Supabase Dashboard** (los datos se conservan intactos) y reactivar el job en `cron-job.org` verificando respuesta `200 OK`.

## 8. Actualización OTA (`eas update`) no aparece en el APK instalado

- **Causas probables:**
  1. La app solo descarga la OTA en el primer arranque y la aplica en el siguiente reinicio: cierra completamente el APK y ábrelo dos veces.
  2. El cambio incluyó un módulo nativo o cambió `version` en `app.json` (`runtimeVersion.policy: "appVersion"`), por lo que el APK viejo tiene un `runtimeVersion` distinto al de la OTA.
- **Solución:** comprobar que `version` en `app.json` coincide con el runtime del APK instalado, o compilar un nuevo APK con `eas build --platform android --profile production`.

## 9. Error `The --environment flag must be set` en `eas update`

- **Síntoma:** `eas update --channel production --non-interactive` falla en modo no interactivo.
- **Solución:** especificar explícitamente `--environment production`:

```bash
eas update --channel production --environment production --message "Descripción" --non-interactive
```

## 10. Falla la validación de documentación (`npm run docs:check`)

- **Síntoma:** el workflow `Docs Check` o `node scripts/validate-docs.mjs` sale con código `1`.
- **Solución:** revisar la línea exacta reportada por el script:
  - Verificar que todo `docs/*.md` abra y cierre frontmatter YAML (`---`) desde la línea 1 con `title`, `slug` en minúsculas con guiones y `description`.
  - Verificar que haya un único `# ` (salvo `allow_multiple_h1: true`).
  - Corregir rutas relativas rotas (`./archivo.md` o `../archivo.md`).

## Documentos relacionados

- [CI/CD y Despliegue](./ci-cd-and-deployment.md)
- [Desarrollo Local](./local-development.md)
- [Arquitectura del Sistema](./architecture.md)
