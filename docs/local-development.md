---
title: Guía de Desarrollo Local
slug: local-development
description: Requisitos, configuración de entorno, comandos reales y flujo diario para desarrollar y probar Essenshell en local sin Docker ni Android Studio.
---

# Guía de Desarrollo Local

Esta guía permite levantar Essenshell desde cero en Ubuntu (o cualquier entorno compatible con Node.js 24) sin instalar Docker ni Android Studio.

## Requisitos previos

| Herramienta | Versión / Nota |
|---|---|
| Node.js | **v24 LTS** (requerido por Expo SDK 58 y WebSocket nativo en Jest con `@supabase/realtime-js`). |
| npm | v11+ (incluido con Node 24). |
| Git & GitHub CLI (`gh`) | Para flujo `testing -> PR -> main`. |
| Supabase CLI | v3.4+ vinculada al proyecto remoto (`--remote`, sin Docker local). |
| EAS CLI | Para compilar APK en la nube y publicar actualizaciones OTA (`eas update`). |

Si usas `nvm`, activa Node 24 antes de correr pruebas o comandos de Expo:

```bash
nvm use 24
node -v
```

## Instalación inicial

1. Clona el repositorio y cambia a la rama de trabajo continuo (`testing`):

```bash
git clone https://github.com/albertone448/essenshell.git
cd essenshell
git checkout testing
```

2. Instala dependencias:

```bash
npm install
```

3. Configura las variables de entorno públicas del cliente:

```bash
cp .env.example .env.local
```

Edita `.env.local` con los valores públicos de tu proyecto de Supabase (disponibles en **Supabase Dashboard → Settings → API**):

| Variable | Uso | Ejemplo ficticio |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | URL base del proyecto Supabase | `https://abcdefghijklmnop.supabase.co` |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave pública cliente (Publishable / Anon) | `sb_publishable_ejemplo_no_secreto` |

> **Seguridad:** nunca coloques claves `service_role`, tokens de Telegram, `BREVO_API_KEY`, `GEMINI_API_KEY` ni contraseñas SMTP en `.env.local` ni en ningún archivo con prefijo `EXPO_PUBLIC_`.

## Ejecución en local

```bash
npm run web      # Abre la versión web SPA en el navegador
npm run start    # Servidor Metro de Expo (Web / Expo Go en celular)
npm run android  # Abre en dispositivo/emulador Android conectado (opcional)
```

## Validaciones y pruebas

Todos estos comandos corresponden exactamente a los scripts definidos en `package.json` y los *quality gates* de CI:

```bash
npm run format:check # Verifica formato Prettier en todo el repo
npm run format       # Aplica formato Prettier automáticamente
npm run lint         # Ejecuta ESLint (expo lint)
npm run typecheck    # Verificación estricta de TypeScript (tsc --noEmit)
npm test             # Ejecuta la suite Jest (lógica pura y registro modular)
npm run docs:check   # Valida frontmatter YAML, H1 y enlaces relativos en docs/
```

## Trabajo con Supabase sin Docker (`--remote`)

El proyecto trabaja directamente contra el proyecto remoto vinculado de Supabase mediante migraciones versionadas en `supabase/migrations/`:

```bash
# Aplicar nuevas migraciones al proyecto remoto
supabase db push --remote

# Verificar seguridad, RLS e índices (debe devolver 0 advertencias de esquema)
supabase db advisors --remote

# Desplegar una Edge Function puntual
supabase functions deploy <nombre-funcion>
```

> Las funciones públicas o invocadas por servicios externos (`login-with-username`, `recover-with-username`, `telegram-webhook` y `cron-heartbeat`) se despliegan con `--no-verify-jwt` porque gestionan su propia autenticación (rate-limit o encabezado secreto).

## Documentos relacionados

- [Arquitectura del Sistema](./architecture.md)
- [CI/CD y Despliegue](./ci-cd-and-deployment.md)
- [Runbook y Solución de Problemas](./runbook-and-troubleshooting.md)
