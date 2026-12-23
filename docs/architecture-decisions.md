---
title: Registro de Decisiones de Arquitectura (ADR)
slug: architecture-decisions
description: Decisiones técnicas clave de Essenshell documentadas en formato ADR (contexto, decisión y consecuencias).
---

# Registro de Decisiones de Arquitectura (ADR)

Este documento resume las decisiones técnicas estructurales implementadas en el repositorio. Las decisiones de producto, alcance y su bitácora viva se mantienen en [app-personal-definicion.md](./app-personal-definicion.md).

---

## ADR-001 · Monolito modular en un solo repositorio

- **Estado:** Aceptado
- **Contexto:** Essenshell necesita crecer en módulos personales independientes (`OnTrack`, `OnPace`, `OnCube` y futuros) manteniendo un único desarrollador sin sobrecarga operativa de microservicios ni monorepos complejos (Turborepo/Nx).
- **Decisión:** Estructurar un monolito modular en un solo repo (`src/core/` para el shell, `src/modules/<id>/` registrado estáticamente en `src/modules/registry.ts`, `src/shared/` para UI común). Los módulos nunca leen tablas ajenas; se comunican únicamente mediante interfaces públicas o RPCs de solo lectura.
- **Consecuencias:** Agregar una nueva miniapp tiene fricción mínima y tipado estricto de extremo a extremo. A cambio, los módulos comparten ciclo de despliegue JS/web.

## ADR-002 · Expo (React Native + Web) con EAS Build/Update sin Android Studio

- **Estado:** Aceptado
- **Contexto:** Se requiere app nativa instalable como APK en Android y aplicación web instalable como PWA en Ubuntu, sin instalar Android Studio ni mantener dos frontends separados.
- **Decisión:** Usar Expo SDK 58 con Expo Router (`output: "single"` en web para Vercel), compilación APK en la nube vía EAS Build y despliegue instantáneo de cambios JS vía EAS Update (`runtimeVersion.policy: "appVersion"`). Evitar dependencias nativas prescindibles (por ejemplo `expo-keep-awake` en `OnCube`) para preservar el flujo 100 % OTA.
- **Consecuencias:** Un solo código cubre móvil y web con navegación responsive explícita. Cualquier nueva librería nativa exigirá un nuevo build en EAS y consumirá cuota mensual.

## ADR-003 · Supabase Postgres 17 con aislamiento multiusuario por RLS InitPlan

- **Estado:** Aceptado
- **Contexto:** Aunque nace como app personal, Essenshell soporta múltiples usuarios con aislamiento total de datos desde el primer día y esquemas relacionales distintos por módulo.
- **Decisión:** Usar Supabase (Postgres 17 + Auth) con `user_id` obligatorio en toda tabla de usuario, permisos mínimos por tabla/columna, FKs compuestas donde aplique y políticas RLS usando `(select auth.uid()) = user_id` (patrón InitPlan) verificadas con `supabase db advisors --remote`.
- **Consecuencias:** La seguridad la impone la base de datos y no el cliente, con rendimiento óptimo de evaluación RLS. En plan Free se requiere un cron externo (`cron-heartbeat`) para evitar pausa por inactividad y un flujo externo de respaldos `pg_dump`.

## ADR-004 · Login y recuperación por nombre de usuario vía Edge Functions sin exponer correo

- **Estado:** Aceptado
- **Contexto:** El usuario debe poder entrar o recuperar contraseña escribiendo su correo o su `username` sin crear consultas públicas que filtren correos electrónicos desde el cliente.
- **Decisión:** Implementar `login-with-username` y `recover-with-username` en Edge Functions con `service_role` exclusivamente en servidor y protección de rate-limiting atómico en `public.auth_rate_limits`. La recuperación usa código OTP de 6 dígitos enviado por Gmail SMTP en lugar de *deep links*.
- **Consecuencias:** El correo nunca se expone al cliente y el flujo de recuperación funciona de forma uniforme en APK y web sin configurar enlaces profundos.

## ADR-005 · Bot único de Telegram con webhook verificado por secreto

- **Estado:** Aceptado
- **Contexto:** Las notificaciones locales del teléfono se descartan fácilmente y no dependen del servidor. Se requiere un canal en tiempo real confiable y accionable desde el servidor.
- **Decisión:** Usar un único bot (`@essenshell_bot`) para todos los usuarios y módulos, vinculando `telegram_chat_id` con códigos de un solo uso (`telegram_link_codes`), protegiendo `telegram-webhook` con `X-Telegram-Bot-Api-Secret-Token` y verificando en `_shared/telegram.ts` que el usuario tenga avisos globales activos y el módulo activo sin silenciar.
- **Consecuencias:** Todos los avisos pasan por un solo punto auditable que garantiza no notificar módulos desactivados ni generar avalanchas al reactivarlos.

## ADR-006 · Correo HTML del sistema vía API HTTP de Brevo sobre HTTPS 443

- **Estado:** Aceptado
- **Contexto:** Los puertos SMTP salientes (`25`, `465`, `587`) están restringidos en el runtime de Edge Functions (Deno), impidiendo enviar correos del sistema por SMTP directo, y no se dispone de dominio propio para otros proveedores.
- **Decisión:** Mantener Gmail SMTP exclusivamente para Supabase Auth (códigos OTP) y enviar correos HTML del sistema (como el resumen diario de `OnTrack`) desde `_shared/email.ts` usando la API HTTP de Brevo sobre HTTPS `443` con remitente individual verificado.
- **Consecuencias:** Desbloquea envío confiable multiusuario sin servidor propio, sujeto al límite diario del plan Free de Brevo (300 correos/día).

## ADR-007 · Vigencia de hábitos por tramos semiabiertos `[started_on, ended_on)` en `OnPace`

- **Estado:** Aceptado
- **Contexto:** Los hábitos pueden archivarse y reactivarse múltiples veces dentro de un mismo mes; una sola columna `archived_at` pierde la historia exacta de días vigentes.
- **Decisión:** Modelar `public.onpace_habit_periods` con intervalos semiabiertos `[started_on, ended_on)` mantenidos automáticamente por triggers `SECURITY DEFINER` al crear, archivar o reactivar hábitos con efecto el mismo día local (`onpace_user_today`).
- **Consecuencias:** Tanto la matriz mensual como el gráfico de pulso (incluyendo su línea escalonada de techo diario) y el resumen mensual reflejan con exactitud qué hábitos aplicaban cada día sin alterar meses cerrados.

## ADR-008 · Cronómetro 100 % local (`performance.now()` + `rAF`) en `OnCube`

- **Estado:** Aceptado
- **Contexto:** Un cronómetro de cubos requiere precisión de centésimas, latencia imperceptible al soltar/tocar y cero dependencia de red durante la resolución.
- **Decisión:** Ejecutar el cronómetro en memoria dentro de un `Modal` a pantalla completa (`TimerModal.tsx`) con un subcomponente memoizado `LiveClockDisplay` dirigido por `performance.now()` y `requestAnimationFrame`, listeners de teclado Web en fase `capture`, e inserción en `oncube_solves` únicamente al pulsar **Guardar** (conservando el tiempo intacto para reintento si falla la red).
- **Consecuencias:** Cero llamadas de red durante la toma, sin saltos de renderizado ni interferencia con el `ScrollView` del shell.

## ADR-009 · Captura rápida en lenguaje natural (voz + texto) en `OnTrack` vía Gemini API en Edge Function

- **Estado:** Aceptado
- **Contexto:** Crear una tarea o evento desde el celular llenando manualmente varios selectores introduce fricción cotidiana; se busca dictar o escribir una frase natural sin exponer claves de IA en el cliente, sin acoplar `core/` a `OnTrack` y sin guardar registros a ciegas.
- **Decisión:** Exponer un FAB opcional mediante `ModuleDefinition.QuickAction` (`OnTrackQuickCaptureFab`) renderizado en `Inicio` y dentro de `OnTrack` como `overlay` de `ScreenContainer`. En Android se graba audio ligero `.m4a` con `expo-audio` + `expo-file-system` (subiendo `app.json` a `0.2.0` para EAS Build) y en Web con `MediaRecorder` (`useVoiceRecorder.web.ts`). La Edge Function `ontrack-quick-capture` consulta en servidor `profiles.timezone` y `ontrack_types` activos, llama a Gemini REST API (`gemini-3.5-flash-lite` configurable por `GEMINI_MODEL`, `GEMINI_API_KEY` en secretos) con `responseSchema` JSON estricto, y el cliente sanitiza determinísticamente el borrador (`quickCaptureUtils.ts`) antes de exigir confirmación previa (*human-in-the-loop*) o edición en `ItemFormModal`.
- **Consecuencias:** El cliente nunca toca secretos de IA ni acopla el shell a tablas de `OnTrack`, el formulario manual queda intacto como respaldo ante fallos o límites de cuota, y el soporte de voz nativa en Android requiere un nuevo EAS Build (`0.2.0`) una única vez.

## Documentos relacionados

- [Arquitectura del Sistema](./architecture.md)
- [Definición viva de producto y bitácoras](./app-personal-definicion.md)
