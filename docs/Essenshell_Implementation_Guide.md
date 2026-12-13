---
title: Guía de Implementación Visual (Essenshell)
slug: essenshell-implementation-guide
description: Referencia rápida de tokens de diseño, tipografía Manrope, navegación responsive, paleta categórica y accesibilidad.
---

# Guía de implementación (Essenshell)

Guía breve para usar la marca en la app (Expo / React Native y web).

## 1. Tokens
- Copiar `design-tokens/tokens.ts` al proyecto (por ejemplo `src/core/theme/tokens.ts`).
- Los números son dp en React Native y px en web.
- Elegir tema con `theme('light' | 'dark')`; por defecto seguir el esquema del sistema (`useColorScheme`).
- En web, `tokens.css` expone las mismas variables con el prefijo `--es-` y soporta `data-theme="dark"`.
- No escribir colores a mano en componentes: siempre desde los tokens.

## 2. Fuentes
- Cargar `Manrope-Regular/Medium/SemiBold/Bold.ttf` con `expo-font` antes de ocultar el splash.
- En React Native cada peso es una familia distinta; mapear `fontWeight` a la familia correspondiente.

## 3. Íconos y splash
- Copiar `app-icons/icon-1024.png`, `app-icons/android/*.png` y `splash/*.png` a `assets/brand/` y configurar `app.json` según el README.
- Web: copiar `favicons/*`, `app-icons/apple/apple-touch-icon.png`, `app-icons/pwa/*` y `social/og-image-1200x630.png` a la carpeta pública.

## 4. Navegación
| Ancho | Navegación |
|---|---|
| menos de 600 | Barra inferior de 64, máximo 5 destinos |
| 600 a 1023 | Rail lateral de 76 |
| 1024 o más | Barra lateral de 248 con logo horizontal |

## 5. Colores de tipos del usuario
- Guardar en base de datos solo el **nombre** del color (`verde`, `azul`...), nunca el hex. Así el tema claro u oscuro decide el valor correcto.
- Puntual: barra de color `strong`, texto `text-primary` peso 600.
- Rutina: barra de color `muted`, texto `text-secondary` peso 400.

## 6. Accesibilidad
- Objetivos táctiles de 48 dp como mínimo.
- Anillo de foco: 2 de `focus-ring` con 2 de separación.
- Respetar "reducir movimiento" (`AccessibilityInfo.isReduceMotionEnabled` en React Native, `prefers-reduced-motion` en web).
- Pendiente: probar TalkBack, teclado y tamaños de fuente del sistema en la app real.
