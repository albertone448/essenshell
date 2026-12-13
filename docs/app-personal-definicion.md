---
title: Essenshell — Estado de la Definición de Producto
slug: app-personal-definicion
description: Fuente viva de verdad de producto entre Gemini Notebook e implementación, con decisiones vigentes y bitácoras por módulo.
allow_multiple_h1: true
---

# Essenshell: estado de la definición

Última actualización: 12 de diciembre de 2026

> **Convención de este documento:** Es la fuente única de verdad entre producto (Gemini Notebook) e implementación (Antigravity). Está organizado en bloques independientes: **Parte I (Núcleo y App General)** y un bloque auto-contenido por cada **Módulo**, cada uno con sus propias decisiones, pendientes, descartados y su propia **Bitácora**. Al agregar un módulo futuro o cerrar una etapa técnica, se actualiza únicamente su bloque correspondiente sin mezclar bitácoras.

---

# PARTE I · Núcleo y App General (`Essenshell`)

## Concepto general

**Essenshell, by Albertone.** Software hecho a medida para uso personal de Alberto. Funciona como un "shell" con módulos (secciones) independientes que se van agregando con el tiempo según surjan necesidades. Debe tener código y estructura de nivel profesional, porque podría ir al portafolio.

- Nombre: Essenshell (juego de palabras entre "essential" y "shell"). CONFIRMADO
- Firma: Albertone (por ejemplo `com.albertone.essenshell`, "by Albertone"). CONFIRMADO
- Identidad visual v1.2 (`docs/Essenshell_Brand_Book.pdf`, que incluye ecosistema modular y variantes estacionales): CONFIRMADO
  - Símbolo: monograma A+E **v2**, reconstruido en vector a partir del boceto original elegido (A con vértice ancho y redondeado; E con lomo paralelo a la pierna de la A y una sola ranura). Versión maestra y simplificada. El símbolo v2 está CONFIRMADO; reemplazó a la primera reconstrucción.
  - Color: verde bosque `#1F4A35` sobre marfil `#F6F2E9`, salvia como acento; tema claro y oscuro con contraste WCAG calculado.
  - Paleta categórica de 10 colores (fuerte y tenue) para categorías/tipos creados por el usuario en los módulos.
  - Tipografía: Manrope (OFL) para marca e interfaz.
  - Íconos de interfaz: Lucide.
  - Navegación: barra inferior (menos de 600 px), rail (600 a 1023 px), barra lateral (1024 px o más).
  - Ambientación estacional automática en el Shell (`assets/brand/seasonal/*.svg`, `src/core/theme/seasonal.ts`, `BrandLogo.tsx`, `SeasonalChromeDecor.tsx`): isotipo dinámico `A+E` en `Sidebar`, `Rail`, encabezado móvil de `Inicio` y pantalla `Entrar` + ornamentos vectoriales sutiles (parte superior e inferior del `Sidebar`/`Rail` y detalle/saludo en `Inicio`) sin alterar la paleta base de Essenshell ni el ícono exterior del APK/PWA (`app.json`). Temporadas resueltas automáticamente según la fecha local del usuario (`profiles.timezone` y `profiles.birth_date` opcional `NULL` por defecto): **Año Nuevo** (1–6 ene), **Independencia CR** (10–20 sep), **Cumpleaños** (mes/día igual a `profiles.birth_date`), **Halloween** (25–31 oct) y **Navidad** (1–31 dic). CONFIRMADO
  - Tagline: "Tu espacio. Todo en uno." (alternativa sugerida: "Lo esencial, en su lugar."). PENDIENTE

## Plataformas y stack

| Tema | Decisión | Estado |
|---|---|---|
| Android | APK | CONFIRMADO |
| Computadora (Ubuntu) | Versión web instalada como PWA | CONFIRMADO |
| Frontend | Expo (React Native) con TypeScript, un solo código para Android y web, compilación del APK en la nube con EAS, desarrollo en VS Code sin Android Studio | CONFIRMADO |
| Hosting web | Vercel (export estático de Expo web) | CONFIRMADO |
| Backend | Supabase (Postgres, auth, Edge Functions), sin servidor propio | CONFIRMADO |
| Ambientes de Supabase | Un solo proyecto de Supabase por ahora (plan Free); se podrá separar dev/prod más adelante reutilizando las migraciones versionadas | CONFIRMADO |
| Organización del código | Monolito modular: un repo, cada módulo con su carpeta en app y en base de datos/funciones | CONFIRMADO |
| Usuarios | Multiusuario aislado desde el inicio: login, cada fila con `user_id` y políticas RLS. Cada usuario ve solo lo suyo | CONFIRMADO |
| Cuenta | Cada usuario tiene correo y nombre de usuario (único, sin distinguir mayúsculas, 3–20 caracteres `a-z`, `0-9`, `_`; `NULL` inicialmente al crearse desde el panel hasta asignarlo en `profiles`). Contraseña siempre obligatoria (mínimo 8 caracteres) | CONFIRMADO |
| Login | Se puede entrar con correo o con nombre de usuario, más contraseña | CONFIRMADO |
| Login por usuario (implementación) | Una Edge Function recibe usuario y contraseña, busca el correo en el servidor e inicia sesión. El correo nunca se expone al cliente | CONFIRMADO |
| Sesión | Persistente: se inicia sesión una vez y se mantiene (refresh tokens), en celular (`AsyncStorage` + `AppState`) y en web (`localStorage`) | CONFIRMADO |
| Cambiar contraseña con sesión iniciada | Incluido en Ajustes dentro del shell (`supabase.auth.updateUser`) con verificación de contraseña actual | CONFIRMADO |
| Recuperar contraseña | Flujo de Supabase Auth con código de un solo uso enviado por correo (en vez de link, para evitar deep links en el celular). Respaldo: el administrador puede restablecerla desde el panel de Supabase | CONFIRMADO |
| Correo saliente | SMTP propio con el Gmail personal de Alberto para Auth (códigos de recuperación) y servicio compartido en Edge Functions (`_shared/email.ts`) vía API HTTP de Brevo sobre HTTPS `443` (`BREVO_API_KEY`, remitente verificado sin requerir dominio propio) para correos del sistema | CONFIRMADO |
| Registro | Cerrado (solo por invitación o creado manualmente), sin registro público | CONFIRMADO |
| Modo offline | No por ahora | DESCARTADO |
| Notificaciones | Disparadas por el servidor, no por la app. Cada módulo decide qué y cuándo notificar; el núcleo solo pone la infraestructura (Telegram, correo) | CONFIRMADO |
| Canales de notificación | Telegram es el canal principal en tiempo real para avisos de módulos; adicionalmente el núcleo provee envío de correo HTML vía API HTTP para resúmenes programados opcionales (como el resumen diario de `OnTrack`), respetando la pausa global y el silenciado por módulo | CONFIRMADO |
| Telegram por usuario | Un solo bot para todos. Cada usuario vincula su chat desde la app con un link de un solo uso (`t.me/<bot>?start=<código>`); el servidor guarda su `chat_id`. No se usa número de teléfono | CONFIRMADO |
| Bot de Telegram | Nombre visible `Essenshell`, usuario `@essenshell_bot` (`t.me/essenshell_bot`). Webhook registrado con `secret_token` y `allowed_updates: ["message", "callback_query"]`. Incluye desvincular en Ajustes y respuesta breve ante mensajes que no son `/start <código>` | CONFIRMADO |
| Telegram por módulo | Todos los módulos envían al mismo chat por el servicio del núcleo; cada mensaje indica de qué módulo viene (ej. `[OnTrack]`). Separar se reevalúa si hace falta | CONFIRMADO |
| Programación de avisos | Cron externo (`cron-job.org`, configurado cada 2 minutos) que llama a `cron-heartbeat` protegida con `X-Cron-Secret`. Despacha avisos vencidos, mantiene series y evita la pausa por inactividad de Supabase | CONFIRMADO |
| Respaldos | `pg_dump` semanal automatizado (Postgres 17, esquemas `public` y `auth`, validado con `pg_restore --list`) en repositorio privado separado (`albertone448/essenshell-backups`) con artefactos privados de 90 días de retención | CONFIRMADO |

## Arquitectura entre módulos

- Los módulos pueden relacionarse sin fusionarse. CONFIRMADO
- Regla: un módulo nunca lee las tablas de otro directamente; se comunica por una interfaz pública (funciones o vistas) que el otro módulo expone. CONFIRMADO
- Servicios compartidos en el núcleo (no dentro de un módulo): usuarios, infraestructura de notificaciones (Telegram y correo), selectores compartidos (`DatePickerField`, `TimePickerField`) y el motor de repetición y avisos, para que módulos futuros lo reutilicen. CONFIRMADO
- El motor de repetición y avisos se construyó junto con OnTrack y se moverá al núcleo cuando un segundo módulo lo necesite, no antes. CONFIRMADO
- Estadísticas que crucen módulos se arman con vistas de solo lectura sobre esas interfaces. CONFIRMADO, para después
- Visualmente, todo módulo usa los mismos tokens y componentes y se identifica por nombre e ícono, no por un color propio. Cada módulo puede usar un ícono SVG personalizado (1 solo archivo monocromo con `currentColor`, `viewBox="0 0 24 24"`, sin fondo ni contenedor, con geometría coherente con A+E y peso visual ligero cercano al trazo 1.75 de Lucide), manteniendo Lucide como respaldo. CONFIRMADO

## Pantalla de inicio y gestión de módulos

- Inicio con una **tarjeta por cada módulo activo**, desde la que se entra al módulo. CONFIRMADO
- Cada módulo puede mostrar un resumen dinámico en su tarjeta de Inicio, expuesto por su interfaz pública (`ModuleDefinition.getHomeSummary`). CONFIRMADO
- Barra inferior del celular (máximo 5 destinos): Inicio, módulos favoritos y Ajustes; el resto se abre desde Inicio. En computadora, la barra lateral muestra todos los módulos activos. CONFIRMADO
- Los favoritos son los primeros módulos según el orden que eligió el usuario. CONFIRMADO (marcarlos a mano se puede considerar después)
- Sin módulos activos, Inicio muestra un estado vacío con acceso para activar módulos. CONFIRMADO
- Todos los módulos están disponibles para todos los usuarios; no hay permisos por módulo ni roles. CONFIRMADO
- Cada usuario activa o desactiva los módulos que quiere ver. Un módulo desactivado deja de mostrarse, pero sus datos se conservan; al reactivarlo todo sigue ahí. CONFIRMADO
- En el primer inicio de sesión, la app pregunta qué módulos quiere usar el usuario; puede no elegir ninguno. CONFIRMADO
- Pantalla de gestión de módulos siempre disponible (desde Ajustes e Inicio), tenga o no módulos activos; permite desactivar todos y reordenarlos. CONFIRMADO
- Implementación: tabla `public.user_modules` (`user_id`, `module_id`, `enabled`, `position`, `notifications_muted`), con RLS. CONFIRMADO
- Notificaciones y módulos desactivados/silenciados: un módulo desactivado o silenciado no envía notificaciones (verificado por `_shared/telegram.ts` junto con `profiles.notifications_enabled` antes de enviar); avisos que tocaban mientras estuvo desactivado/silenciado se cancelan para evitar avalanchas al reactivarlo. CONFIRMADO
- Módulos de ejemplo (`example`, `example-second`): retirados del repositorio una vez implementado `OnTrack`. CONFIRMADO

## Estado del Shell (walking skeleton)

- **Completado y verificado (Fases 0 a 6 + integraciones de avisos/horario):** repo privado `albertone448/essenshell`, Expo SDK 58 + Expo Router (web SPA), ESLint + Prettier + Jest ligero (8 suites, 43 pruebas) + GitHub Actions CI, tema claro/oscuro/sistema desde `tokens.ts`, fuentes Manrope, componentes UI base (incluyendo selectores visuales de fecha y hora 12 h), registro central de módulos con soporte de íconos SVG propios y resúmenes en Inicio, navegación responsive, Supabase Postgres 17 + RLS, login con correo o usuario (`login-with-username`), recuperación con código por Gmail (`recover-with-username`), cambio de contraseña y tarjeta colapsable de **Avisos y horario** en Ajustes, bot `@essenshell_bot` con webhook protegido (`message` + `callback_query`), web PWA en Vercel (`https://essenshell.vercel.app`), APK de producción en EAS con OTA (`eas update --channel production`), `cron-heartbeat` cada 2 min en `cron-job.org` y respaldos semanales en `albertone448/essenshell-backups`. CONFIRMADO

## Pendientes y riesgos del Núcleo

- **Pendientes:** Tagline definitivo de Essenshell.
- **Riesgos por verificar:**
  - Límites diarios de envío (Gmail SMTP en Auth y plan Free de Brevo de 300 correos/día) si se suman más usuarios. POR VALIDAR
  - Los correos llegan desde el Gmail personal de Alberto; otros usuarios verían esa dirección como remitente.
  - Accesibilidad en dispositivo real (teclado, TalkBack y tamaños de fuente del sistema). POR VALIDAR

## Descartado en el Núcleo

- Respuestas en texto libre al bot de Telegram con IA.
- Modo offline.
- Roles, panel de administración, cobros y permisos por módulo decididos por un administrador.
- Lanzador de módulos como única pantalla de inicio.
- Login con link mágico o con Google.
- Primera reconstrucción del símbolo A+E (v1), reemplazada por la v2.
- Módulos de ejemplo del shell (`example`, `example-second`), retirados al entrar en producción `OnTrack`.

## Bitácora · Núcleo y App General

- 2026-11-30 · Antigravity · Estándares de código y pruebas: código y commits en inglés (Conventional Commits), textos de UI en español, CI con lint y tipos en GitHub Actions y pruebas unitarias ligeras solo para lógica pura · Evitar fricción y sobreingeniería en el shell · CONFIRMADO
- 2026-12-01 · Antigravity · Bot de Telegram creado: nombre visible `Essenshell`, usuario `@essenshell_bot` · Creado por Alberto en @BotFather durante Fase 0 · CONFIRMADO
- 2026-12-01 · Antigravity · Cierre de Fase 0 (Cuentas y herramientas): verificadas herramientas en Ubuntu (Node v24.22.0, npm 11.19.1, Git 2.43.0 en rama main, gh 2.103.3, eas-cli 27.11.0, supabase 3.4.0 sin Docker, vercel 68.0.0) y cuentas listas (GitHub, Expo, Supabase, Vercel, bot @essenshell_bot con avatar, contraseña de aplicación de Gmail y cron-job.org) · Criterio "listo cuando" de Fase 0 cumplido · CONFIRMADO
- 2026-12-01 · Antigravity · Cierre de Fase 1 (Repositorio y app base): repo privado albertone448/essenshell, Expo SDK 58 + Expo Router (web SPA), ESLint + Prettier + Jest ligero (5 suites, 22 pruebas) + GitHub Actions CI en verde, tema claro/oscuro/sistema desde tokens.ts, fuentes Manrope, componentes UI base accesibles, registro central con 2 módulos de ejemplo y navegación responsive · Criterio "listo cuando" de Fase 1 cumplido · CONFIRMADO
- 2026-12-01 · Antigravity · Ambientes de Supabase: un solo proyecto en plan Free por ahora · Evitar duplicación de cron, respaldos, SMTP y webhook en el shell; las migraciones versionadas permiten separar dev/prod después · CONFIRMADO
- 2026-12-01 · Antigravity · Reglas de cuenta para Fase 2: `username` de 3–20 caracteres (`a-z`, `0-9`, `_`) único (`citext`) y `NULL` inicialmente al crear usuarios desde el panel hasta asignarlo en `profiles`; contraseña mínimo 8 caracteres · Evitar nombres temporales inventados y mantener visibilidad de usuarios sin `username` asignado · CONFIRMADO
- 2026-12-01 · Antigravity · Cierre de Fase 2 (Supabase): proyecto `essenshell` (`us-east-1`, Postgres 17) creado y vinculado por CLI sin Docker (`--remote`); migraciones versionadas `20261201033500` y `20261201034500` aplicadas (`profiles`, `user_modules`, `telegram_link_codes`, trigger `on_auth_user_created`, permisos por columna, RLS optimizado con InitPlan); registro público cerrado, usuario inicial `albertone448` creado y prueba RLS aprobada · Criterio "listo cuando" de Fase 2 cumplido · CONFIRMADO
- 2026-12-01 · Antigravity · Cierre de Fase 3 (Autenticación y sincronización de módulos): cliente Supabase Expo persistente, Edge Functions `login-with-username` y `recover-with-username` desplegadas con rate limiting atómico, SMTP de Gmail con código de 6 dígitos, pantallas de Entrar, Recuperar contraseña, Onboarding de módulos, sincronización con `public.user_modules`, y Perfil + Cambiar contraseña + Cerrar sesión en Ajustes · Criterio "listo cuando" de Fase 3 cumplido · CONFIRMADO
- 2026-12-01 · Antigravity · Cierre de Fase 4 (Telegram): desplegadas las 4 Edge Functions (`telegram-link-code`, `telegram-webhook`, `telegram-send-test`, `telegram-unlink`) y servicio compartido con verificación de módulo activo (`_shared/telegram.ts`), secretos cargados, webhook registrado con `secret_token` y tarjeta de Telegram conectada en Ajustes · Criterio "listo cuando" de Fase 4 cumplido · CONFIRMADO
- 2026-12-01 · Antigravity · Cierre de Fase 5 (Despliegue web PWA en Vercel y APK en EAS): web PWA desplegada en `https://essenshell.vercel.app`, `expo-updates` configurado (`runtimeVersion.policy: "appVersion"`), proyecto EAS `@albertone448/essenshell` y primer APK de producción compilado e instalado · Despliegue web PWA y APK verificados de punta a punta · CONFIRMADO
- 2026-12-01 · Antigravity · Respaldos semanales en repositorio privado separado (`albertone448/essenshell-backups`) con artefactos privados de 90 días · Mantener respaldos y credenciales de BD desacoplados del repositorio de código para poder hacerlo público en portafolio · CONFIRMADO
- 2026-12-01 · Antigravity · Cierre de Fase 6 (Operación) y del Shell (walking skeleton): verificado `eas update --channel production` OTA en el APK instalado junto con cambio de contraseña colapsable; desplegada Edge Function `cron-heartbeat` protegida con `X-Cron-Secret` y configurado cron en `cron-job.org`; ejecutado workflow semanal de respaldos · Shell terminado y listo para construir módulos · CONFIRMADO
- 2026-12-01 · Notebook · Íconos personalizados por módulo: cada módulo admite 1 SVG monocromo propio (`24×24`, `currentColor`, sin fondo, peso ligero) con Lucide como respaldo · Reforzar identidad familiar de Essenshell sin frenar la creación rápida de módulos ni romper equilibrio visual · CONFIRMADO
- 2026-12-01 · Notebook · Canales de notificación en MVP: solo Telegram para avisos de módulos (Gmail SMTP reservado solo para Auth/códigos); notificaciones por correo postergadas para después del MVP · Evitar construir UI y lógica de correo antes de validar puertos SMTP/Resend y mantener enfocado el MVP · CONFIRMADO
- 2026-12-01 · Antigravity · Extensiones del Shell para módulos con avisos: añadidos `profiles.default_alert_time` (`07:00`), `profiles.notifications_enabled` y `user_modules.notifications_muted`; tarjeta colapsable **Avisos y horario** en Ajustes con selector visual de hora 12 h; contrato `ModuleDefinition.getHomeSummary` + íconos SVG propios (`20 px` navegación, `24 px` Inicio); webhook de Telegram actualizado con `allowed_updates: ["message", "callback_query"]`; cron en `cron-job.org` ajustado cada 2 minutos; retirados los módulos de ejemplo (`example`, `example-second`) · Soportar OnTrack y futuros módulos sin acoplar el núcleo · CONFIRMADO
- 2026-12-03 · Antigravity · Identidad visual v1.2 y ambientación estacional automática en el Shell: reemplazado `docs/Essenshell_Brand_Book.pdf` por v1.2, importados los 5 SVGs estacionales en `assets/brand/seasonal/`, añadida columna `profiles.birth_date date null` (`20261204010000_add_profile_birth_date.sql`, 0 advertencias en advisors), implementado motor automático `seasonal.ts` + `SeasonalProvider` (Año Nuevo, Independencia CR, Cumpleaños, Halloween, Navidad), isotipo vectorial dinámico `BrandLogo.tsx` (manteniendo fijo el ícono exterior APK/PWA) y decoración geométrica sutil superior e inferior en `Sidebar`/`Rail` + encabezado de `Inicio` (`SeasonalChromeDecor.tsx`), más `LinkifiedText` compartido para enlaces clicables/copiables · Dar identidad viva y personalizada al shell sin perder sobriedad ni duplicar pantallas · CONFIRMADO
- 2026-12-04 · Notebook · Canal de correo HTML en Edge Functions (`_shared/email.ts`) vía API HTTP de Brevo sobre HTTPS `443` (verificando remitente individual sin dominio propio para soportar múltiples usuarios) · Evitar el bloqueo de puertos SMTP salientes (`25`/`465`/`587`) en Deno manteniendo arquitectura multiusuario · CONFIRMADO
- 2026-12-07 · Antigravity · Revisión integral de UX Writing y microcopy de producto en todo el Shell (`Inicio`, `Entrar`, `Recuperar`, `Onboarding`, `Módulos`, `Ajustes`) y los módulos `OnTrack`, `OnPace` y `OnCube`, sin cambios funcionales: textos más concisos, naturales y estandarizados en español, eliminando jerga técnica/interna (`texto plano`, `RFC 5545`, `IANA`, `Resumen del módulo (más adelante)`) y ejemplos personales quemados en placeholders · Elevar la calidad editorial y coherencia de la interfaz a nivel de producto de portafolio · CONFIRMADO
- 2026-12-07 · Antigravity · Terminología visible en UI: renombrados los textos visibles al usuario de `módulo(s)` a `miniapp(s)` (`Miniapps`, `Gestionar miniapps`, `Tus miniapps activas`, `MINIAPPS`, concordancia femenina), manteniendo `modules` / `módulos` intacto a nivel técnico interno (carpetas, rutas, BD y arquitectura) · Usar un término más cercano, natural y reconocible para el usuario final · CONFIRMADO

---

# PARTE II · Módulo 1: `OnTrack` (Tareas, eventos y recordatorios)

## 1. Identidad e integración con el Shell

- **Nombre e ID del módulo:** `OnTrack` (ID técnico: `ontrack`). CONFIRMADO
- **Descripción corta en gestión de módulos:** *"Tareas, eventos y recordatorios"*. CONFIRMADO
- **Propósito:** mezcla personalizada de Google Calendar y Google Tasks para mantenerse al día con tareas puntuales, eventos, rutinas y series recurrentes mediante avisos relativos por Telegram. CONFIRMADO
- **Ícono del módulo (`ontrack-icon.svg`):** importado en `assets/brand/modules/ontrack-icon.svg` y renderizado mediante `src/modules/ontrack/OnTrackIcon.tsx` con `react-native-svg` y color del tema (`20 px` en navegación, `24 px` en tarjeta de Inicio). CONFIRMADO
- **Resumen en tarjeta de Inicio (expuesto por interfaz pública):** implementado vía RPC de solo lectura `public.ontrack_get_home_summary()` y consumido por `HomeScreen` mediante `ModuleDefinition.getHomeSummary`. Prioriza atrasadas con color semántico de error (ej. `2 atrasadas · 3 para hoy`), luego separa tareas y eventos del día omitiendo ceros (ej. `3 tareas hoy · 1 evento`), y muestra `Al día` cuando hoy está despejado. CONFIRMADO

## 2. Modelo conceptual: Clases, Tipos y Rutina/Puntual

- **Dos clases de elementos:**
  - **Tareas:** accionables; pueden marcarse como `Hechas` u `Omitidas`, y permiten fecha fija, fecha + hora o **sin fecha** (`NULL`). CONFIRMADO
  - **Eventos:** informativos (citas, cumpleaños, parciales); solo se recuerdan, no se marcan como hechos ni se omiten, y **siempre requieren fecha**. CONFIRMADO
- **Tipos personalizados (`Types`):**
  - Guardados en `public.ontrack_types` por usuario (`user_id`): `name`, `color` (guardado por **nombre** de la paleta categórica de 10 colores del Brand Book, nunca hex) y plantilla opcional por defecto (`default_rrule`, `default_time`, `default_alerts`). CONFIRMADO
  - **Agnósticos de clase:** un mismo Tipo (ej. *Universidad*, *Salud*, *Pagos*) sirve indistintamente para Tareas y Eventos. Los Tipos configuran comportamiento pero no agregan campos ni pantallas nuevas. CONFIRMADO
  - **Seed idempotente de 3 Tipos iniciales (`public.ontrack_seed_default_types()`):** se siembran automáticamente la primera vez que el usuario entra a OnTrack (como filas normales editables y ocultables):
    1. **Pagos** (`azul`): repetición mensual, avisos `3 días antes` y `El mismo día` (hora estándar).
    2. **Cumpleaños** (`naranja`): repetición anual, avisos `7 días antes`, `1 día antes` y `El mismo día` (hora estándar).
    3. **Personal** (`violeta`): sin repetición, avisos `1 día antes` y `El mismo día` (hora estándar). CONFIRMADO
  - **Elementos sin Tipo ("Sin tipo"):** el selector de Tipo es opcional; los elementos sin Tipo usan el color neutro/acento de Essenshell respetando la intensidad tenue/fuerte. CONFIRMADO
  - **Edición y ocultado lógico (`soft-archive`) de Tipos:** `name` y `color` se reflejan en vivo en todos los elementos que usan ese Tipo. Si se modifica su plantilla (`default_rrule`, `default_time`, `default_alerts`) y el Tipo tiene elementos activos/pendientes, la app pregunta si aplicar **solo a nuevos** o **también a los pendientes actuales** (sin tocar elementos ya finalizados: hechos, omitidos o pasados). Los Tipos no tienen permiso `DELETE` para clientes; solo se ocultan (`archived_at`) y pueden reactivarse desde *Tipos ocultos*. CONFIRMADO
- **Repetición (`RRULE` RFC 5545):** diaria, semanal, mensual (incluyendo reglas como último día cada 3 meses), anual y personalizada, evaluada con `rrule@2.8.1` sobre fechas civiles UTC. En el MVP no hay excepciones por ocurrencia individual. CONFIRMADO
- **Clasificación automática `Rutina` vs. `Puntual` (solo lectura, sin sobreescritura manual):**
  - Se deriva estrictamente de la frecuencia de repetición: **diaria** y **semanal** son **Rutina**; **mensual**, **trimestral**, **anual** y **sin repetición** son **Puntual**. En el formulario se muestra únicamente como etiqueta informativa según la repetición elegida. CONFIRMADO
  - **Canales visuales:** el color identifica el Tipo; la intensidad indica rutina o puntual: **Rutina** usa color en intensidad **tenue** + título en peso `400` con color de texto secundario; **Puntual** usa color en intensidad **fuerte** + título en peso `600` con color de texto principal. CONFIRMADO

## 3. Atrasadas, caducidad, omisión y avisos por Telegram

- **Fecha fija y avisos relativos (predefinidos y personalizados):** la fecha del elemento es fija y soporta múltiples avisos relativos, combinando opciones predefinidas de un toque (`7 días antes`, `3 días antes`, `1 día antes`, `El mismo día`, `1 hora antes`, `30 min antes`, `15 min antes`) con un selector visual inline **`+ Personalizado`** (`cantidad` + unidad: `1–59` minutos, `1–23` horas o `1–99` días antes). CONFIRMADO
- **Hora estándar y hora personalizada por aviso:** `7:00 a. m.` por defecto en la zona horaria local del usuario (`profiles.timezone` y `profiles.default_alert_time`, editable en Ajustes con recálculo automático vía `ontrack_recalculate_pending_alerts()`). Cada aviso basado en **días** (`El mismo día`, `1 día antes`, `3 días antes`, `7 días antes`) hereda la hora estándar (`at_time = null`) pero permite elegir opcionalmente una hora específica (ej. `1 día antes` a las `2:00 p. m.`, que se respeta al cambiar la hora estándar global). Los avisos en **horas o minutos** solo están disponibles cuando el elemento o Tipo tiene una hora fija definida (`due_time` / `default_time`) y se limpian automáticamente si se quita esa hora. CONFIRMADO
- **Caducidad automática de diarias:** las tareas con repetición **diaria** que no se completan en su día caducan (`status = 'expired'`) y desaparecen automáticamente al pasar su día (no pasan a *Atrasadas*). CONFIRMADO
- **Atrasadas persistentes y acción `Omitir`:** las tareas semanales, de menor frecuencia y puntuales vencidas suben a **Atrasadas** con prioridad visual arriba del todo (color semántico de error + etiqueta de tiempo vencido). Cualquier tarea pendiente o atrasada puede marcarse como **Omitida** (*"no se va a hacer"*): pasa a *Finalizadas*, cancela sus avisos pendientes, no suma como `Hecha` y no altera ocurrencias futuras si es recurrente. CONFIRMADO
- **Cancelación y reactivación de avisos:** marcar una tarea como `Hecha` u `Omitida` antes de tiempo cancela los avisos restantes de **esa ocurrencia** (dejando intactas las futuras en series recurrentes). Desmarcarla desde *Finalizadas* reactiva los avisos de esa ocurrencia cuya hora de disparo aún esté en el futuro. CONFIRMADO
- **Mensajes y acciones en Telegram:** formato HTML estructurado optimizado para vistas previas en reloj y notificaciones cerradas: **título en negrita** en la primera línea, bloque citado (`<blockquote>`) indentado con el momento relativo (`Hoy` en la fecha local del usuario, `Mañana` al día siguiente local, o fecha legible en español en cualquier otro caso, más hora en 12 h o `Todo el día`), `Tipo` y cualquier enlace `http(s)://` como `<a href="...">Abrir enlace</a>`, y pie `[OnTrack]` (indicando `Atrasada` o `Evento` cuando aplica) en la última línea. En **Tareas**, incluye dos botones inline en la misma fila: **`✓ Hecho`** (`ot:done:<id>`) y **`Omitir`** (`ot:omit:<id>`); ambos actualizan estado, cancelan avisos restantes de esa ocurrencia y editan el mensaje removiendo los botones. Eliminar requiere entrar a la app. En **Eventos**, el mensaje es solo informativo (sin botones). CONFIRMADO
- **Resumen diario opcional por correo (`ontrack_daily_email_enabled`):** interruptor opcional en `Ajustes → Avisos y horario` (**desactivado por defecto**). Cuando está activo (y `profiles.notifications_enabled = true` y `OnTrack` activo sin silenciar), `cron-heartbeat` envía **un único correo HTML al día** a la hora estándar del usuario (`profiles.default_alert_time` en `profiles.timezone`) con idempotencia en `public.ontrack_daily_email_log`. Excluye tareas diarias (`is_daily`) para evitar ruido repetitivo y organiza el correo en tres bloques jerárquicos: **Atrasadas** (tareas vencidas no diarias), **Para hoy** (tareas puntuales y eventos destacados) y **Rutinas de hoy** (bloque separado más tenue al final para las tareas semanales del día), manteniendo la estética de Essenshell; si no hay pendientes elegibles, envía el mensaje tranquilo (*"De momento no hay nada programado para hoy · Estás al día"*). CONFIRMADO

## 4. Arquitectura de pantallas e interacción (Mobile + Web)

- **Navegación interna:**
  - Selector superior `[ Lista | Calendario ]` (sin segunda barra inferior en móvil).
  - Accesos secundarios **`Recurrentes`**, **`Tipos`** y **`Calendarios`**: visibles en el encabezado en web/tablet (`≥ 600 px`) y agrupados dentro de un botón compacto **`⋯`** junto al título en móvil (`< 600 px`) para liberar espacio vertical. CONFIRMADO
  - **Filtro por `Tipo` (compartido entre `Lista` y `Calendario`):** permite seleccionar uno o varios Tipos activos (más *Sin tipo* cuando aplica) o volver a *Todos*. En web/tablet (`≥ 600 px`) se muestra como una fila compacta de chips con punto de color debajo de los controles; en móvil (`< 600 px`) se agrupa en un botón compacto de filtro junto a **`⋯`** en el encabezado (con contador activo y panel desplegable + píldora descartable al cerrarlo para no consumir altura vertical). CONFIRMADO
  - Botón principal **`Nuevo`**: al tocarlo se reemplaza en ese mismo espacio por **`Tarea`**, **`Evento`** y un botón compacto **`X`** para cancelar. CONFIRMADO
- **Vista `Lista` (scroll único con 5 secciones jerárquicas):**
  1. **Atrasadas** (solo si hay ≥ 1; acento semántico de error y tiempo vencido; las instancias vencidas de una serie siguen mostrándose aquí).
  2. **Hoy** (tareas y eventos juntos; primero con hora fija en orden cronológico y luego todo el día, priorizando `Puntual` sobre `Rutina`).
  3. **Próximos** (agrupado por día con horizonte de **7 días** y botón para expandir más adelante).
  4. **Sin fecha** (bloque fijo colapsable debajo de *Próximos*, solo para tareas sin día).
  5. **Finalizadas** (colapsada por defecto, ordenada de más reciente a más antigua, agrupando tareas **Hechas** y **Omitidas** con opción de revertir cualquiera de los dos estados).
  - **Deduplicación de series recurrentes y regla de diarias en `Lista`:** entre los elementos pendientes con `due_date >= hoy` que pertenecen a una serie (`series_id !== null`), `Lista` (incluyendo *Hoy*, *Próximos* y *Ver más adelante*) muestra únicamente la **próxima ocurrencia más cercana** por serie (semanal, mensual o anual); al marcarla como hecha u omitida emerge automáticamente la siguiente. Para series **diarias (`FREQ=DAILY`)**, solo se muestra su ocurrencia pendiente cuando `due_date <= hoy` (ocultando ocurrencias futuras en *Próximos* y *Ver más adelante* hasta cruzar medianoche). La vista **Calendario** sigue mostrando todas las ocurrencias elegibles del horizonte de 90 días. CONFIRMADO
- **Anatomía e interacción por fila (`ItemRow`):**
  - **Tarea:** *checkbox* táctil (`48×48 dp`) en color del Tipo (fuerte/tenue según puntual/rutina, o error si está atrasada). Tocarlo marca/desmarca.
  - **Evento:** barra vertical del color del Tipo (sin *checkbox*).
  - **Centro:** título (`600` puntual / `400` rutina) + sublínea `[Hora si tiene] · [Tipo]` e indicadores discretos de notas/repetición.
  - **Detalle:** tocar el cuerpo de la fila abre la hoja/modal de detalle con notas completas, avisos y botones **Editar**, **Omitir** (en tareas pendientes/atrasadas), **Volver a pendiente** (en finalizadas) y **Eliminar**. CONFIRMADO
- **Vista `Calendario` (enfocada en elementos `Puntual` y compromisos recurrentes):**
  - **Regla de visibilidad:** excluye tareas sin fecha y **excluye las `Tareas` diarias (`is_daily`)** en todo el calendario (alineado con el resumen diario por correo). En la vista de detalle del día y en `Semana`, separa arriba los elementos **`Puntual`** (`Tareas` y `Eventos`) + **`Eventos` de `Rutina`**, y abajo en un bloque discreto **`RUTINAS`** las **`Tareas` semanales de `Rutina`**.
  - Subselector `Mes | Semana` y navegación `< Hoy >`.
  - **Mes:** cuadrícula `Lun`–`Dom` donde **únicamente los elementos `Puntual` dibujan puntos de color** (hasta 3 puntos por Tipo + `+N` si hay más, más marcador sutil de error si hay atrasadas), evitando que rutinas semanales saturen la vista previa del mes. Al seleccionar un día, el panel de detalle (debajo en móvil `< 600 px` y lateral derecho en tablet/escritorio `≥ 600 px`) muestra primero lo principal (`Puntual` + `Eventos` de `Rutina`) y debajo las tareas semanales en la sección **`RUTINAS`**.
  - **Semana (sin grilla horaria):** muestra los elementos de cada día con la misma separación (principal arriba, `RUTINAS` abajo) en 7 columnas apiladas en escritorio (`≥ 1024 px`) o tira horizontal superior de 7 días filtrando debajo en móvil (`< 600 px`), reutilizando `ItemRow`. CONFIRMADO
- **Formulario `Nuevo` (`Tarea` o `Evento`) y Edición:**
  - Hoja inferior en móvil, modal centrado en escritorio, en una sola vista compacta con **selectores visuales** (sin escritura manual de fechas u horas):
    1. **Título**.
    2. **Fecha / A partir de:** con `Sin repetición`, el campo se titula **Fecha** (`Hoy`, `Mañana`, mini-calendario visual `Lun`–`Dom`, o `Sin fecha` habilitado solo en `Tarea`); al elegir cualquier repetición cambia dinámicamente a **A partir de** (con `Hoy` por defecto y sin `Sin fecha`).
    3. **Selector opcional de Tipo** (chips con color que precargan repetición, hora y avisos por defecto).
    4. **Ajustes editables:** **Hora** opcional con selector visual 12 h (`1`–`12`, `00`–`59`, `a. m.`/`p. m.`), **Repetición** (`RRULE`) con etiqueta informativa de solo lectura `Rutina` o `Puntual` —y bajo **Semanal**, una fila táctil de **7 chips (`L M X J V S D`)** para elegir uno o varios días (mínimo 1 activo, sincronizado con `A partir de` si no se ha tocado manualmente)—, **Avisos** relativos, y **Notas** en texto plano. CONFIRMADO
- **Pantallas secundarias de gestión:**
  - **`Recurrentes`:** series activas separadas en *Tareas recurrentes* y *Eventos recurrentes* (color de Tipo, Título, regla legible en español, etiqueta `Rutina`/`Puntual` y próxima ocurrencia); permite editar serie (ocurrencias futuras) o eliminarla con confirmación conservando el historial. CONFIRMADO
  - **`Tipos`:** lista con punto de color, nombre y resumen de plantilla; CRUD con los 10 colores categóricos, selector visual de hora 12 h, confirmación de propagación a pendientes actuales, botón ocultar (`soft-archive`) y sección colapsable de *Tipos ocultos*. CONFIRMADO
  - **`Calendarios` (suscripciones `.ics` / `webcal://` externas):** gestión por usuario de feeds públicos de calendario (ej. clubes deportivos en FotMob, calendarios académicos o eventos públicos) con nombre, URL (`webcal://` normalizado a `https://`), **Tipo** opcional, plantilla de **avisos por defecto** y estado activo/pausado. Sincroniza al instante al guardar, permite disparo manual (*Sincronizar ahora*) y se actualiza automáticamente cada **12 horas** desde `cron-heartbeat` dentro del horizonte de **90 días**, conciliando por `UID` (RFC 5545) reprogramaciones o cancelaciones futuras sin alterar eventos pasados (`due_date < hoy`). CONFIRMADO
- **Estados de interfaz:** estados vacíos tranquilos con acceso directo a crear (`Todo al día` en Lista, vista vacía en `Recurrentes`), esqueletos de carga suaves y banner de error con botón *Reintentar*. CONFIRMADO

## 5. Arquitectura técnica implementada y descartados de `OnTrack`

- **Implementación técnica completada (MVP en producción en Supabase):**
  1. **Base de datos y RLS (`supabase/migrations/20261202010000_add_ontrack_schema.sql`):** tablas `ontrack_types`, `ontrack_series`, `ontrack_items` (horizonte móvil de 90 días) y `ontrack_alerts` (cola precalculada con `fire_at TIMESTAMPTZ`), FKs compuestas multiusuario `(id, user_id)`, índices compuestos/parciales, triggers `updated_at`, RLS InitPlan y cero advertencias en `supabase db advisors`.
  2. **RPCs públicas:** `ontrack_seed_default_types()`, `ontrack_get_home_summary()` y `ontrack_recalculate_pending_alerts()`.
  3. **Motor puro compartido:** `rrule@2.8.1` (JS puro compatible con Expo OTA y Deno vía import default CommonJS) + utilidades `dateUtils`, `rruleUtils`, `alertUtils`, `listUtils`, `calendarUtils` y `summaryUtils` cubiertas por Jest (8 suites, 43 pruebas en verde).
  4. **Despacho y webhook:** `cron-heartbeat` (despacho atómico de alertas, caducidad diaria y extensión de horizonte a 90 días, ejecutado cada 2 min desde `cron-job.org`) y `telegram-webhook` (`ot:done:<id>` y `ot:omit:<id>`) desplegados y verificados en vivo con `@essenshell_bot`.
  5. **Código modular:** `src/modules/ontrack/` + `src/shared/ui/DateTimePickers.tsx`, integrado con el shell mediante `src/modules/registry.ts` (único módulo registrado tras retirar los de ejemplo).
- **Pendiente inmediato:** commit/push a `main` (despliegue automático web en Vercel) y publicación OTA (`eas update --channel production`) para actualizar el APK instalado, más ajustes menores que surjan con el uso real diario.
- **Descartado en `OnTrack`:**
  - Compartir tareas o eventos entre usuarios.
  - Campos personalizados por Tipo.
  - Botón "Posponer" y botón "Eliminar" en mensajes de Telegram.
  - Excepciones por ocurrencia individual en series recurrentes (mover solo una instancia).
  - Conteo o seguimiento de rutinas diarias no completadas (corresponde a un eventual módulo de Hábitos).
  - Vista de 1 día en el Calendario (redundante con la vista Lista).
  - Grilla horaria de 24 horas en la vista Semana para el MVP.
  - Sobreescritura manual de la clasificación rutina/puntual.
  - Borrado físico (`DELETE`) de Tipos (reemplazado por ocultado lógico / `soft-archive`).
  - Integración acoplada a APIs deportivas propietarias o equipos predefinidos en código (reemplazada por suscripciones genéricas a enlaces públicos `.ics` / `webcal://` por usuario).
  - Sincronización bidireccional hacia calendarios externos o calendarios privados que requieran OAuth/login.

## 6. Bitácora · Módulo `OnTrack`

- 2026-12-01 · Notebook · Definiciones base del módulo de tareas y eventos: sección dedicada de Recurrentes (sin excepciones en MVP), flujo de creación guiado por Tipo, campo de notas, tareas sin fecha, historial colapsable de Hechas, caducidad automática solo para diarias, estado "omitida" y prioridad visual para atrasadas semanales/puntuales, y retiro del botón "Posponer" en Telegram · Mantener el MVP simple, evitar basura visual en rutinas diarias y no forzar al usuario a marcar como hecha una tarea que no aplicó · CONFIRMADO
- 2026-12-01 · Notebook · Corte automático rutina/puntual: diaria y semanal son rutina; mensual o menos frecuente y sin repetición son puntual · Lo semanal es habitual mientras está vigente, mientras que lo mensual o menos frecuente debe resaltar para no pasarse · CONFIRMADO
- 2026-12-01 · Notebook · Nombre del primer módulo: `OnTrack` · Refleja mantenerse constantemente al día con rutinas, recurrentes y eventos, siguiendo el enfoque de nombres propios en inglés estilo Essenshell · CONFIRMADO
- 2026-12-01 · Notebook · Regla de edición de Tipos en OnTrack: identidad visual (nombre/color) siempre en vivo, y confirmación al usuario para propagar cambios de avisos/hora/repetición a elementos pendientes actuales sin tocar finalizados · Mantener consistencia visual, evitar alterar historial y dar control sin complicar el modelo de datos · CONFIRMADO
- 2026-12-01 · Notebook · Cancelación de avisos al completar antes de tiempo en OnTrack: se cancelan los avisos restantes de esa ocurrencia (sin afectar futuras en recurrentes) y se reactivan los avisos aún futuros si se desmarca · Evitar recordatorios redundantes de tareas ya resueltas y proteger ante toques accidentales · CONFIRMADO
- 2026-12-01 · Notebook · Resumen de OnTrack en la tarjeta de Inicio: conteo inteligente por prioridad (atrasadas primero en color de error, luego desglose de tareas y eventos de hoy, o estado "Al día") · Dar visibilidad inmediata de lo urgente desde Inicio sin ocultar tareas atrasadas bajo un conteo genérico · CONFIRMADO
- 2026-12-01 · Notebook · Hora estándar de avisos en OnTrack: 7:00 a. m. por defecto (configurable por usuario con su zona horaria y sobreescribible por Tipo o elemento) para avisos en días y elementos sin hora; avisos en horas/minutos relativos a la hora exacta del elemento · Recibir el panorama del día desde temprano en la mañana y delegar horarios puntuales solo a elementos que lo necesiten · CONFIRMADO
- 2026-12-01 · Notebook · Alcance de vistas de OnTrack en el MVP: Lista y Calendario (Mes + Semana sin grilla horaria) mostrando tareas y eventos unificados; se descarta vista de 1 día y grilla de 24 h · Dar visión global desde el primer lanzamiento sin inflar el esfuerzo de UI responsive ni duplicar la vista diaria · CONFIRMADO
- 2026-12-01 · Notebook · Estructura de la vista Lista en OnTrack: 5 secciones en un solo scroll (Atrasadas, Hoy, Próximos 7 días, Sin fecha colapsable y Finalizadas colapsada) · Mantener todo visible sin sub-pestañas extra, priorizar urgencias y evitar ruido visual de eventos lejanos o tareas completadas · CONFIRMADO
- 2026-12-01 · Notebook · Anatomía de fila y flujo de "Omitir" en OnTrack: acciones destructivas/de omisión dentro de la hoja de detalle y agrupación de Hechas + Omitidas en la sección colapsable "Finalizadas" · Evitar toques accidentales en pantallas móviles de 360 px y permitir deshacer omisiones en cualquier momento sin depender de un toast efímero · CONFIRMADO
- 2026-12-01 · Notebook · Diseño UX/UI de la vista Calendario en OnTrack: subvistas Mes (cuadrícula con hasta 3 puntos por Tipo + detalle abajo/lateral) y Semana sin grilla horaria (7 columnas en escritorio; tira de 7 días que filtra el día seleccionado en móvil) · Mantener alta densidad legible en pantallas de 360 px sin deformar celdas y reutilizar el componente de fila de Lista · CONFIRMADO
- 2026-12-01 · Notebook · Clasificación rutina/puntual estrictamente derivada de la frecuencia (sin sobreescritura manual): diaria/semanal = rutina; mensual o menos frecuente y sin repetición = puntual, mostrada solo como etiqueta informativa · Evitar inconsistencias visuales entre elementos de igual frecuencia y simplificar tanto el formulario como el modelo de datos · CONFIRMADO
- 2026-12-01 · Notebook · Flujo speed-dial (+ Nuevo → Tarea / Evento), Tipos agnósticos de clase, seed de 3 Tipos iniciales (Pagos, Cumpleaños, Personal) y ocultado lógico (soft-archive) en OnTrack · Desacoplar clase mecánica de categoría contextual, evitar pérdida de datos históricos al retirar Tipos en desuso y dar ejemplos útiles desde el primer uso · CONFIRMADO
- 2026-12-01 · Notebook · Cierre de Etapa 5 (UX/UI) de OnTrack: pantallas de gestión Recurrentes y Tipos (con sección colapsable de ocultos) y estados de carga, vacío y error · Completar la especificación visual y de interacción antes de diseñar el modelo de datos en Supabase · CONFIRMADO
- 2026-12-01 · Antigravity · Implementación del MVP de OnTrack (Subfases 1 a 6): migración `20261202010000_add_ontrack_schema.sql` aplicada en producción con cero advertencias, seed idempotente de `Pagos` (`azul`), `Cumpleaños` (`naranja`) y `Personal` (`violeta`, con `1 día antes` y `El mismo día`), motor `rrule@2.8.1` + 43 pruebas Jest, ícono `ontrack-icon.svg` importado, interfaz completa (`Lista`, `Calendario`, `Recurrentes`, `Tipos`, detalle y formulario), resumen en Inicio y Edge Functions (`cron-heartbeat` y `telegram-webhook`) desplegadas y verificadas en vivo · MVP de OnTrack completado de punta a punta · CONFIRMADO
- 2026-12-01 · Antigravity · Refinamiento UX y Telegram de OnTrack: añadido botón inline **Omitir** junto a **Hecho** en tareas de Telegram (`ot:omit:<id>`), selectores visuales de fecha (mini-calendario) y hora 12 h (`1`–`12`, `00`–`59`, `a. m.`/`p. m.`), botón **Nuevo** reemplazado en sitio por `Tarea`/`Evento`/`X`, y menú compacto `⋯` en móvil (`< 600 px`) para `Recurrentes` y `Tipos` · Mejorar ergonomía en móvil y permitir omitir tareas directamente desde Telegram · CONFIRMADO
- 2026-12-01 · Antigravity · Mejoras de uso real en OnTrack: repetición semanal multidía (`L M X J V S D` → `FREQ=WEEKLY;BYDAY=...`) en formularios y Tipos, etiqueta dinámica `Fecha` → `A partir de` con sincronización automática del día inicial y regeneración limpia de ocurrencias/avisos al editar series (`ontrackRepository.ts`), formateo natural en español con `y`, y deduplicación de series en `Lista` (`listUtils.ts`, máximo 1 próxima ocurrencia pendiente con `due_date >= hoy` por `series_id`, manteniendo `Atrasadas` y `Calendario` intactos) cubiertos con pruebas unitarias en Jest · Evitar saturar `Lista` con 90 instancias futuras de la misma serie y permitir rutinas semanales de varios días sin escribir `RRULE` a mano · CONFIRMADO
- 2026-12-01 · Antigravity · Ajuste de avisos en OnTrack: restringidos avisos en `minutes`/`hours` solo a elementos y Tipos con hora fija (`AlertsEditor.tsx` + sanitización `sanitizeAlertsForDueTime` en `alertUtils.ts` y `ontrackRepository.ts`, sin tocar BD ni Edge Functions), y habilitada hora personalizada opcional (`at_time`) por aviso basado en `days` con opción para volver a hora estándar, cubierto con pruebas unitarias en Jest · Evitar avisos ambiguos en minutos/horas sobre elementos sin hora fija y dar control fino de horario por aviso individual · CONFIRMADO
- 2026-12-01 · Notebook · Filtrado de visibilidad en `Calendario` de OnTrack: excluir `Tareas` de `Rutina` de todo el calendario, limitar los puntos de la vista previa `Mes` exclusivamente a elementos `Puntual`, y mostrar `Eventos` de `Rutina` junto a `Puntual` al abrir el detalle de un día o en `Semana` · Evitar que tareas repetitivas y eventos semanales saturen los puntos del mes y opaquen entregas, pagos o citas puntuales, conservando visibilidad de compromisos fijos al inspeccionar un día · CONFIRMADO
- 2026-12-01 · Antigravity · Implementación del filtrado de visibilidad en `Calendario` de OnTrack (`calendarUtils.ts`, `CalendarView.tsx` y pruebas en `ontrackUtils.test.ts`): `isEligibleForCalendar` excluye `Tareas` de `Rutina` en todo `Calendario`, `buildMonthGrid` genera puntos/atrasadas solo desde elementos `Puntual`, y `getItemsForCalendarDate` muestra `Puntual` + `Eventos` de `Rutina` en detalle de día y `Semana` · Alineación completa con la decisión de producto y cobertura en Jest · CONFIRMADO
- 2026-12-03 · Antigravity · Mejoras de uso en OnTrack: enlaces clicables y texto seleccionable en notas de detalle (`ItemDetailSheet.tsx` + `LinkifiedText`) y filtrado en `Lista` (`listUtils.ts` + pruebas Jest) para que las series diarias (`FREQ=DAILY`) oculten su ocurrencia futura (`due_date > hoy`) al completarse u omitirse hoy y reaparezcan automáticamente en `Hoy` al cruzar medianoche · Evitar ruido de tareas diarias de mañana en `Próximos` y permitir abrir/copiar enlaces directo desde notas · CONFIRMADO
- 2026-12-04 · Notebook · Avisos relativos personalizados (`+ Personalizado` con selector visual de cantidad y unidad: `1–59` min, `1–23` h, `1–99` días antes) en `AlertsEditor` de OnTrack, manteniendo los presets visibles como acceso rápido y respetando la restricción de hora fija para minutos y horas · Evitar cálculos mentales en intervalos no estándar y prevenir errores de entrada manual en móvil y web · CONFIRMADO
- 2026-12-04 · Antigravity · Implementación de avisos relativos personalizados en OnTrack (`AlertsEditor.tsx`, `alertUtils.ts` y pruebas en `ontrackUtils.test.ts`): añadido selector visual inline `+ Personalizado` sin `TextInput` numérico (columnas táctiles desplazables `1–59` min, `1–23` h, `1–99` días con autoajuste de rango, deduplicación, restricción de `Min`/`Horas` a elementos con hora fija y soporte de `at_time` en días), sin cambios en BD ni Edge Functions · Cobertura completa en Jest y coherencia visual con `DateTimePickers` · CONFIRMADO
- 2026-12-04 · Notebook · Resumen diario opcional de `OnTrack` por correo HTML (desactivado por defecto, enviado a `default_alert_time` con idempotencia en `ontrack_daily_email_log`, incluyendo tareas atrasadas + agenda de hoy o mensaje tranquilo en días vacíos, sin correo nocturno previo) · Evitar spam de correos sueltos durante el día y ofrecer una vista ejecutiva fiel al diseño de Essenshell desde la bandeja de entrada · CONFIRMADO
- 2026-12-04 · Antigravity · Implementación del resumen diario opcional de `OnTrack` por correo HTML: migración `20261204020000_add_ontrack_daily_email.sql` (`profiles.ontrack_daily_email_enabled` + tabla server-only `ontrack_daily_email_log` con 0 advertencias en advisors), interruptor en `Ajustes → Avisos y horario`, servicio compartido `_shared/email.ts` vía API HTTP de Brevo (`443`), motor puro y plantilla HTML/texto Essenshell (`dailyEmailUtils.ts` / `_shared/ontrackDailyEmail.ts`) con pruebas Jest e integración en `cron-heartbeat` desplegada y verificada · Cierre completo del canal de correo diario opcional · CONFIRMADO
- 2026-12-04 · Notebook · Suscripciones a calendarios públicos externos (`.ics` / `webcal://`) en `OnTrack` (`Calendarios`): conciliación automática cada 12 h + disparo manual por `UID` dentro del horizonte de 90 días, heredando `Tipo` y avisos relativos sin modificar eventos pasados · Permitir sincronizar partidos de fútbol y agendas externas cambiantes sin depender de APIs propietarias ni quemar equipos en código · CONFIRMADO
- 2026-12-04 · Antigravity · Implementación de suscripciones `.ics` / `webcal://` (`Calendarios`) en `OnTrack`: migración `20261204030000_add_ontrack_calendar_subscriptions.sql` (`ontrack_calendar_subscriptions` + `subscription_id`/`external_uid` en `ontrack_items`, 0 advertencias en advisors), motor RFC 5545 con protección SSRF e ignorado de sub-bloques `VALARM` (`_shared/icsSync.ts` + `icsUtils.ts` + pruebas Jest), Edge Function `ontrack-sync-ics` + paso 6 en `cron-heartbeat` cada 12 h desplegados y verificados, y UI completa (`Calendarios` en encabezado/menú `⋯`, `SubscriptionsManagerModal.tsx`, indicador de origen en `ItemRow` y `ItemDetailSheet`) · Soporte genérico multiusuario para calendarios externos en producción · CONFIRMADO
- 2026-12-04 · Antigravity · Filtro por `Tipo` en `OnTrack` aplicado en conjunto a `Lista` y `Calendario` (`listUtils.ts`, `OnTrackScreen.tsx`, `ListView.tsx` y pruebas en `ontrackUtils.test.ts`): chips multiselección con color de cada Tipo (+ *Sin tipo* y *Todos*) en fila horizontal compacta en web/tablet (`≥ 600 px`) y botón compacto con panel desplegable junto a `⋯` en móvil (`< 600 px`) · Permitir enfocar la agenda por categoría sin sobrecargar la pantalla móvil · CONFIRMADO
- 2026-12-06 · Notebook · Rediseño estructurado en HTML (`<blockquote>` indentado, `Hoy`/`Mañana` relativos a la fecha local y enlaces `http(s)://` como `Abrir enlace`) para los avisos de `OnTrack` en Telegram · Mejorar legibilidad y jerarquía visual de las notificaciones en `@essenshell_bot` · CONFIRMADO
- 2026-12-06 · Antigravity · Implementación del formato HTML estructurado de `OnTrack` en Telegram (`telegramFormatUtils.ts`, `_shared/ontrackTelegramFormat.ts`, `_shared/telegram.ts` con escape de comillas y respaldo automático a texto plano en HTTP 400, integración en `cron-heartbeat` y re-renderizado HTML completo en `telegram-webhook` al pulsar `Hecho`/`Omitir`, más pruebas Jest en `ontrackUtils.test.ts`) · Burbujas limpias, jerárquicas y seguras en `@essenshell_bot` · CONFIRMADO
- 2026-12-10 · Antigravity · Refinamiento del resumen diario por correo de `OnTrack` (`dailyEmailUtils.ts`, `_shared/ontrackDailyEmail.ts`, pruebas en `ontrackUtils.test.ts` y redespliegue de `cron-heartbeat`): excluidas las tareas diarias (`is_daily`) y separadas las tareas semanales de rutina en un bloque secundario más tenue (`Rutinas de hoy`) al final del correo, dejando arriba **Atrasadas** y **Para hoy** (puntuales y eventos) · Evitar ruido diario en el correo manteniendo visibilidad de compromisos semanales sin opacar lo puntual · CONFIRMADO
- 2026-12-10 · Antigravity · Reordenamiento de avisos de `OnTrack` en Telegram (`telegramFormatUtils.ts`, `_shared/ontrackTelegramFormat.ts`, `ontrackUtils.test.ts` y redespliegue de `cron-heartbeat` + `telegram-webhook`): título en línea 1, fecha/hora en línea 2, tipo/notas/enlace en línea 3 y etiqueta `[OnTrack]` (con `Atrasada`/`Evento` si aplica) al final · Mostrar título en vistas previas de reloj (1 línea) y título + fecha en notificaciones cerradas de Android (2 líneas) sin desplegar · CONFIRMADO
- 2026-12-12 · Antigravity · Alineación del detalle del día en `Calendario` de `OnTrack` con el resumen diario por correo (`calendarUtils.ts`, `CalendarView.tsx` y `ontrackUtils.test.ts`): los puntos de vista previa en `Mes` siguen siendo estrictamente solo `Puntual`, las tareas diarias (`is_daily`) siguen excluidas en todo `Calendario`, y al abrir un día (o en `Semana`) las tareas semanales de rutina aparecen separadas debajo en una sección discreta `RUTINAS` · Mantener la vista mensual limpia y permitir ver todo lo del día al inspeccionarlo, priorizando lo puntual arriba · CONFIRMADO

---

# PARTE III · Módulo 2: `OnPace` (Conciencia mensual y hábitos)

## 1. Identidad e integración con el Shell

- **Nombre e ID del módulo:** `OnPace` (ID técnico: `onpace`). CONFIRMADO
- **Descripción corta en gestión de módulos:** *"Hábitos con intención, pulso diario y registro mensual"*. CONFIRMADO
- **Propósito:** trasladar el sistema personal de hoja mensual de conciencia (matriz de hábitos diarios, curva de pulso, reflexión diaria personalizable, mantra y metas mensuales) sin la fricción de reescribir cada mes ni la culpa de las rachas obligatorias. CONFIRMADO
- **Ícono del módulo (`onpace-icon.svg`):** vector v2 aprobado, importado en `assets/brand/modules/onpace-icon.svg` y renderizado mediante `src/modules/onpace/OnPaceIcon.tsx` con `react-native-svg` y `currentColor` (`20 px` en navegación, `24 px` en tarjeta de Inicio). CONFIRMADO
- **Resumen en tarjeta de Inicio (expuesto por interfaz pública):** implementado vía RPC de solo lectura `public.onpace_get_home_summary()` y consumido por `HomeScreen` mediante `ModuleDefinition.getHomeSummary`. Muestra el conteo directo del día actual (`Hoy: X/Y hábitos` en tono neutro; si el usuario aún no tiene hábitos activos creados, muestra `Sin hábitos activos`). CONFIRMADO

## 2. Reglas de negocio y modelo conceptual

- **Diferencia frente a `OnTrack`:** `OnTrack` gestiona compromisos y tareas obligatorias; `OnPace` registra intenciones diarias y conciencia mensual sin penalizar días en blanco. CONFIRMADO
- **Continuidad entre meses:**
  - **Continuos (heredados automáticamente):** los hábitos diarios activos y los campos de reflexión diaria personalizados (ej. *Hechos relevantes*, *Lo mejor del día*) continúan activos al cambiar de mes sin reescribirse; archivar o desactivar uno conserva intacto el historial de meses anteriores. CONFIRMADO
  - **Propios de cada mes (arrancan limpios el día 1):** la frase/mantra del mes y los bloques de metas mensuales. CONFIRMADO
- **Matriz diaria y gráfico de pulso:** registro diario de hábitos activos (`1` al último día del mes) representado como **celdas cuadradas rellenas** (evocando hoja cuadriculada, sin *checkmarks* tradicionales), acompañado de un gráfico de línea/puntos en **conteo absoluto** (`0` al máximo activo) que se actualiza en vivo al marcar o desmarcar. CONFIRMADO
- **Campos de reflexión diaria personalizables:** cada usuario define qué preguntas o categorías diarias quiere llenar (texto libre por día y categoría). CONFIRMADO
- **Metas mensuales configurables:** bloques creados por mes con dos modalidades:
  - **Con objetivo numérico** (ej. *Álbumes*, meta `3`): precarga $N$ espacios; escribir la descripción es requisito para marcar el *check* (se marca automáticamente al guardar texto y se desmarca si se vacía), permitiendo añadir registros extra por encima de la meta (`+ Agregar`). CONFIRMADO
  - **Sin objetivo numérico** (ej. *Lecturas*, meta abierta): entradas de solo texto sin *checkbox* ni denominador, con opción `+ Agregar`. CONFIRMADO
- **Edición retroactiva, días futuros y cierre mensual:** durante todo el mes en curso se pueden marcar hábitos, editar reflexiones o actualizar metas del día actual y de días anteriores del mismo mes; los **días futuros** (`fecha > hoy`) permanecen estrictamente bloqueados hasta que lleguen. Una vez cerrado el mes y enviado el resumen el día 1, los meses pasados quedan congelados en modo consulta (solo lectura). *(Nota: los registros iniciales en papel de noviembre de 2026 se cargaron por única vez vía script SQL tras desplegar el módulo).* CONFIRMADO
- **Ciclo de vida de hábitos, tramos activos/archivados y base para estadísticas futuras:** los hábitos pueden archivarse y reactivarse múltiples veces a lo largo del tiempo (ej. archivarse el día 10, reactivarse el 15, archivarse el 16 y reactivarse el 20). Crear o activar un hábito surte efecto **el mismo día** (aparece hoy mismo); archivarlo también surte efecto **el mismo día** (desaparece hoy mismo). En la matriz mensual, un hábito aparece solo si tuvo vigencia activa (o registros) en ese mes: los días activos muestran su celda y los días inactivos/archivados no muestran cuadrito; si en un mes completo no estuvo activo en ningún día, se omite por completo en ese mes. Se conservan los registros históricos y se mantiene el bloqueo de días futuros. CONFIRMADO
- **Datos iniciales editables (`onpace_seed_defaults()`):** al activar `OnPace` por primera vez (sin hábitos ni campos previos), se siembra de forma idempotente un conjunto base editable y archivable compuesto por 6 hábitos (`Ejercicio`, `Guitarra`, `Alimentación`, `Lectura`, `Postulaciones`, `Formación`) y 1 campo de reflexión diaria (*Hechos relevantes*). CONFIRMADO
- **Notificaciones por Telegram (sin ruido):**
  - **Recordatorio por día vacío:** un día cuenta como registrado si tiene **al menos 1 hábito marcado** o **al menos 1 campo de reflexión diaria escrito**. Si cierra vacío, a la mañana siguiente (`7:00 a. m.` en la zona horaria del usuario, respetando gracia de primer día) envía un único recordatorio suave. CONFIRMADO
  - **Resumen mensual:** se envía la mañana del **día 1** del mes siguiente (`7:00 a. m.`) con el conteo por hábito activo y el balance de metas del mes cerrado. CONFIRMADO

## 3. Pantallas, flujos e interacciones (Mobile + Web)

- **Encabezado único del módulo:** navegador de mes `< Mes Año >` (topado hasta el mes en curso; meses anteriores muestran indicador de *Solo lectura*) y acceso de gestión **Hábitos y campos** (botón secundario en tablet/escritorio `≥ 600 px`; agrupado en menú compacto `⋯` en móvil `< 600 px`). CONFIRMADO
- **Vista en Tablet y Escritorio (`≥ 600 px` — Doble página abierta en una sola pantalla):**
  - **Columna principal izquierda (~65 %):** arriba el **Gráfico de pulso** (`1` al último día del mes, conteo absoluto `0..N` dibujado con `react-native-svg` y actualizado en vivo al tocar celdas) alineado verticalmente con las columnas de la **Matriz cuadriculada** de hábitos (celdas cuadradas rellenas en acento bosque/salvia; días futuros atenuados y bloqueados). Debajo, el bloque de **Reflexiones diarias** para el día seleccionado (`Hoy` por defecto o cualquier día pasado tocado en la cabecera de la matriz).
  - **Columna lateral derecha (~35 %):** tarjeta del **Mantra del mes** arriba y bloques de **Metas mensuales** debajo (numéricas con *check* automático al escribir + abiertas, con `+ Agregar` y `+ Nueva meta`). CONFIRMADO
- **Vista en Móvil (`< 600 px` — Control segmentado superior `[ Hoy | Mes ]`):**
  - **`Hoy` (vista por defecto — registro rápido):** tira superior compacta de 7 días para navegar entre `Hoy` y días recientes del mes, lista vertical de hábitos con cuadro táctil grande (`48×48 dp`) que se rellena al tocarlo, y debajo los campos de **Reflexión diaria** de ese día.
  - **`Mes` (panorama y metas):** **Mantra del mes** + **Gráfico de pulso** completo + **Matriz cuadriculada** (columna de hábitos fija a la izquierda y *scroll* horizontal suave sobre los días `1..31`) + bloques de **Metas mensuales**. CONFIRMADO
- **Autoguardado sin fricción:** el **Mantra**, las **Reflexiones diarias** y las entradas de **Metas mensuales** se guardan automáticamente con *debounce* (`600 ms`) / al perder foco mostrando un indicador discreto de *Guardado*. CONFIRMADO
- **Pantalla de gestión `Hábitos y campos`:** hoja inferior en móvil / modal en escritorio con dos listas ordenables (**Hábitos diarios** y **Campos de reflexión diaria**) para crear, renombrar, reordenar y archivar lógicamente (`archived_at`) sin alterar meses cerrados. CONFIRMADO
- **Estados de interfaz:** esqueletos de carga suaves al entrar al módulo, banner de error con botón *Reintentar*, y estado vacío tranquilo en metas mensuales (*"Aún no has definido metas para este mes"* + `+ Nueva meta`). CONFIRMADO

## 4. Arquitectura técnica implementada, pendientes y descartados de `OnPace`

- **Implementación técnica completada (MVP en producción):**
  1. **Base de datos y RLS (`20261202020000_add_onpace_schema.sql`, `20261202030000_update_onpace_default_habits.sql`, `20261206010000_add_onpace_habit_periods.sql`):** 9 tablas (`onpace_habits`, `onpace_habit_periods`, `onpace_habit_logs`, `onpace_reflection_fields`, `onpace_reflection_entries`, `onpace_months`, `onpace_monthly_goals`, `onpace_monthly_goal_items`, `onpace_notification_log`), FKs compuestas `(id, user_id)` y `(goal_id, user_id, month_start)`, tramos semiabiertos `[started_on, ended_on)` sincronizados por triggers `SECURITY DEFINER` con efecto el mismo día (`onpace_init_habit_period`, `onpace_sync_habit_periods_on_archive`, `onpace_sync_habit_started_on`), helper `public.onpace_user_today(uuid)` en políticas RLS de escritura y cero advertencias en `supabase db advisors`.
  2. **RPCs públicas e integración con el Shell:** `public.onpace_seed_defaults()`, `public.onpace_get_home_summary()`, registro en `src/modules/registry.ts` con `OnPaceIcon.tsx` (`assets/brand/modules/onpace-icon.svg`).
  3. **Motor puro y UI (`src/modules/onpace/`):** lógica pura cubierta por Jest (`monthUtils`, `pulseUtils`, `goalUtils`, `summaryUtils`), alineación píxel a píxel entre `PulseChart` (`react-native-svg`) y `HabitMatrix` (`onLayout` en `≥ 600 px`; `ScrollView` horizontal único en `< 600 px`) y autoguardado con `useDebouncedSave` (`600 ms` + `flushNow()`).
  4. **Notificaciones en `cron-heartbeat`:** evaluación filtrada por `user_modules`, recordatorio `empty_day` con gracia de primer día e idempotencia en `onpace_notification_log` y resumen mensual `monthly_summary` el día 1.
- **Pendientes:**
  - Ninguno técnico inmediato (hábitos reales y registros históricos de noviembre de 2026 cargados vía script SQL único; estadísticas normalizadas quedan para una iteración futura).
- **Descartado en `OnPace`:**
  - Rachas punitivas (*streaks*) o conteos de "días fallados".
  - Recordatorios insistentes durante el día.
  - Clonación manual de hábitos cada inicio de mes.
  - Edición de meses cerrados o marcado de días futuros desde la interfaz.
  - Columna booleana redundante en `onpace_monthly_goal_items`.

## 5. Bitácora · Módulo `OnPace`

- 2026-12-01 · Notebook · Cierre de Etapa 1 (Descubrimiento) de `OnPace` (nombre PROPUESTO): continuidad de hábitos y campos de reflexión entre meses, mantra y metas mensuales configurables (numéricas con check ligado al texto o abiertas), recordatorio matutino solo ante días vacíos y resumen mensual el día 1 · Trasladar el sistema de hoja mensual en papel eliminando la fricción de reescribir cada mes y manteniendo un enfoque de conciencia sin culpa · CONFIRMADO (reglas) / PROPUESTO (nombre)
- 2026-12-01 · Notebook · Regla de edición retroactiva y resumen en tarjeta de Inicio de `OnPace`: edición libre dentro del mes en curso y meses pasados congelados en solo lectura tras el cierre y resumen del día 1; tarjeta de Inicio mostrando `Hoy: X/Y hábitos` en tono neutro (`Sin hábitos activos` si aún no hay hábitos creados) · Permitir ponerse al día durante el mes sin presión horaria, mantener íntegro el historial de meses cerrados y ofrecer un resumen minimalista en 1 línea · CONFIRMADO
- 2026-12-01 · Notebook · Cierre de Etapa 3 (Investigación) de `OnPace`: adopción de celdas cuadradas rellenas (sin *checks*), curva de pulso en conteo absoluto y dualidad responsive (doble página mensual completa con gráfico en vivo en escritorio/tablet vs. ingreso ágil día a día + vista de consulta mensual en móvil) · Trasladar la experiencia de cuaderno cuadriculado abierto sin sacrificar usabilidad en pantallas de 360 px · CONFIRMADO
- 2026-12-01 · Notebook · Cierre de Etapa 4 (Definición funcional) de `OnPace`: bloqueo de días futuros (`fecha > hoy`), registro atómico con vigencia (`started_on` autoajustable hacia atrás dentro del mes en curso y `archived_at`), *seed* idempotente editable en primer uso y definición de los 6 hábitos personales (`Ejercicio`, `Guitarra`, `Alimentación`, `Lectura`, `Postulaciones`, `Formación`) para carga inicial vía SQL · Evitar registros anticipados, garantizar un denominador histórico exacto para futuras estadísticas y preservar el historial previo de noviembre de 2026 · CONFIRMADO
- 2026-12-01 · Notebook · Cierre de Etapa 5 (UX/UI) de `OnPace`: diseño responsive de doble página abierta en escritorio/tablet (`≥ 600 px`) y flujo `[ Hoy | Mes ]` en móvil (`< 600 px`), autoguardado sin fricción, gestión de hábitos/campos y estados de interfaz · Reproducir la experiencia de cuaderno cuadriculado abierto con actualización en vivo del pulso sin sacrificar usabilidad táctil en 360 px · CONFIRMADO
- 2026-12-01 · Notebook · Confirmación definitiva de nombre `OnPace`, ícono SVG v2 (`onpace-icon.svg`), cierre de Etapa 6 (Diseño técnico) y aprobación de plan MVP (Etapa 7) · Garantizar integridad histórica de meses cerrados, aislamiento multiusuario con cero advertencias de esquema y coherencia visual con la familia Essenshell · CONFIRMADO
- 2026-12-01 · Antigravity · Implementación completa del MVP de `OnPace` (Subfases 1 a 5): migración `20261202020000_add_onpace_schema.sql` aplicada en Supabase con cero advertencias de esquema/RLS, ícono oficial importado en `assets/brand/modules/onpace-icon.svg`, motor puro + pruebas Jest (9 suites / 53 pruebas), registro en `src/modules/registry.ts` con resumen de Inicio (`Hoy: X/Y hábitos`), UI responsive completa (`PulseChart`, `HabitMatrix`, `TodayMobileView`, `DailyReflectionsCard`, `MantraCard`, `MonthlyGoalsCard` y `ManageHabitsFieldsModal`) e integración en `cron-heartbeat` (`empty_day` con gracia de primer día y `monthly_summary` día 1) desplegada en Supabase, Vercel y EAS Update OTA · MVP de OnPace completado de punta a punta · CONFIRMADO
- 2026-12-01 · Antigravity · Refinamiento de datos y UI de `OnPace`: migración incremental `20261202030000_update_onpace_default_habits.sql` actualizando `onpace_seed_defaults()` y migrando los hábitos iniciales a los 6 confirmados (`Ejercicio`, `Guitarra`, `Alimentación`, `Lectura`, `Postulaciones`, `Formación`), expansión del lienzo desktop a `1440 px` (`contentMaxWidth`) con cabecera unificada (`OnPace` + `< Mes Año >` + `Hábitos y campos`) y split `66/34`, rediseño de `HabitMatrix` como cuadrícula limpia (`borderRadius: 3`, sin barra vertical en `hoy`, hover en web y días futuros en `0.4` opacity), `PulseChart` a `120 px` con eje Y entero, líneas guía y relleno de área `0.12`, y eliminación de etiqueta duplicada en `DailyReflectionsCard` · Mejorar densidad visual de cuaderno abierto en escritorio y alinear el seed inicial con los hábitos reales · CONFIRMADO
- 2026-12-02 · Notebook · Carga única de registros históricos de noviembre de 2026 (`11` al `30` de noviembre) vía SQL administrativo en Supabase: 6 hábitos con vigencia desde `2026-11-11`, 43 marcas diarias, 20 hechos relevantes, mantra `Be a Goldfish` y metas mensuales (`Álbumes` 1/3 y `Lecturas` abierta) · Preservar continuidad histórica desde el inicio del cuaderno en papel sin abrir meses cerrados en la UI · CONFIRMADO
- 2026-12-06 · Notebook · Vigencia fluctuante de hábitos en `OnPace` con efecto el mismo día al crear, archivar o reactivar, ocultando celdas en días archivados y omitiendo hábitos inactivos todo el mes · Soportar cambios reales de intención durante el mes (múltiples archivos/reactivaciones) con fidelidad día a día · CONFIRMADO
- 2026-12-06 · Antigravity · Implementación de vigencia por tramos en `OnPace`: migración `20261206010000_add_onpace_habit_periods.sql` (`onpace_habit_periods` con intervalos semiabiertos `[started_on, ended_on)`, backfill, triggers automáticos al crear/archivar/reactivar con efecto el mismo día, `onpace_get_home_summary()` actualizado y 0 advertencias en advisors), cálculo de días vigentes por tramos en `monthUtils.ts`, `pulseUtils.ts`, `HabitMatrix.tsx` (sin cuadro en días inactivos), `TodayMobileView.tsx`, `cron-heartbeat` (`monthly_summary`) y pruebas unitarias en `onpaceUtils.test.ts` · Fidelidad día a día ante múltiples archivos y reactivaciones · CONFIRMADO
- 2026-12-08 · Antigravity · Línea escalonada de techo diario en `PulseChart` de `OnPace` (`pulseUtils.ts`, `PulseChart.tsx` y pruebas en `onpaceUtils.test.ts`): expuestos `activeHabitsCount` por día y `hasVariableCeiling`, dibujando un trazo escalonado tenue alineado a las columnas únicamente cuando el techo de hábitos vigentes cambia durante el mes · Mostrar visualmente el techo real de cada día sin ensuciar meses estables ni introducir puntuación · CONFIRMADO

---

# PARTE IV · Módulo 3: `OnCube` (Cronómetro de cubos de Rubik)

## 1. Identidad e integración con el Shell

- **Nombre e ID del módulo:** `OnCube` (ID técnico: `oncube`). CONFIRMADO
- **Descripción corta en gestión de módulos:** *"Cronómetro, scrambles y tiempos de cubo Rubik"*. CONFIRMADO
- **Propósito:** centralizar la práctica personal de cubos de Rubik dentro de Essenshell con generación algorítmica de *scrambles*, cronómetro local preciso y métricas estándar (`PB`, `Ao5`) sin anuncios, cuentas externas ni fricción. CONFIRMADO
- **Ícono del módulo (`oncube-icon.svg`):** importado en `assets/brand/modules/oncube-icon.svg` y renderizado mediante `src/modules/oncube/OnCubeIcon.tsx` con `react-native-svg` y `currentColor` (`20 px` en navegación, `24 px` en tarjeta de Inicio). CONFIRMADO
- **Resumen en tarjeta de Inicio (expuesto por interfaz pública):** muestra el último tiempo registrado entre los cubos activos del usuario con su cubo y referencia temporal relativa (ej. `3x3 · 21.45 s · hace 3 días`, o `Sin tiempos aún` cuando no hay registros). CONFIRMADO

## 2. Reglas de negocio y modelo conceptual

- **Puzzles soportados en MVP:** `3x3` y `2x2` precargados y activables/desactivables individualmente por usuario (sembrado inicial idempotente), con arquitectura escalable para agregar nuevos puzzles en el futuro sin perder datos históricos al desactivar. CONFIRMADO
- **Ejecución local y persistencia en nube:** cronómetro 100 % local de alta precisión (`performance.now()` + `requestAnimationFrame`), sin cuenta regresiva obligatoria de inspección de 15 s; el usuario inicia cuando termina de mezclar y solo envía a Supabase al confirmar **Guardar** (si pulsa **Descartar** no persiste nada). CONFIRMADO
- **Flujo continuo de sesión:** tanto **Guardar** como **Descartar** dejan al usuario listo en la vista de cronómetro con un nuevo *scramble* para el siguiente intento hasta pulsar **Volver al cubo**, con opción de regenerar el *scramble* actual antes de iniciar. CONFIRMADO
- **Métricas estándar (sin penalizaciones `+2` / `DNF`):** `PB` (mejor tiempo) y `Ao5` (promedio de los últimos 5 descartando mejor y peor) en la vista del cubo; `Mo3` (promedio simple de los últimos 3) reservado solo para el **Historial completo**. Cada registro guarda el *scramble* utilizado y permite eliminarse previa confirmación. CONFIRMADO

## 3. Pantallas, flujos e interacciones (Mobile + Web)

- **Lista de cubos activos:** muestra los cubos activos (`3x3`, `2x2`) con `PB` y `Ao5`, o estado vacío tranquilo; acceso **Cubos** en cabecera (`≥ 600 px`) o menú `⋯` (`< 600 px`). CONFIRMADO
- **Vista del cubo seleccionado:** pantalla limpia sin pestañas internas con tarjetas de `PB` y `Ao5`, botón **Tomar tiempo**, últimos **5** tiempos con borrado confirmado y acceso a **Ver historial completo**. CONFIRMADO
- **Vista de cronómetro continuo:** *scramble* con opción de regenerar antes de iniciar, indicador discreto de `Ao5` actualizado en vivo en la barra superior (oculto durante la toma), controles táctiles (mantener presionado → soltar para iniciar; tocar para detener) y teclado (`Space` con `event.repeat` ignorado y `preventDefault()` → soltar para iniciar; tecla para detener) en modal a pantalla completa, más **Guardar** / **Descartar** directos y **Volver al cubo**. CONFIRMADO
- **Vista de Historial completo:** resume `PB`, `Ao5` y `Mo3`, y lista los tiempos guardados con *scramble* y borrado confirmado. CONFIRMADO
- **Guía de OnCube (`?` flotante):** botón flotante de ayuda visible en lista de cubos, vista del cubo e historial completo (oculto durante la toma) que abre un modal/hoja scrolleable (`GlossaryModal`) explicando con lenguaje claro para cualquier usuario las métricas (`PB`, `Ao5`, `Mo3`), la notación de *scramble* (`U`, `D`, `L`, `R`, `F`, `B` y giros `R`, `R'`, `R2`) y el uso del cronómetro. CONFIRMADO

## 4. Arquitectura técnica, pendientes y descartados de `OnCube`

- **Arquitectura técnica aprobada (Etapa 6):**
  1. **Base de datos y RLS (`supabase/migrations/20261206020000_add_oncube_schema.sql` — APLICADA):** tablas `oncube_puzzles` (`id text primary key` con seed idempotente de `'3x3'` y `'2x2'`, RLS `SELECT` para `authenticated`), `oncube_user_puzzles` (PK compuesta `(user_id, puzzle_id)`, índices en `(puzzle_id)` y `(user_id, enabled, position)`, trigger `updated_at` y RLS InitPlan) y `oncube_solves` (`duration_ms` en `(0, 86400000]`, `scramble` hasta 1000 caracteres, permisos `SELECT`/`INSERT`/`DELETE` para `authenticated`, índices para historial, resumen de Inicio, `PB` y FK, RLS InitPlan), junto con las RPCs `oncube_seed_defaults()`, `oncube_get_home_summary()` (filtrado por cubos activos), `oncube_get_puzzle_overview()` y `oncube_get_puzzle_stats(p_puzzle_id)`, verificadas con `0` advertencias en `supabase db advisors --remote`. CONFIRMADO
  2. **Motor puro y cronómetro:** generador de *scrambles* por ejes (`3x3` en 20 movimientos sin redundancias de cara ni eje; `2x2` en 9–10 movimientos sobre `U`, `R`, `F`) con `rng` inyectable, cálculos `PB`/`Ao5`/`Mo3` y formateo probados con Jest; medición local con `performance.now()` + `requestAnimationFrame` y reintento seguro ante fallo de red al guardar. CONFIRMADO
- **Pendientes:**
  - Ninguno técnico inmediato (ajustes menores tras uso real en Web y APK).
- **Descartado en `OnCube`:**
  - Penalizaciones `+2` y `DNF`.
  - Cuenta regresiva obligatoria de inspección de 15 s.
  - Cubos adicionales de entrada (`4x4`, `5x5`, `Pyraminx`, etc.) y `expo-keep-awake` en el MVP.
  - Modo offline general.

## 5. Bitácora · Módulo `OnCube`

- 2026-12-06 · Notebook · Cierre de Etapas 1 a 6 (Descubrimiento, Definición, Investigación, Definición funcional, UX/UI y Diseño técnico) y aprobación del plan en 6 subfases de `OnCube` (`oncube`): `3x3` y `2x2` activables sin pérdida de datos, *scrambles* algorítmicos guardados, cronómetro local continuo sin inspección de 15 s, `PB` + `Ao5` en vista de cubo, `Mo3` solo en historial completo, último tiempo de cubos activos en Inicio, esquema `oncube_*` con RLS y `performance.now()` + `rAF` · Establecer un cronómetro personal limpio, rápido y escalable dentro de Essenshell sin anuncios ni fricción · CONFIRMADO
- 2026-12-06 · Antigravity · Subfase 1 de `OnCube` completada: migración `20261206020000_add_oncube_schema.sql` aplicada en Supabase con `0` advertencias en `supabase db advisors --remote` (`oncube_puzzles`, `oncube_user_puzzles`, `oncube_solves` y RPCs `oncube_seed_defaults`, `oncube_get_home_summary`, `oncube_get_puzzle_overview`, `oncube_get_puzzle_stats`) · Establecer la base relacional y de seguridad multiusuario antes de la lógica pura y la UI · CONFIRMADO
- 2026-12-06 · Antigravity · Implementación completa del MVP de `OnCube` (Subfases 2 a 6): motor puro con generador de scrambles por ejes (`3x3` y `2x2`), cálculos `PB`/`Ao5`/`Mo3`, formateo y resumen en Inicio cubiertos con Jest (12 suites / 84 pruebas), ícono oficial importado en `assets/brand/modules/oncube-icon.svg` (`OnCubeIcon.tsx`), repositorio `oncubeRepository.ts` + registro en `src/modules/registry.ts`, UI responsive completa (`OnCubeScreen`, `ManagePuzzlesModal`, `PuzzleDetailView`, `FullHistoryView`, `ConfirmDeleteModal`) y cronómetro continuo local a pantalla completa (`TimerModal` con `performance.now()` + `rAF`, táctil y teclado `Space`), desplegado en Vercel y EAS Update OTA (`production`) · MVP de OnCube completado de punta a punta · CONFIRMADO
- 2026-12-07 · Antigravity · Refinamientos UX de `OnCube` en Web y Android: captura de `Space` en fase `capture` + `blur()` inicial en `TimerModal.tsx` (evitando activar "Volver al cubo" en el primer intento en Web), botón flotante `?` con modal **Guía de OnCube** (`GlossaryModal.tsx`) explicando `PB`, `Ao5`, `Mo3`, notación de *scramble* y uso del cronómetro en lenguaje accesible, etiqueta clara `Últimos 5 sin mejor ni peor` y corrección de `ScrollView` nativo en Android (`GlossaryModal` y `ManagePuzzlesModal`), desplegado en Vercel y EAS Update OTA (`production`) · Pulir la experiencia en pruebas reales y hacer comprensible la terminología para cualquier usuario · CONFIRMADO
- 2026-12-07 · Antigravity · `Ao5` en tarjetas de cubos activos y en el cronómetro de `OnCube`: migración `20261208010000_add_oncube_overview_ao5.sql` añadiendo `ao5_ms` a `oncube_get_puzzle_overview()`, actualización de tarjetas en `OnCubeScreen.tsx` (`PB` + `Ao5`) y píldora discreta de `Ao5` en vivo en `TimerModal.tsx` (oculta durante la toma) · Dar visibilidad inmediata del promedio actual tanto al entrar al módulo como durante sesiones continuas · CONFIRMADO

---

# PARTE V · Plantilla para futuros módulos (`# PARTE N · Módulo N: <Nombre>`)

> Cuando se inicie el diseño de un nuevo módulo en Gemini Notebook, copiar esta estructura al final del archivo antes de este bloque:
> - `## 1. Identidad e integración con el Shell`
> - `## 2. Reglas de negocio y modelo conceptual`
> - `## 3. Pantallas, flujos e interacciones (Mobile + Web)`
> - `## 4. Pendientes y descartados del módulo`
> - `## 5. Bitácora · Módulo <Nombre>`
