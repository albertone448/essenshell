# Essenshell: estado de la definición

Última actualización: 1 de diciembre de 2026

## Concepto general

**Essenshell, by Albertone.** Software hecho a medida para uso personal de Alberto. Funciona como un "shell" con módulos (secciones) independientes que se van agregando con el tiempo según surjan necesidades. Debe tener código y estructura de nivel profesional, porque podría ir al portafolio.

- Nombre: Essenshell (juego de palabras entre "essential" y "shell"). CONFIRMADO
- Firma: Albertone (por ejemplo `com.albertone.essenshell`, "by Albertone"). CONFIRMADO
- Identidad visual v1.1 (brand book de 32 páginas y paquete de recursos, 30/11/2026). PROPUESTO, pendiente de revisión de Alberto:
  - Símbolo: monograma A+E **v2**, reconstruido en vector a partir del boceto original elegido (A con vértice ancho y redondeado; E con lomo paralelo a la pierna de la A y una sola ranura). Versión maestra y simplificada. El símbolo v2 está CONFIRMADO; reemplazó a la primera reconstrucción.
  - Color: verde bosque #1F4A35 sobre marfil #F6F2E9, salvia como acento; tema claro y oscuro con contraste WCAG calculado.
  - Paleta categórica de 10 colores (fuerte y tenue) para los tipos creados por el usuario.
  - Tipografía: Manrope (OFL) para marca e interfaz.
  - Íconos de interfaz: Lucide.
  - Navegación: barra inferior (menos de 600), rail (600 a 1023), barra lateral (1024 o más).
  - v1.1 agrega los mockups de Inicio con tarjetas, selección de módulos en el primer inicio de sesión, gestión de módulos e Inicio vacío.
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
| Usuarios | Multiusuario aislado desde el inicio: login, cada fila con user_id y políticas RLS. Cada usuario ve solo lo suyo | CONFIRMADO |
| Cuenta | Cada usuario tiene correo y nombre de usuario (único, sin distinguir mayúsculas, 3–20 caracteres `a-z`, `0-9`, `_`; `NULL` inicialmente al crearse desde el panel hasta asignarlo en `profiles`). Contraseña siempre obligatoria (mínimo 8 caracteres) | CONFIRMADO |
| Login | Se puede entrar con correo o con nombre de usuario, más contraseña | CONFIRMADO |
| Login por usuario (implementación) | Una Edge Function recibe usuario y contraseña, busca el correo en el servidor e inicia sesión. El correo nunca se expone al cliente | CONFIRMADO |
| Sesión | Persistente: se inicia sesión una vez y se mantiene (refresh tokens), en celular (`AsyncStorage` + `AppState`) y en web (`localStorage`) | CONFIRMADO |
| Cambiar contraseña con sesión iniciada | Incluido en Ajustes dentro del shell (`supabase.auth.updateUser`) | CONFIRMADO |
| Recuperar contraseña | Flujo de Supabase Auth con código de un solo uso enviado por correo (en vez de link, para evitar deep links en el celular). Respaldo: el administrador puede restablecerla desde el panel de Supabase | CONFIRMADO |
| Correo saliente | SMTP propio con el Gmail personal de Alberto y una contraseña de aplicación (requiere verificación en dos pasos). Nombre de remitente "Essenshell". Si en el futuro hace falta, se cambia a un dominio propio con Resend | CONFIRMADO |
| Registro | Cerrado (solo por invitación o creado manualmente), sin registro público | CONFIRMADO |
| Modo offline | No por ahora | DESCARTADO |
| Notificaciones | Disparadas por el servidor, no por la app. Cada módulo decide qué y cuándo notificar; el núcleo solo pone la infraestructura (Telegram, correo) | CONFIRMADO |
| Canales de notificación | Telegram (principal) y correo. El usuario elige uno o ambos. Detalle de configuración para después | CONFIRMADO el concepto |
| Telegram por usuario | Un solo bot para todos. Cada usuario vincula su chat desde la app con un link de un solo uso (`t.me/<bot>?start=<código>`); el servidor guarda su chat_id. No se usa número de teléfono | CONFIRMADO |
| Bot de Telegram | Nombre visible `Essenshell`, usuario `@essenshell_bot` (`t.me/essenshell_bot`). Incluye desvincular en Ajustes y respuesta breve ante mensajes que no son `/start <código>` | CONFIRMADO |
| Telegram por módulo | Todos los módulos envían al mismo chat por el servicio del núcleo; cada mensaje indica de qué módulo viene. Separar se reevalúa si hace falta | CONFIRMADO |
| Programación de avisos | Cron externo (por ejemplo cron-job.org) que llama a una Edge Function. También evita la pausa por inactividad de Supabase | CONFIRMADO |
| Respaldos | `pg_dump` semanal automatizado (Postgres 17, esquemas `public` y `auth`, validado con `pg_restore --list`) en repositorio privado separado (`albertone448/essenshell-backups`) con artefactos privados de 90 días de retención | CONFIRMADO |

## Arquitectura entre módulos

- Los módulos pueden relacionarse sin fusionarse. CONFIRMADO
- Regla: un módulo nunca lee las tablas de otro directamente; se comunica por una interfaz pública (funciones o vistas) que el otro módulo expone. CONFIRMADO
- Servicios compartidos en el núcleo (no dentro de un módulo): usuarios, infraestructura de notificaciones (Telegram y correo) y el motor de repetición y avisos, para que módulos futuros lo reutilicen. CONFIRMADO
- El motor de repetición y avisos se construye junto con el to-do y luego se mueve al núcleo, no antes. CONFIRMADO
- Estadísticas que crucen módulos se arman con vistas de solo lectura sobre esas interfaces. CONFIRMADO, para después
- Visualmente, todo módulo usa los mismos tokens y componentes y se identifica por nombre e ícono, no por un color propio. Cada módulo puede usar un ícono SVG personalizado (1 solo archivo monocromo con `currentColor`, `viewBox="0 0 24 24"`, sin fondo ni contenedor, con geometría coherente con A+E y peso visual ligero cercano al trazo 1.75 de Lucide), manteniendo Lucide como respaldo. CONFIRMADO

## Pantalla de inicio

- Inicio con una **tarjeta por cada módulo activo**, desde la que se entra al módulo. CONFIRMADO
- En el shell las tarjetas muestran solo nombre e ícono. Más adelante cada módulo podrá mostrar un resumen en su tarjeta (por ejemplo "3 pendientes hoy"), expuesto por su interfaz pública. CONFIRMADO el concepto; qué resume cada módulo se define con cada módulo
- Barra inferior del celular (máximo 5 destinos): Inicio, módulos favoritos y Ajustes; el resto se abre desde Inicio. En computadora, la barra lateral muestra todos los módulos activos. CONFIRMADO
- Los favoritos son los primeros módulos según el orden que eligió el usuario. CONFIRMADO (marcarlos a mano se puede considerar después)
- Sin módulos activos, Inicio muestra un estado vacío con acceso para activar módulos. CONFIRMADO
- Descartado: lanzador que solo lista módulos (repetiría la navegación).

## Activación de módulos por usuario

- Todos los módulos están disponibles para todos los usuarios; no hay permisos por módulo ni roles. CONFIRMADO
- Cada usuario activa o desactiva los módulos que quiere ver. Un módulo desactivado deja de mostrarse, pero sus datos se conservan; al reactivarlo todo sigue ahí. CONFIRMADO
- Motivo: módulos muy específicos (por ejemplo, ventas del negocio de pan de la mamá de Alberto) no le sirven a otros usuarios; no hace falta prohibirlos, solo que no estorben. CONFIRMADO
- En el primer inicio de sesión, la app pregunta qué módulos quiere usar el usuario; puede no elegir ninguno. (Se hace al primer inicio de sesión porque los usuarios se crean desde el panel de Supabase.) CONFIRMADO
- Pantalla de gestión de módulos siempre disponible (desde Ajustes e Inicio), tenga o no módulos activos. CONFIRMADO
- Se pueden desactivar todos. CONFIRMADO
- Se pueden ordenar; el orden define cómo aparecen en Inicio y la navegación. CONFIRMADO; forma simple de reordenar en el shell, arrastrar y soltar después. PROPUESTO
- Implementación: tabla por usuario (user_id, module_id, enabled, position), con RLS. PROPUESTO
- Que un administrador decida qué módulos ve cada usuario. DESCARTADO (obligaría a introducir roles)

## Notificaciones y módulos desactivados

- Un módulo desactivado no envía notificaciones. CONFIRMADO
- No hay "notificaciones globales": qué, cuándo y a quién notificar es lógica de cada módulo. El núcleo solo ofrece la infraestructura de envío. CONFIRMADO
- La verificación de "módulo activo" la hace el servicio de notificaciones del núcleo antes de enviar, para que la regla sea igual para todos y ningún módulo tenga que reimplementarla. CONFIRMADO
- Avisos que tocaban mientras el módulo estaba desactivado no se envían al reactivarlo; se dan por perdidos para evitar una avalancha de mensajes. CONFIRMADO

## Shell (walking skeleton) antes del to-do

Construir primero el shell vacío pero funcional de punta a punta. CONFIRMADO

Incluye: repo y estructura, TypeScript, linter y formato, navegación base responsive, tema con los tokens de la identidad visual, login con correo o usuario, recuperación de contraseña con código, SMTP con Gmail, migraciones y RLS base, registro de módulos con módulos de ejemplo, Inicio con tarjetas, activación, desactivación y orden de módulos con pregunta en el primer inicio de sesión, bot de Telegram con webhook protegido, vinculación del chat y botón de mensaje de prueba, build del APK con EAS, deploy web en Vercel y respaldo semanal.

Estándares de repositorio y pruebas: código y commits en inglés (Conventional Commits), textos de UI en español, rama principal `main`, CI en GitHub Actions con lint y verificación de tipos, y pruebas unitarias ligeras solo para lógica pura. CONFIRMADO

No incluye: motor de repetición y avisos, resúmenes en las tarjetas de Inicio, ni abstracciones genéricas más allá del registro de módulos.

## Primer módulo: OnTrack (tareas y eventos)

Nombre del módulo: **OnTrack** (CONFIRMADO). Descripción corta en gestión de módulos: *"Tareas, eventos y recordatorios"* (PROPUESTO). Idea: mezcla de Google Calendar y Google Tasks, personalizada, con avisos por Telegram.

- Ícono del módulo (`ontrack-icon.svg`): ya generado y listo para importar desde la ruta local temporal `/home/albertone448/Downloads/OnTrack_Assets` (copiar solo el `.svg` dentro del repositorio al construir el módulo, dejar fuera el PNG de vista previa y retirar esta ruta local del documento una vez importado). CONFIRMADO
- Dos clases de elementos: **tareas** (se marcan como hechas) y **eventos** (citas, cumpleaños; solo se recuerdan). CONFIRMADO
- La fecha del elemento es fija; los avisos son relativos a esa fecha (por ejemplo 7 días antes, 1 día antes, el mismo día). CONFIRMADO
- Varios avisos por elemento. CONFIRMADO
- Repetición: diaria, semanal, mensual, anual, con reglas RRULE (RFC 5545). CONFIRMADO
- **Tipos creados por el usuario desde la app**, guardados como datos y no en el código: nombre, color, clase (tarea o evento), repetición por defecto, avisos por defecto y hora por defecto. Cada usuario tiene los suyos. Al crear la cuenta se generan algunos predefinidos (por ejemplo Cumpleaños, Cita). CONFIRMADO
- El color de un tipo se guarda por nombre (verde, azul...), no por hex, para que cada tema use su valor. PROPUESTO
- Los tipos configuran comportamiento, pero no agregan campos ni pantallas nuevas. Si algo necesita sus propios datos o pantallas, es un módulo. CONFIRMADO
- Flujo de creación: se elige primero el Tipo, que precarga sus valores por defecto (color, clase, repetición, avisos), pero modificables para ese elemento puntual. CONFIRMADO
- Sección dedicada para administrar tareas y eventos recurrentes por separado de la lista del día; en el MVP no se manejan excepciones por ocurrencia individual. CONFIRMADO
- Campo opcional de notas en texto plano por elemento. CONFIRMADO
- Tareas sin fecha permitidas (solo para tareas, no eventos); siempre visibles en vista de lista y excluidas del calendario. CONFIRMADO
- Historial de tareas completadas ("Hechas"): sección colapsable ordenada de más reciente a más antigua, con opción de desmarcar. CONFIRMADO
- Manejo de atrasadas: las tareas diarias caducan y desaparecen automáticamente al pasar su día; las semanales, de menor frecuencia y puntuales permanecen visibles como atrasadas con prioridad visual primero (color semántico de error + etiqueta), con opción de marcarlas como omitidas ("no se hizo") sin marcarlas como hechas. CONFIRMADO
- Botón en el mensaje de Telegram para marcar tareas como hechas (los eventos son solo informativos). CONFIRMADO (botón "Posponer" descartado para el MVP).
- Distinción visual entre **rutina** (lo que se repite con frecuencia) y **puntual** (lo que no se repite o se repite poco, como cumpleaños), para que lo nuevo resalte. CONFIRMADO
- Canales visuales: el color identifica el tipo; la intensidad (tenue o fuerte) indica rutina o puntual; además lo puntual usa texto principal en peso 600 y la rutina texto secundario en peso 400. CONFIRMADO el concepto, PROPUESTO el detalle
- Corte automático rutina/puntual: diaria y semanal se clasifican como **rutina**; mensual, trimestral, anual y sin repetición se clasifican como **puntual** (siempre con opción de cambiarlo a mano). CONFIRMADO
- Vista de calendario como otra forma de ver los mismos datos. CONFIRMADO, para después

## Próximos pasos

- Revisar el brand book v1.1 y el paquete de recursos.
- Construir el shell (con Gemini, usando Essenshell_Contexto_Gemini.md).
- Cuando se diseñe el módulo de tareas: investigación de apps conocidas (Google Calendar, Google Tasks, Todoist, TickTick y similares) sobre cómo organizan, qué tipos de elementos manejan, cómo y cuándo notifican, para decidir qué incluir y qué no.

## Pendientes

- Hora estándar de los avisos (por ejemplo, a qué hora llega "un día antes").
- Si cambiar un tipo afecta a los elementos ya creados o solo a los nuevos.
- Si una tarea completada antes de tiempo cancela sus avisos restantes (suposición: sí).
- Configuración de canales de notificación por usuario y por módulo.
- Qué resumen muestra cada módulo en su tarjeta de Inicio.
- Tagline definitivo.

## Riesgos y cosas por verificar

- Envío de correos desde Edge Functions: puede que algunos puertos SMTP estén bloqueados, lo que haría preferible una API HTTP de correo (como Resend). No afecta los correos de Auth (recuperar contraseña), que Supabase envía con su propia configuración SMTP. POR VALIDAR antes de implementar notificaciones por correo.
- Límites diarios de envío de Gmail: suficientes para uso personal. POR VALIDAR si se suman más usuarios.
- Los correos llegan desde el Gmail personal de Alberto; otros usuarios verían esa dirección como remitente.
- Accesibilidad de la identidad: el contraste está calculado; teclado, TalkBack y tamaños de fuente del sistema están POR VALIDAR en la app real.

## Descartado por ahora

- Respuestas en texto libre al bot con IA.
- Modo offline.
- Compartir tareas o eventos entre usuarios.
- Roles, panel de administración, cobros.
- Permisos por módulo decididos por un administrador.
- Lanzador de módulos como única pantalla de inicio.
- Campos personalizados por tipo.
- Login con link mágico o con Google.
- Primera reconstrucción del símbolo A+E (v1), reemplazada por la v2.
- Botón "Posponer" en mensajes de Telegram (revaluar después del MVP).
- Excepciones por ocurrencia individual en series recurrentes (mover solo una instancia).
- Conteo o seguimiento de rutinas diarias no completadas (corresponde a un eventual módulo de Hábitos).

## Bitácora

- 2026-11-30 · Antigravity · Estándares de código y pruebas: código y commits en inglés (Conventional Commits), textos de UI en español, CI con lint y tipos en GitHub Actions y pruebas unitarias ligeras solo para lógica pura · Evitar fricción y sobreingeniería en el shell · CONFIRMADO
- 2026-12-01 · Antigravity · Bot de Telegram creado: nombre visible `Essenshell`, usuario `@essenshell_bot` · Creado por Alberto en @BotFather durante Fase 0 · CONFIRMADO
- 2026-12-01 · Antigravity · Cierre de Fase 0 (Cuentas y herramientas): verificadas herramientas en Ubuntu (Node v24.22.0, npm 11.19.1, Git 2.43.0 en rama main, gh 2.103.3, eas-cli 27.11.0, supabase 3.4.0 sin Docker, vercel 68.0.0) y cuentas listas (GitHub, Expo, Supabase, Vercel, bot @essenshell_bot con avatar, contraseña de aplicación de Gmail y cron-job.org). Pendiente: ninguno de Fase 0 · Criterio "listo cuando" de Fase 0 cumplido · CONFIRMADO
- 2026-12-01 · Antigravity · Cierre de Fase 1 (Repositorio y app base): repo privado albertone448/essenshell, Expo SDK 58 + Expo Router (web SPA), ESLint + Prettier + Jest ligero (5 suites, 22 pruebas) + GitHub Actions CI en verde, tema claro/oscuro/sistema desde tokens.ts, fuentes Manrope, componentes UI base accesibles, registro central con 2 módulos de ejemplo y navegación responsive (barra inferior, rail, barra lateral) verificados en navegador y Expo Go. Pendiente: conectar persistencia de módulos, Auth y Telegram a Supabase en Fases 2–4 · Criterio "listo cuando" de Fase 1 cumplido · CONFIRMADO
- 2026-12-01 · Antigravity · Ambientes de Supabase: un solo proyecto en plan Free por ahora · Evitar duplicación de cron, respaldos, SMTP y webhook en el shell; las migraciones versionadas permiten separar dev/prod después · CONFIRMADO
- 2026-12-01 · Antigravity · Reglas de cuenta para Fase 2: `username` de 3–20 caracteres (`a-z`, `0-9`, `_`) único (`citext`) y `NULL` inicialmente al crear usuarios desde el panel hasta asignarlo en `profiles`; contraseña mínimo 8 caracteres · Evitar nombres temporales inventados y mantener visibilidad de usuarios sin `username` asignado · CONFIRMADO
- 2026-12-01 · Antigravity · Cierre de Fase 2 (Supabase): proyecto `essenshell` (`us-east-1`, Postgres 17) creado y vinculado por CLI sin Docker (`--remote`); migraciones versionadas `20261201033500` y `20261201034500` aplicadas (`profiles`, `user_modules`, `telegram_link_codes`, trigger `on_auth_user_created`, permisos por columna, RLS optimizado con InitPlan); registro público cerrado, usuario inicial `albertone448` creado, prueba transaccional de 5 reglas RLS/privilegios aprobada y cero advertencias de esquema en `supabase db advisors`. Pendiente: ninguno de Fase 2 · Criterio "listo cuando" de Fase 2 cumplido · CONFIRMADO
- 2026-12-01 · Antigravity · Fase 3: confirmado incluir "Cambiar contraseña con sesión iniciada" en Ajustes, validado almacenamiento de sesión de Supabase para Expo (`AsyncStorage` + `AppState` en móvil, `localStorage` en web) y uso de `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` · Aprobado por Alberto y verificado con docs oficiales y API keys vigentes de Supabase · CONFIRMADO
- 2026-12-01 · Antigravity · Cierre de Fase 3 (Autenticación y sincronización de módulos): cliente Supabase Expo persistente, Edge Functions `login-with-username` y `recover-with-username` desplegadas con rate limiting atómico (`auth_rate_limits`) y permisos explícitos a `service_role`, SMTP de Gmail con plantilla de código de 6 dígitos, pantallas de Entrar, Recuperar contraseña, Onboarding de módulos, sincronización con `public.user_modules`, y Perfil + Cambiar contraseña + Cerrar sesión en Ajustes. Verificado login con usuario (`albertone448`) y correo, recuperación real por Gmail y persistencia en web y Expo Go. Pendiente: ninguno de Fase 3 · Criterio "listo cuando" de Fase 3 cumplido · CONFIRMADO
- 2026-12-01 · Antigravity · Fase 4 (Telegram): confirmado incluir "Desvincular Telegram" en Ajustes y respuesta breve útil del bot ante mensajes que no son `/start <código>` · Aprobado por Alberto al iniciar Fase 4 · CONFIRMADO
- 2026-12-01 · Antigravity · Cierre de Fase 4 (Telegram): desplegadas las 4 Edge Functions (`telegram-link-code`, `telegram-webhook`, `telegram-send-test`, `telegram-unlink`) y servicio compartido con verificación de módulo activo (`_shared/telegram.ts`), secretos `TELEGRAM_BOT_TOKEN` y `TELEGRAM_WEBHOOK_SECRET` cargados en Supabase, webhook registrado con `secret_token` y tarjeta de Telegram conectada en Ajustes. Verificada vinculación real de `@essenshell_bot`, consumo atómico del código (`used_at`), rechazo `401` ante secreto inválido, mensaje de prueba y respuesta breve. Pendiente: ninguno de Fase 4 · Criterio "listo cuando" de Fase 4 cumplido · CONFIRMADO
- 2026-12-01 · Antigravity · Cierre de Fase 5 (Despliegue web PWA en Vercel y APK en EAS): configurado `public/index.html` y `vercel.json` (export SPA con rewrite a `/index.html`, manifest PWA e íconos de marca), corregido acceso estático literal a `process.env.EXPO_PUBLIC_*` para builds de producción (`src/core/supabase/config.ts`), desplegada y verificada la web PWA en `https://essenshell.vercel.app` (login, recarga de rutas internas e instalación en Chrome Ubuntu); configurado `expo-updates` (`runtimeVersion.policy: "appVersion"`), proyecto EAS `@albertone448/essenshell` y `eas.json` (perfiles `preview` y `production` generando APK con `autoIncrement` y variables públicas en EAS); compilado e instalado el primer APK de producción en Android y respaldado el keystore fuera del repositorio. Pendiente: prueba en vivo de publicación OTA con `eas update --channel production` (se puede verificar antes de Fase 6 o en el siguiente cambio de JS) · Despliegue web PWA y APK verificados de punta a punta · CONFIRMADO
- 2026-12-01 · Notebook · Definiciones base del módulo de tareas y eventos: sección dedicada de Recurrentes (sin excepciones en MVP), flujo de creación guiado por Tipo, campo de notas, tareas sin fecha, historial colapsable de Hechas, caducidad automática solo para diarias, estado "omitida" y prioridad visual para atrasadas semanales/puntuales, y retiro del botón "Posponer" en Telegram · Mantener el MVP simple, evitar basura visual en rutinas diarias y no forzar al usuario a marcar como hecha una tarea que no aplicó · CONFIRMADO
- 2026-12-01 · Notebook · Corte automático rutina/puntual: diaria y semanal son rutina; mensual o menos frecuente y sin repetición son puntual (editable a mano) · Lo semanal es habitual mientras está vigente, mientras que lo mensual o menos frecuente debe resaltar para no pasarse · CONFIRMADO
- 2026-12-01 · Notebook · Íconos personalizados por módulo: cada módulo admite 1 SVG monocromo propio (`24×24`, `currentColor`, sin fondo, peso ligero) con Lucide como respaldo · Reforzar la identidad familiar de Essenshell y el nivel de portafolio sin frenar la creación rápida de módulos ni romper el equilibrio visual con la navegación · CONFIRMADO
- 2026-12-01 · Notebook · Nombre del primer módulo: `OnTrack` · Refleja mantenerse constantemente al día con rutinas, recurrentes y eventos, siguiendo el enfoque de nombres propios en inglés estilo Essenshell · CONFIRMADO
- 2026-12-01 · Antigravity · Respaldos semanales en repositorio privado separado (`albertone448/essenshell-backups`) con artefactos privados de 90 días · Mantener respaldos y credenciales de BD desacoplados del repositorio de código para poder hacerlo público en portafolio · CONFIRMADO
- 2026-12-01 · Antigravity · Cierre de Fase 6 (Operación) y del Shell (walking skeleton): verificado `eas update --channel production` OTA en el APK instalado junto con la mejora de cambio de contraseña colapsable con verificación de contraseña actual; desplegada Edge Function `cron-heartbeat` protegida con `X-Cron-Secret` y configurado cron diario en `cron-job.org` (`200 OK` verificado); creado repo privado `albertone448/essenshell-backups` con workflow semanal `postgresql-client-17` (`pg_dump` + validación `pg_restore --list`), ejecutado manualmente con éxito y artefacto `.dump` verificable; actualizado `README.md`. Pendiente: ninguno del shell · Criterios "listo cuando" de Fases 0 a 6 cumplidos; shell terminado y listo para construir `OnTrack` · CONFIRMADO
