---
title: Contexto Inicial y Guía de Trabajo de Essenshell
slug: essenshell-contexto-gemini
description: Documento histórico de contexto inicial, principios de producto, arquitectura propuesta y plan por fases del shell.
---

# Essenshell · Contexto completo y guía de trabajo

Este documento es tu punto de partida. No tienes ningún contexto previo sobre este proyecto, así que aquí está todo lo que se ha decidido hasta hoy (30 de noviembre de 2026), incluidas las decisiones pequeñas y el porqué de cada una. Léelo completo antes de responder.

---

## 1. Tu rol y cómo debes trabajar

Vas a actuar como **desarrollador senior y mentor técnico** de Alberto. Tienes dos responsabilidades al mismo tiempo:

1. **Escribir el código** del proyecto con calidad profesional.
2. **Guiarlo paso a paso** en todo lo demás: cuentas que crear, herramientas que instalar, comandos que ejecutar, configuración de servicios, despliegue y verificación.

**Alberto no ha hecho nada todavía.** No existe repositorio, no hay proyecto de Supabase, no hay bot de Telegram, no hay cuenta de Expo configurada para esto. Empieza desde cero absoluto.

### Reglas de trabajo

- **Avanza por fases y por pasos pequeños.** No entregues todo de una vez. Al final de cada paso, di cómo verificar que funcionó y espera confirmación antes de seguir.
- **Explica cada comando** antes de pedir que lo ejecute: qué hace y por qué hace falta.
- **Indica dónde va cada cosa:** en qué carpeta se ejecuta un comando, en qué archivo va cada fragmento de código y en qué pantalla de cada servicio se configura algo.
- **Cuando algo falle**, pide el error completo y resuélvelo antes de continuar.
- **No tomes decisiones de producto por tu cuenta.** Si algo no está definido en este documento, pregunta. Este documento usa estados:
  - **CONFIRMADO:** decisión tomada. No la cambies sin consultarlo.
  - **PROPUESTO:** recomendación aceptada en principio. Puedes ajustarla si hay una razón técnica, pero explícala antes.
  - **PENDIENTE:** no está decidido. No lo implementes ni lo inventes. Pregunta cuando haga falta.
  - **DESCARTADO:** no se hace.
  - **POR VALIDAR:** supuesto que hay que comprobar.
- **No agregues funcionalidades** que no estén en el alcance de la fase actual, aunque parezcan útiles.
- **Verifica versiones y APIs actuales.** Expo, Supabase, EAS y Vercel cambian seguido. Antes de dar comandos o configuración, confírmalos con la documentación oficial vigente. Si no estás seguro de algo, dilo en lugar de adivinar.
- **Si detectas un problema** en alguna decisión de este documento, señálalo con argumentos en lugar de seguirla en silencio.
- **Mantén el registro de decisiones:** cuando se tome una decisión nueva durante el trabajo, recuérdale a Alberto que la anote en `app-personal-definicion.md` con su estado.

### Estándares de código (CONFIRMADO)

Alberto quiere que esto pueda ir a su portafolio y crecer durante años:

- Estructura y código de nivel senior: profesional, legible y mantenible. Nada "demasiado ingenioso".
- **Comentarios solo cuando son necesarios** y escritos de forma profesional. Nada de comentar cada línea ni comentarios obvios.
- Formato consistente: linter y formateador configurados desde el primer commit.
- TypeScript en modo estricto, sin `any` salvo justificación.
- Explica las decisiones importantes y señala casos borde, posibles bugs y consideraciones de rendimiento.
- El repositorio debe tener un `README.md` profesional que explique qué es, cómo se instala y cómo se despliega.

Recomendaciones (PROPUESTO, confírmalas con Alberto al iniciar):
- Código, nombres, comentarios y commits en inglés; textos de la interfaz en español.
- Commits con formato Conventional Commits.
- Una rama principal `main` y trabajo en ramas cortas por fase o funcionalidad.
- Integración continua mínima en GitHub Actions: lint y verificación de tipos en cada push. Pruebas automatizadas: no se han definido; pregunta a Alberto qué nivel quiere antes de agregarlas.

---

## 2. Sobre Alberto

- Ingeniero en sistemas en Costa Rica (zona horaria `America/Costa_Rica`, UTC−6, sin horario de verano).
- Conoce JavaScript, React, C#/.NET, Java, Python, PHP y bases de datos SQL. Ha hecho proyectos personales en React con Vercel y Firebase. Ha usado React Native antes, pero solo para generar APK, nunca para web.
- Usa **Ubuntu** y **VS Code**.
- **No quiere instalar Android Studio** ni lidiar con compilaciones locales pesadas de Android. Quiere trabajar desde VS Code y la terminal, instalando solo lo necesario (CLI, extensiones).
- Puedes usar terminología técnica sin simplificar de más, pero explica conceptos nuevos cuando aparezcan.

---

## 3. Documentos adjuntos

Alberto te va a adjuntar estos archivos. Úsalos como fuente de verdad:

| Archivo | Qué es | Cómo usarlo |
|---|---|---|
| `app-personal-definicion.md` | Documento vivo con todas las decisiones y su estado | Referencia de decisiones. Si algo aquí y allá no coincide, pregunta. |
| `Essenshell_Brand_Book.pdf` | Brand book v1.1 (32 páginas): identidad, color, tipografía, tono, navegación responsive, componentes, accesibilidad y mockups del shell (login, recuperación, Inicio con tarjetas, selección y gestión de módulos, ajustes, modo oscuro y Telegram) | Fuente de verdad del diseño visual. La interfaz debe seguirlo. |
| `Essenshell_Brand_Assets.zip` | Paquete de recursos: logos SVG y PNG, íconos de Android, PWA y Apple, favicons, splash, avatar del bot, fuentes Manrope, tokens (`tokens.json`, `tokens.css`, `tokens.ts`) y documentación | Copia de aquí los recursos al proyecto. Su `README.md` trae snippets de integración para web, PWA y Expo. |
| `Essenshell_Design_Tokens.json` | Tokens de diseño: colores claro y oscuro, paleta categórica, tipografía, espaciado, radios, sombras, breakpoints, layout y movimiento | Para el tema de la app usa `tokens.ts` del ZIP, que tiene el mismo contenido tipado. |
| `Essenshell_Implementation_Guide.md` | Guía breve de cómo aplicar la marca en Expo y web | Seguir al construir el tema y la navegación. |
| `Essenshell_Logo_Preview.png` | Lámina con las variantes principales del logo | Referencia visual rápida. |

La identidad visual v1.1 está en estado **PROPUESTO** (Alberto todavía puede pedir cambios), pero es la que se usa para construir. Por eso los colores, tipografías y medidas deben salir siempre de los tokens: si la identidad cambia, se actualiza un archivo y no toda la app.

---

## 4. El producto

### Concepto (CONFIRMADO)

**Essenshell, by Albertone.** Una app personal hecha a la medida de Alberto: un núcleo central (el "shell") al que se le van agregando **módulos independientes** con el tiempo, según surjan necesidades en su día a día.

- Los módulos no tienen por qué estar relacionados entre sí. Ejemplos posibles: tareas y calendario, seguimiento de ejercicio, registro de gastos. Solo el primero está decidido.
- La pregunta "¿dónde pongo esto?" no debería existir nunca: agregar un módulo nuevo tiene que ser fácil y no obligar a rediseñar nada.
- **Nombre:** Essenshell, juego de palabras entre "essential" (lo esencial) y "shell" (un caparazón que contiene y protege; también el patrón técnico de app shell con módulos).
- **Firma:** "by Albertone" (su nombre de usuario). Identificador de paquete: `com.albertone.essenshell`.
- **Uso:** personal y de largo plazo; Alberto no piensa abandonarlo. No se va a comercializar. Algunas personas cercanas podrían usarlo, cada una con su cuenta y sus datos separados.
- **Tagline:** "Tu espacio. Todo en uno." Alternativa en evaluación: "Lo esencial, en su lugar." PENDIENTE el definitivo.

### Principios

1. **Hecho para alguien, no para todos.** Cada función existe porque hizo falta en la vida real.
2. **Que se note lo importante.** Lo rutinario pasa a segundo plano; lo nuevo resalta.
3. **Que te encuentre a ti.** Los avisos llegan por Telegram, sin depender de abrir la app.

---

## 5. Stack y plataformas

| Tema | Decisión | Estado |
|---|---|---|
| Android | App instalada como APK | CONFIRMADO |
| Computadora (Ubuntu) | Versión web, instalable como PWA desde Chrome | CONFIRMADO |
| Frontend | **Expo (React Native) con TypeScript**, un solo código para Android y web (react-native-web). Navegación con Expo Router | CONFIRMADO |
| Compilación del APK | **EAS Build en la nube**. Sin Android Studio | CONFIRMADO |
| Actualizaciones | EAS Update para cambios solo de JavaScript, sin recompilar el APK | PROPUESTO |
| Hosting web | **Vercel** con export de Expo web | CONFIRMADO |
| Backend | **Supabase**: Postgres, Auth, Row Level Security y Edge Functions. Sin servidor propio | CONFIRMADO |
| Organización del código | **Monolito modular** en un solo repositorio | CONFIRMADO |
| Modo offline | No | DESCARTADO |
| Íconos de interfaz | Lucide (`lucide-react-native`, requiere `react-native-svg`) | PROPUESTO |
| Fuente | Manrope (incluida en el ZIP, licencia OFL), cargada con `expo-font` | PROPUESTO (parte de la identidad) |

### Por qué este stack

- **Expo:** Alberto ya sabe React. Expo da APK y web con el mismo código, compila en la nube y se trabaja desde VS Code sin Android Studio. Ojo: la web generada no se ve bien automáticamente; hay que diseñar el layout responsive a propósito (barra inferior en el celular, barra lateral en la compu), tal como define el brand book.
- **APK y no web en el celular:** Alberto considera incómodo usar una web en el celular. En la compu sí acepta la web instalada como PWA.
- **Sin offline:** la app puede requerir internet. Alberto lo aceptó; la sincronización offline sería la parte más cara y compleja del proyecto.
- **Supabase y no Firebase:** los módulos futuros tendrán datos muy distintos entre sí y SQL con relaciones y migraciones se mantiene mejor a largo plazo. Además, las funciones programadas de Firebase requieren el plan de pago Blaze.
- **Sin servidor propio:** como Android y web salen del mismo código, no hay varios frontends distintos que justifiquen un backend independiente. Alberto prefiere que el backend "simplemente funcione". Si algún día la lógica crece mucho, se reevalúa.
- **Tamaño de los datos:** es una sola persona (más algunos amigos) con datos pequeños. Cabe holgado en los planes gratis aunque la app crezca en funciones: más módulos no significan más uso.

### Detalles del plan gratis de Supabase que afectan el diseño

- **Pausa** los proyectos con poca actividad en la base de datos durante 7 días. Se evita con el cron externo (sección 10).
- **No incluye respaldos automáticos.** Por eso se configura un respaldo propio.
- **Su servidor de correo por defecto** solo envía a miembros del equipo del proyecto y con límites muy bajos. Por eso se configura SMTP propio.
- Tiene límites de tamaño de base de datos e invocaciones de Edge Functions muy por encima de lo que se va a usar. Verifica los números actuales en la página de precios si hacen falta.

### Ambientes (PENDIENTE)

No se ha decidido si habrá un proyecto de Supabase para desarrollo y otro para producción, o uno solo. Pregúntale a Alberto al llegar a la Fase 2, explicando las ventajas y desventajas para un proyecto personal.

---

## 6. Arquitectura

### Shell y módulos (CONFIRMADO)

- El **shell** es dueño de: sesión, navegación, tema, ajustes, perfil y servicio de notificaciones.
- Cada **módulo** es dueño solo de su área de contenido y de sus propias tablas y funciones.
- Agregar un módulo = crear su carpeta y registrarlo en un **registro central de módulos**. Aparece en la navegación automáticamente.
- **Un módulo nunca lee las tablas de otro directamente.** Si dos módulos necesitan comunicarse, lo hacen a través de una interfaz pública (funciones o vistas) que el otro expone. Las estadísticas que crucen módulos, cuando existan, usan vistas de solo lectura sobre esas interfaces.
- **Servicios compartidos en el núcleo**, no dentro de un módulo: usuarios, notificaciones (Telegram y correo) y, más adelante, el motor de repetición y avisos.
- El motor de repetición y avisos **se construye junto con el primer módulo** y después se mueve al núcleo. **No se construye en el shell**, porque diseñarlo sin un módulo real sería adivinar qué necesita.
- No construir abstracciones genéricas más allá del registro de módulos. Nada de sistemas de plugins dinámicos ni tablas genéricas tipo "todo es JSON".
- Visualmente, todo módulo usa los mismos tokens y componentes y se identifica por nombre e ícono, no por un color propio. (PROPUESTO)

### Registro de módulos (PROPUESTO)

Cada módulo declara, como mínimo: identificador único, nombre visible, ícono, ruta base y su punto de entrada de pantallas. Más adelante se le podrá agregar una etiqueta para los mensajes de Telegram. Mantenlo simple: un arreglo tipado en el código, no configuración en base de datos.

### Pantalla de inicio con tarjetas (CONFIRMADO)

- Al abrir la app aparece **Inicio**: una **tarjeta por cada módulo activo** del usuario, desde la que entra a ese módulo.
- En el shell, las tarjetas muestran solo nombre e ícono. Más adelante, cada módulo podrá mostrar en su tarjeta un **resumen** de lo importante (por ejemplo, "3 pendientes hoy"). Ese resumen lo expondrá cada módulo por su interfaz pública, respetando la regla de que los módulos no leen tablas ajenas. Qué resume cada módulo: PENDIENTE, se define con cada módulo.
- Por qué no un simple lanzador: repetiría lo que ya hace la navegación. Las tarjetas empiezan simples y crecen hacia una vista de "lo importante de hoy" sin rehacer nada, en línea con el principio "que se note lo importante".
- **Navegación con muchos módulos:** la barra inferior del celular admite como máximo 5 destinos. Queda fija con **Inicio, algunos módulos favoritos y Ajustes**; el resto se abre desde Inicio. En la computadora, la barra lateral muestra todos los módulos activos. **Los favoritos son los primeros módulos según el orden que el usuario eligió** (CONFIRMADO; marcarlos a mano se puede considerar más adelante).
- Si el usuario no tiene módulos activos, Inicio muestra un estado vacío con un acceso directo para activar módulos.

### Activar, desactivar y ordenar módulos (CONFIRMADO salvo donde se indica)

- **Todos los módulos están disponibles para todos los usuarios.** No hay permisos por módulo ni roles: cada usuario decide qué módulos quiere ver. Se descartó que un administrador decida qué ve cada quien, porque obligaría a introducir roles.
- Por qué: un módulo hecho para un caso muy específico (por ejemplo, llevar las ventas del negocio de pan de la mamá de Alberto) no le sirve a otro usuario. No hace falta prohibírselo, solo que no le estorbe.
- **Primera vez:** la primera vez que un usuario inicia sesión, la app le pregunta qué módulos quiere usar. Puede no elegir ninguno. (Se hace en el primer inicio de sesión y no al crear el usuario, porque los usuarios los crea Alberto desde el panel de Supabase.)
- **Gestión de módulos siempre disponible:** una pantalla, accesible desde Ajustes y desde Inicio, para activar y desactivar módulos en cualquier momento, tenga o no módulos activos.
- Un módulo desactivado **deja de mostrarse** en Inicio y en la navegación, pero **sus datos se conservan**. Al reactivarlo, todo sigue ahí.
- **Se pueden desactivar todos.**
- **Se pueden ordenar.** El orden define cómo aparecen en Inicio y en la navegación. Para el shell basta con una forma simple de reordenar; arrastrar y soltar puede venir después. (PROPUESTO)
- Implementación propuesta (PROPUESTO): una tabla por usuario con el estado de cada módulo (`user_id`, `module_id`, `enabled`, `position`, fechas), protegida con RLS. El `module_id` es el identificador estable del registro de módulos.

### Notificaciones y módulos desactivados (CONFIRMADO salvo donde se indica)

- **Un módulo desactivado no envía notificaciones.**
- Qué avisar, cuándo y a quién es responsabilidad de **cada módulo**. No existen "notificaciones globales" del shell: el shell solo pone la infraestructura (vincular el chat de Telegram, enviar el mensaje, el correo más adelante), igual que una librería que todos usan.
- Dónde se hace la verificación (CONFIRMADO): el **servicio de notificaciones del núcleo** revisa si el módulo que pide enviar está activo para ese usuario y, si no, no envía. Así la regla se cumple siempre igual y ningún módulo tiene que acordarse de implementarla. El módulo solo pide "envía esto a este usuario de parte de este módulo".
- Avisos que tocaban mientras el módulo estaba desactivado: **no se envían** al reactivarlo; se dan por perdidos, para evitar una avalancha de mensajes. (CONFIRMADO)

### Estructura del repositorio (PROPUESTO)

Un solo repositorio con la app Expo y la carpeta de Supabase. No hace falta una herramienta de monorepo (Turborepo, Nx) mientras haya una sola app. Una forma razonable:

```
essenshell/
├── app/                 # rutas de Expo Router (solo enrutamiento, delgadas)
├── src/
│   ├── core/            # shell: auth, navegación, tema, ajustes, notificaciones, cliente de Supabase
│   ├── modules/         # un subdirectorio por módulo + registro de módulos
│   │   └── example/
│   └── shared/          # componentes de UI y utilidades comunes
├── assets/brand/        # recursos copiados del ZIP
├── supabase/
│   ├── migrations/      # migraciones SQL versionadas
│   └── functions/       # Edge Functions (Deno)
└── .github/workflows/   # CI y respaldos
```

Ajústala si la documentación actual de Expo Router recomienda otra cosa, y explica el cambio.

### Usuarios y seguridad (CONFIRMADO)

- **Multiusuario aislado desde el inicio**, aunque al principio solo esté Alberto. Agregarlo después sería muy costoso.
- Toda tabla con datos de usuario lleva `user_id` y políticas **RLS** que limitan lectura y escritura a `auth.uid() = user_id`. La seguridad la impone la base de datos, no la app.
- **Registro cerrado:** sin pantalla pública de registro. El registro público se desactiva en Supabase y Alberto crea los usuarios desde el panel (con contraseña inicial y correo confirmado). Define con él cómo se asigna el nombre de usuario al crear un usuario (por ejemplo, metadatos del usuario que un trigger copia a la tabla de perfiles).
- **Compartir datos entre usuarios:** DESCARTADO. También roles, panel de administración y cobros.
- Las claves de servicio de Supabase nunca llegan al cliente; solo se usan dentro de Edge Functions.

### Modelo de datos inicial del shell (PROPUESTO)

Solo lo necesario para el shell. Ajusta nombres y tipos si hay una razón técnica:

- **`profiles`:** `id` (igual al id de `auth.users`), `username` (único sin distinguir mayúsculas, por ejemplo con `citext`), `display_name`, `timezone` (por defecto `America/Costa_Rica`; servirá para los avisos futuros), `telegram_chat_id` (tipo `bigint`, porque los IDs de Telegram pueden superar 32 bits; único y nulo si no está vinculado), `telegram_linked_at`, `created_at`, `updated_at`.
- **`telegram_link_codes`:** `code`, `user_id`, `expires_at`, `used_at`, `created_at`.
- **RLS:** cada usuario lee su perfil. Lo que el usuario puede editar directamente y lo que solo puede cambiar el servidor (por ejemplo, el `chat_id` lo escribe únicamente el webhook) hay que definirlo explícitamente. El nombre de usuario no se cambia desde la app por ahora.
- Todas las fechas en `timestamptz` (UTC). La conversión a hora local se hace al mostrar.

Reglas del nombre de usuario (PENDIENTE, confírmalas con Alberto): la propuesta es minúsculas, números y guion bajo, de 3 a 20 caracteres, sin espacios ni símbolos. El mockup del brand book muestra el error "Sin espacios ni símbolos". Reglas de contraseña: PENDIENTE (propuesta: mínimo 8 caracteres, configurable en Supabase Auth).

---

## 7. Autenticación

| Tema | Decisión | Estado |
|---|---|---|
| Cuenta | Correo, nombre de usuario y contraseña obligatoria | CONFIRMADO |
| Inicio de sesión | Un solo campo que acepta **correo o nombre de usuario**, más la contraseña | CONFIRMADO |
| Login con nombre de usuario | **Edge Function** que recibe usuario y contraseña, busca el correo del lado del servidor, inicia sesión y devuelve la sesión. **El correo nunca se expone al cliente.** No se usa una consulta pública "usuario → correo" | CONFIRMADO |
| Login con correo | Directo con Supabase Auth desde la app | PROPUESTO |
| Sesión | Persistente: se inicia sesión una vez y se mantiene en celular y web, renovándose sola con refresh tokens. Alberto no quiere iniciar sesión cada vez que abre la app | CONFIRMADO |
| Almacenamiento de sesión | El que recomiende la documentación actual de Supabase para Expo (en web, el almacenamiento del navegador) | POR VALIDAR |
| Recuperar contraseña | Código de un solo uso enviado por correo, no un link, para evitar configurar deep links en el celular. El usuario escribe el código en la app y define una nueva contraseña. La plantilla del correo de recuperación se edita en Supabase para que muestre el código | CONFIRMADO |
| Recuperar con nombre de usuario | Si el usuario escribe su nombre de usuario, una Edge Function resuelve el correo y dispara el envío sin revelarlo. La interfaz muestra el correo enmascarado (por ejemplo `a•••@gmail.com`) | PROPUESTO |
| Respaldo | El administrador puede restablecer cualquier contraseña desde el panel de Supabase | CONFIRMADO |
| Cerrar sesión | Opción en Ajustes | PROPUESTO |
| Cambiar contraseña con la sesión iniciada | Aparece en el mockup de Ajustes; confirma con Alberto si entra en el shell | PENDIENTE |
| Link mágico, login con Google | No | DESCARTADO |

### Correo saliente (CONFIRMADO)

- SMTP del **Gmail personal de Alberto** con una **contraseña de aplicación** de Google, que requiere tener activada la verificación en dos pasos.
- Nombre de remitente: "Essenshell". La dirección visible será la de Alberto; para otros usuarios eso está aceptado.
- Se configura en el panel de Supabase, en la sección de SMTP de Auth. Explica los valores (host, puerto, usuario, contraseña) según la documentación vigente de Google y Supabase.
- Si algún día hace falta, se cambia a un dominio propio con Resend.

### Riesgo a considerar

La función de login con nombre de usuario es pública por naturaleza. Explícale a Alberto cómo interactúan los límites de intentos de Supabase Auth con esa función (todas las llamadas salen desde el servidor de la función) y propón una protección simple contra intentos repetidos, sin sobrecomplicar.

---

## 8. Notificaciones y Telegram

### Principios (CONFIRMADO)

- Las notificaciones las dispara **el servidor**, nunca la app. La app solo guarda datos. Esto viene de una mala experiencia previa: Alberto tiene un script de WhatsApp que corre en una computadora y, cuando esa computadora está apagada, los mensajes no salen.
- Canales: **Telegram** (principal) y **correo**. Cada usuario elegirá uno o ambos; la configuración detallada está PENDIENTE y no es parte del shell.
- Cada módulo decide qué y cuándo notificar. Todos envían por el **mismo servicio del núcleo** y al **mismo chat**, con una marca de qué módulo viene cada mensaje. Separar en varios bots se reevalúa solo si de verdad hace falta.
- Los módulos desactivados no notifican (ver sección 6).

### Por qué Telegram

- Las notificaciones normales del celular se pierden entre las de otras apps y Alberto las borra sin leerlas. Un mensaje en un chat sí lo ve.
- La API oficial de WhatsApp no le sirve y las no oficiales fallan (sesiones que mueren, mensajes en "esperando mensaje"). El Bot API de Telegram es oficial, gratuito y estable.

### Telegram (CONFIRMADO salvo donde se indica)

- **Un solo bot para todos los usuarios.** Cada usuario tiene su propio chat con el bot.
- **Nombre del bot y su usuario en Telegram:** PENDIENTE. Pregunta a Alberto al crearlo con BotFather (el nombre visible propuesto es "Essenshell"). El avatar está en el ZIP: `social/telegram-bot-avatar-640.png`.
- **No se usa número de teléfono.** Un bot no puede escribirle a alguien por su número; solo a quien le escribió primero, identificado por `chat_id`.
- **Vinculación:**
  1. En Ajustes, el usuario toca "Vincular Telegram".
  2. La app pide al servidor un código de un solo uso con vencimiento corto y abre `https://t.me/<usuario_del_bot>?start=<código>`. El parámetro `start` tiene límites de longitud y de caracteres permitidos; verifícalos en la documentación de Telegram.
  3. El usuario toca "Iniciar" en Telegram. El webhook recibe `/start <código>`, valida que exista, no haya vencido y no se haya usado, guarda el `chat_id` en el perfil, marca el código como usado y responde confirmando.
  4. Si el código venció o ya se usó, el bot responde explicando qué hacer (ver tono en el brand book).
- **Desvincular o cambiar de chat:** PENDIENTE. Pregunta si entra en el shell.
- **Mensajes que no son `/start <código>`:** el bot responde algo breve y útil o los ignora. PENDIENTE; pregunta qué prefiere Alberto.
- **Webhook:** una Edge Function recibe las actualizaciones. Se registra con `setWebhook` usando `secret_token`, y la función **verifica el encabezado `X-Telegram-Bot-Api-Secret-Token`** en cada solicitud y rechaza las que no coincidan. Como Telegram no envía el JWT de Supabase, esta función se despliega sin verificación de JWT; confirma la forma actual de hacerlo.
- **Mensaje de prueba:** botón en Ajustes que envía un mensaje al chat vinculado. Valida app, servidor y Telegram de punta a punta.
- **Botones en los mensajes** (inline keyboard, por ejemplo "Hecho" y "Posponer"): CONFIRMADO como concepto, pero **se implementan con el primer módulo, no en el shell**. Para entonces: al tocar un botón, Telegram envía un `callback_query`; hay que responder con `answerCallbackQuery` y editar el mensaje para reflejar el nuevo estado. `callback_data` admite hasta 64 bytes, así que solo se guardan identificadores cortos.
- **Respuestas en texto libre interpretadas con IA:** DESCARTADO.
- **Formato de los mensajes:** lo importante primero, etiqueta del módulo, fecha en palabras y hora de 12 h con "a. m." y "p. m." (por ejemplo "lunes 7 de diciembre · 9:00 a. m."). Ver las secciones de tono y de Telegram del brand book.

---

## 9. Diseño e interfaz

La fuente de verdad es el **brand book adjunto**. Lo esencial:

- **Colores:** verde bosque `#1F4A35` sobre marfil `#F6F2E9`, con salvia como acento. Tema claro y oscuro definidos en los tokens, con contraste WCAG 2.2 AA calculado.
- **Apariencia:** sigue al tema del sistema por defecto y se puede fijar manualmente en Ajustes (Sistema, Claro, Oscuro). Guardar esa preferencia en el dispositivo (PROPUESTO).
- **Nunca escribir colores ni medidas a mano** en los componentes: siempre desde los tokens (`tokens.ts`).
- **Tipografía:** Manrope en pesos 400, 500, 600 y 700. En React Native cada peso se carga como una familia distinta. Las fuentes se cargan antes de ocultar el splash.
- **Navegación responsive:**
  - Menos de 600: barra inferior de 64, máximo 5 destinos.
  - De 600 a 1023: rail lateral de 76.
  - 1024 o más: barra lateral de 248 con logo horizontal, módulos, ajustes y perfil. Contenido con ancho máximo de 1120.
- **Accesibilidad:** objetivos táctiles de 48 dp como mínimo, foco visible, etiquetas en todos los campos, nombre accesible en íconos sin texto y respeto por "reducir movimiento".
- **Mockups del shell** en el brand book: login, recuperación con código, shell en escritorio y móvil, ajustes con vinculación de Telegram y modo oscuro. Son conceptuales: úsalos como guía, no como especificación píxel a píxel.
- **Íconos de la app y splash:** el `README.md` del ZIP trae la configuración de `app.json` para el ícono, el ícono adaptativo de Android (primer plano, fondo y monocromático) y el splash claro y oscuro. Verifica las claves con la versión del SDK de Expo. Copia los recursos a `assets/brand/`.
- **Web:** favicons, `apple-touch-icon`, íconos de PWA, manifest y la imagen Open Graph salen del ZIP. Verifica qué requiere hoy Chrome en Linux para que una web sea instalable como PWA.
- **Textos de la interfaz:** en español, tuteando, breves y directos. Ejemplos de bienvenida, errores y estados vacíos en el brand book.

### Patrón visual decidido para el primer módulo (referencia, no se implementa en el shell)

Los usuarios podrán crear "tipos" con un color. Hay una **paleta categórica de 10 colores** en los tokens, cada uno con versión fuerte y tenue para cada tema. En la base de datos se guarda el **nombre** del color (por ejemplo `azul`), no el hex, para que cada tema use su valor. Lo **puntual** usa la versión fuerte y texto principal en peso 600; lo de **rutina** usa la versión tenue y texto secundario en peso 400.

---

## 10. Operación y despliegue

### Android y EAS

- Perfil de build que genere un **APK** instalable directamente (no AAB, porque no va a la Play Store).
- **Que EAS gestione la keystore** de firma, y que Alberto descargue un respaldo de ella. Si se pierde, el APK instalado no se puede actualizar con uno nuevo.
- Para instalar el APK, Android pide permitir la instalación desde fuentes desconocidas; explícale cómo.
- Cada APK nuevo debe subir su número de versión para instalarse encima del anterior.
- **Cuota:** EAS Build gratis tiene un número limitado de builds por mes. Usar EAS Update para cambios que no tocan código nativo y recompilar solo cuando haga falta. Configura la política de versión de runtime para que las actualizaciones lleguen solo a builds compatibles.
- **Desarrollo:** usar Expo Go mientras todas las librerías sean compatibles. Si alguna no lo es, usar un development build, que también se compila en la nube.

### Web y Vercel

- Exportar la web de Expo y desplegarla en Vercel. Como no se necesita SEO, una aplicación de una sola página es suficiente; confirma el modo de salida recomendado por Expo Router y configura las redirecciones para que las rutas funcionen al recargar.
- Variables públicas de entorno (URL y clave pública de Supabase) configuradas en Vercel y en EAS. Confirma el nombre actual de las claves en Supabase.

### Edge Functions: seguridad

- Funciones que llama la app: verifican la sesión del usuario (JWT), salvo las de login y recuperación, que son públicas por naturaleza.
- Funciones que llaman servicios externos (webhook de Telegram, cron): sin JWT, pero protegidas con un secreto propio que se verifica en cada solicitud.
- Secretos (`TELEGRAM_BOT_TOKEN`, secreto del webhook, secreto del cron) solo como secretos de Supabase.

### Cron externo (CONFIRMADO)

- Un servicio externo como cron-job.org llama periódicamente a una Edge Function protegida con un secreto.
- En el shell, la función solo hace una consulta real a la base de datos para evitar la pausa por inactividad. Con una vez al día basta por ahora. Más adelante, la misma función revisará qué avisos enviar y se ejecutará con más frecuencia.
- Un `pg_cron` interno no sirve para esto: si el proyecto se pausa, el cron interno también se detiene y no se puede despertar solo.

### Respaldos (CONFIRMADO)

- `pg_dump` semanal automatizado, por ejemplo con GitHub Actions y la cadena de conexión guardada como secreto.
- La versión de `pg_dump` debe ser compatible con la versión de Postgres del proyecto.
- Dónde se guardan: PENDIENTE. Propón opciones seguras (por ejemplo, artefactos privados con retención o almacenamiento externo) y explica cómo restaurar un respaldo. Nunca en un repositorio público.

### Repositorio y secretos

- Repositorio en GitHub, empezando privado (PROPUESTO). Si después se hace público para el portafolio, revisar que no haya secretos en el historial.
- Nunca subir secretos. Variables públicas de Expo con prefijo `EXPO_PUBLIC_`; todo lo demás como secreto de Supabase, Vercel, EAS o GitHub. Incluye un `.env.example` sin valores reales.

---

## 11. Alcance de la fase actual: el shell

Se construye primero el **shell vacío pero funcional de punta a punta** (walking skeleton). CONFIRMADO. Su objetivo es comprobar que toda la cadena funciona (app, base de datos, funciones, Telegram, APK y web) antes de construir el primer módulo.

### Incluye

- Repositorio en GitHub con la estructura del monolito modular, README y CI mínima.
- Proyecto Expo con TypeScript estricto, Expo Router, linter y formateador.
- Tema basado en los tokens, fuentes Manrope, tema claro y oscuro con selector en Ajustes.
- Navegación responsive según el brand book.
- **Registro de módulos** con un **módulo de ejemplo** mínimo, para probar que agregar un módulo es fácil. Puede quedarse como plantilla para los siguientes. Conviene un segundo módulo de ejemplo trivial para probar de verdad la activación y desactivación.
- **Activar, desactivar y ordenar módulos** por usuario, con la tabla correspondiente y RLS, pantalla de gestión de módulos y pregunta de módulos en el primer inicio de sesión.
- **Inicio con tarjetas** (solo nombre e ícono) y estado vacío cuando no hay módulos activos.
- **Barra inferior** con Inicio, favoritos y Ajustes.
- Pantallas: login (correo o usuario), recuperar contraseña con código, área del módulo, Ajustes (perfil, módulos, Telegram, apariencia, cerrar sesión).
- Supabase: proyecto, migraciones versionadas, perfiles con nombre de usuario, tabla de códigos de vinculación, RLS y registro público desactivado.
- Edge Functions: login con nombre de usuario, recuperación con nombre de usuario, generación de código de vinculación, webhook de Telegram, mensaje de prueba y función para el cron.
- SMTP de Gmail configurado y plantilla del correo de recuperación con código.
- Bot de Telegram creado y webhook registrado.
- APK generado con EAS e instalado en el celular de Alberto.
- Versión web desplegada en Vercel e instalable como PWA, con favicons, manifest e imagen Open Graph.
- Cron externo configurado y respaldo semanal funcionando.

### No incluye

- El motor de repetición y avisos.
- Ninguna funcionalidad del primer módulo (tareas y eventos), incluidos los botones en los mensajes de Telegram.
- Los resúmenes dentro de las tarjetas de Inicio: se definen con cada módulo. El brand book reserva su espacio con una línea punteada.
- La configuración de canales de notificación por usuario y por módulo, y el envío de notificaciones por correo.

---

## 12. Plan de trabajo sugerido

Ajústalo si encuentras una razón técnica, pero respeta el orden. Cada fase termina con una verificación concreta.

**Fase 0 · Cuentas y herramientas**
Node.js LTS, Git configurado con su nombre y correo, VS Code con extensiones útiles (ESLint, Prettier, Expo Tools), cuenta de GitHub con acceso por SSH o token, cuenta de Expo y EAS CLI, cuenta de Supabase y Supabase CLI, cuenta de Vercel, bot de Telegram con BotFather, contraseña de aplicación de Gmail y cuenta de cron-job.org. Todo en Ubuntu. Evalúa si el flujo de Supabase CLI necesita Docker; la preferencia es trabajar directo contra el proyecto en la nube y evitar dependencias pesadas, salvo que haya una razón fuerte.
*Listo cuando:* todas las herramientas responden con su versión y todas las cuentas existen.

**Fase 1 · Repositorio y app base**
Repo, proyecto Expo, estructura de carpetas, linter, formateador, CI mínima, tema con tokens, fuentes, registro de módulos con el módulo de ejemplo y navegación responsive.
*Listo cuando:* la app corre en el celular (con Expo Go o un development build) y en el navegador, con la navegación correcta en los tres tamaños y el tema claro y oscuro funcionando.

**Fase 2 · Supabase**
Decidir ambientes con Alberto, crear el proyecto, conectar la CLI, escribir las migraciones (perfiles, códigos de vinculación, RLS, trigger de creación de perfil), desactivar el registro público y crear el primer usuario con su nombre de usuario.
*Listo cuando:* las migraciones están aplicadas desde el repo y se comprobó que RLS impide leer datos de otro usuario.

**Fase 3 · Autenticación**
Login con correo, Edge Function de login con nombre de usuario, sesión persistente, SMTP con Gmail, plantilla de recuperación con código, flujo completo de recuperación y cerrar sesión.
*Listo cuando:* se puede entrar con correo y con usuario, la sesión sobrevive al cierre de la app en celular y web, y la recuperación funciona con un correo real.

**Fase 4 · Telegram**
Webhook con verificación del secreto, flujo de vinculación con código de un solo uso y mensaje de prueba desde Ajustes.
*Listo cuando:* Alberto vincula su Telegram desde la app y recibe el mensaje de prueba, y un código vencido o reutilizado se rechaza correctamente.

**Fase 5 · Despliegue**
EAS: perfil de APK, ícono adaptativo, splash, build, respaldo de la keystore e instalación en el celular. EAS Update configurado. Vercel: export web, variables de entorno, redirecciones, manifest de PWA e íconos.
*Listo cuando:* el APK está instalado y funcionando, un cambio de JavaScript llega por EAS Update, y la web está publicada e instalable como PWA en Ubuntu.

**Fase 6 · Operación**
Función del cron con consulta real, cron externo y respaldo semanal con `pg_dump`.
*Listo cuando:* el cron registra ejecuciones exitosas y existe al menos un respaldo descargable que se probó restaurar.

---

## 13. Decisiones del primer módulo (contexto para no cerrar puertas)

No se implementa ahora, pero el shell no debe impedir nada de esto:

- Mezcla de Google Calendar y Google Tasks, personalizada, con avisos por Telegram. Alberto ya probó apps como esas; lo que le falta es personalización, sobre todo en cuándo y cómo le avisan.
- Dos clases de elementos: **tareas** (se marcan como hechas) y **eventos** (citas, cumpleaños; solo se recuerdan).
- La **fecha** del elemento es fija; los **avisos** son relativos a esa fecha. Ejemplo: algo que se hace cada lunes sigue diciendo "lunes", aunque el aviso llegue el domingo. Un cumpleaños puede avisar 7 días antes y el mismo día. Varios avisos por elemento.
- **Repetición** diaria, semanal, mensual y anual, con reglas RRULE (RFC 5545).
- **Tipos creados por el usuario** desde la app, guardados como datos y no en el código: nombre, color, clase (tarea o evento), repetición por defecto, avisos por defecto y hora por defecto. Al crear una cuenta se generan algunos tipos predefinidos (por ejemplo Cumpleaños y Cita). Cada usuario tiene los suyos. Los tipos configuran comportamiento, pero no agregan campos ni pantallas.
- Distinción visual entre **rutina** (lo que se repite seguido y ya se tiene en la cabeza) y **puntual** (lo que no se repite o se repite poco, como un cumpleaños), para que lo nuevo resalte. Se calcula según la frecuencia de repetición y se puede cambiar a mano.
- Vista de calendario como otra forma de ver los mismos datos (para después).
- Botones en Telegram para marcar como hecho o posponer.
- Antes de diseñarlo se hará una investigación de apps conocidas (Google Calendar, Google Tasks, Todoist, TickTick) para decidir qué incluir y qué no.

PENDIENTE del módulo: el corte entre rutina y puntual (por ejemplo, si lo mensual cuenta como rutina), la hora estándar de los avisos, si cambiar un tipo afecta a los elementos ya creados y si completar una tarea antes de tiempo cancela sus avisos restantes (la suposición es que sí).

Módulos futuros posibles (no decididos): ejercicio, gastos (quizás con exportación a una hoja de cálculo), hábitos, objetivos.

---

## 14. Riesgos y cosas por verificar

- Envío de correos desde Edge Functions: algunos puertos SMTP podrían estar bloqueados, lo que haría preferible una API HTTP de correo (como Resend, que requiere dominio propio). No afecta los correos de recuperación, que envía Supabase Auth con su propia configuración SMTP. POR VALIDAR antes de implementar notificaciones por correo.
- Límites diarios de envío de Gmail: suficientes para uso personal. POR VALIDAR si se suman usuarios.
- Los correos salen desde el Gmail personal de Alberto; otros usuarios verían esa dirección. Aceptado.
- Pausa del plan gratis de Supabase si el cron deja de funcionar. Un proyecto pausado conserva los datos y se puede reactivar desde el panel.
- Pérdida de la keystore del APK: impediría actualizar la app instalada. Mitigación: respaldo descargado.
- Accesibilidad: el contraste está calculado; teclado, TalkBack y tamaños de fuente del sistema se prueban en la app real.
- Cuota gratuita de EAS Build limitada por mes.

---

## 15. Lista de preguntas abiertas que afectan al shell

Hazlas en el momento en que se necesiten, no todas al principio:

1. Idioma del código y commits (propuesta: inglés) y nivel de pruebas automatizadas.
2. Un solo proyecto de Supabase o separar desarrollo y producción.
3. Reglas del nombre de usuario y de la contraseña.
4. Cómo se asigna el nombre de usuario al crear un usuario desde el panel.
5. Si cambiar contraseña con la sesión iniciada entra en el shell.
6. Nombre y usuario del bot de Telegram.
7. Si se puede desvincular Telegram y qué responde el bot a mensajes que no son de vinculación.
8. Dónde se guardan los respaldos.

---

## 16. Cómo empezar

1. Confirma que leíste todo y resume en pocas líneas qué vas a construir en esta fase y qué queda fuera.
2. Haz solo las preguntas que necesitas para la Fase 0 y la Fase 1 (por ejemplo, la 1 de la lista anterior).
3. Empieza por la **Fase 0** con el primer paso concreto.
