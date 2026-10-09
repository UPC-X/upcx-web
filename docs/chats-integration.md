# W-09 Chats y W-10 Conversación: integración real

Validación del 8 de octubre de 2026. Repositorio local: C:\Users\USER\OneDrive\Documentos\GitHub\upcx-web. Rama feature/vue-rebuild. Ediciones y compilación realizadas directamente en este repositorio con acceso de escritura. Sin commit ni cambios en upcx-api. Se conservaron los cambios locales anteriores.

## Diseño y contrato revisados

Se revisó UPC-X/report-UPC, develop, commit 49c28c0fec9ba271b3dce050e53dc996b3ff7ba9: README.md, sección 4.6 UX/UI Web, wireframes y mock-ups W-09/W-10 en escritorio y móvil, W-09a vacío y W-10a error de envío; flujos UG-02 y UG-04. El hash del README local coincide exactamente con develop:README.md (67323eed74602446ac5e2d97c7fc91b84cc5a842).

Se respetaron la cabecera, tipografía, colores y componentes compartidos, la bandeja lateral, burbujas entrantes/salientes, compositor y contexto del aviso. En escritorio la conversación usa tres columnas; en móvil W-09 muestra la bandeja y W-10 muestra el historial y contexto. La bandeja inicial de escritorio permite seleccionar una conversación, sin abrir una por iniciativa de la aplicación.

Se verificó el contrato contra upcx-api/docs/openapi.json y la implementación Java existente. La autorización efectiva se mantiene en el backend; la vista también comprueba que buyer_id o seller_id coincide con el usuario de la sesión.

## Rutas y endpoints

| Ruta del frontend   | Comportamiento                                                                                     |
| ------------------- | -------------------------------------------------------------------------------------------------- |
| /chats              | W-09: conversaciones reales, carga, vacío, error/reintento, actualizar, paginación de 30 elementos |
| /conversaciones/:id | W-10: historial, envío, polling y contexto del aviso                                               |
| /avisos/:id         | W-05 existente: Contactar crea o recupera el chat y navega a /conversaciones/:id                   |

Ambas rutas nuevas requieren sesión mediante el guard existente; un acceso directo o refresh restaura /api/auth/me antes de mostrar contenido privado.

| Endpoint                                      | Uso                                                                                                        |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| GET /api/conversations?limit=30&offset=N      | Bandeja ordenada por actividad como la devuelve el servidor; comprador/vendedor, título y last_activity_at |
| GET /api/conversations/{id}                   | Historial y contexto, actualizado cada 5 segundos mientras está abierta la conversación                    |
| POST /api/conversations/{id}/messages         | JSON {content}; la respuesta real es ConversationDetail completa                                           |
| POST /api/listings/{id}/contact               | Creación/recuperación idempotente por aviso y comprador; navegación al ID devuelto                         |
| GET /api/listings/{id} y GET /api/images/{id} | Imagen opcional del contexto; un aviso inaccesible no impide abrir su conversación                         |

Todos reutilizan apiClient con credentials: include y X-UPCX-Client: web, incluidas las mutaciones. No hay tokens ni autenticación en localStorage; solo la preferencia de idioma preexistente.

## Comportamiento

- Bandeja con nombre de la contraparte, título del aviso y última actividad real; actualizar explícito y Cargar más. La paginación avanza según las filas consumidas y deduplica IDs.
- Historial con emisor real, fecha/hora, burbujas enviadas/recibidas y agrupación por día. Desplazamiento al último mensaje al cargar o enviar; recibir mensajes no desplaza a quien está leyendo más arriba.
- Texto de hasta 2000 caracteres, trim, bloqueo de vacíos, estado Enviando, prevención de doble envío y Ctrl + Enter. El historial incorpora únicamente mensajes confirmados en la respuesta del servidor.
- Ante un error de envío se conserva el borrador y se ofrece reintento explícito. Un fallo de red se describe como envío sin confirmar: el servidor podría haberlo procesado. Se recomienda revisar el historial actualizado; no existe clave de idempotencia para mensajes.
- Polling de 5 segundos mediante timeout después de cada consulta, sin solapar peticiones. Se abortan las consultas anteriores, se ignoran respuestas obsoletas, y al salir/cambiar de chat/cerrar sesión se limpian temporizador, solicitudes y datos de la conversación.
- Un fallo transitorio del polling conserva el historial y muestra error con reintento automático y manual. 401 usa el manejador existente para limpiar sesión/redirigir al login; 403 y 404 muestran estados específicos sin compositor ni contenido protegido y detienen el polling.
- Contexto real: título, precio PEN, campus y estado; imagen obtenida del aviso si está disponible. El chat sigue accesible si el aviso fue retirado y su detalle ya devuelve 404 al comprador.
- Navegación Chats activa tanto en la bandeja como en una conversación. Se mantuvieron los previews de desarrollo; no se incorporaron mocks a las rutas reales.

## Archivos creados y modificados en esta etapa

Base de todos los siguientes archivos: C:\Users\USER\OneDrive\Documentos\GitHub\upcx-web.

Creados:

- src/types/chat.ts: DTO y modelos de conversaciones/mensajes, selección de contraparte.
- src/mappers/chat.ts: conversión de snake_case a modelos de UI.
- src/services/chatService.ts y src/services/chatService.spec.ts: endpoints reales y contrato probado.
- src/features/chats/useInbox.ts y src/features/chats/useInbox.spec.ts: carga, errores, paginación y cancelación.
- src/features/chats/useConversation.ts y src/features/chats/useConversation.spec.ts: polling, envío, errores, protección y limpieza.
- src/components/chats/ConversationHistory.vue y src/components/chats/ConversationContext.vue: historial y contexto.
- src/views/ChatsView.vue: vista compartida W-09/W-10.
- src/assets/styles/chats.css: adaptación responsive del diseño oficial.
- src/i18n/chatMessages.ts: español e inglés con vue-i18n.
- e2e/chats.spec.ts: estados de carga/errores/reintento, cookie expirada y cambio de idioma con API controlada para probar fallos.
- e2e/chats-live.spec.ts: recorrido real con dos cuentas en desktop/mobile y control de acceso con una cuenta ajena adicional.
- e2e/helpers/localAccount.ts: helper compartido para crear/verificar cuentas locales mediante Mailpit e iniciar sesión por UI.
- docs/chats-integration.md: este informe.

Modificados sobre su estado local anterior:

- src/router/index.ts: rutas protegidas con carga diferida de ChatsView.
- src/layouts/AppShell.vue: entrada Chats e indicador de navegación activa.
- src/views/ListingView.vue: Contactar navega al ID real en vez de mostrar la pantalla como pendiente.
- src/services/marketplaceService.ts: AbortSignal opcional al obtener un aviso para cancelar la consulta de imagen al salir del chat; se conserva el contrato de contacto existente.
- e2e/marketplace-live.spec.ts: reutiliza el helper local y comprueba la navegación real tras contactar.
- docs/real-integration.md y README.md: actualizados los enlaces y el estado de W-09/W-10.

## Pruebas realizadas

| Verificación                                             | Resultado                                                                                                                                                                   |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| npm test                                                 | 130 pruebas aprobadas, 19 archivos; 19 pruebas nuevas de chat                                                                                                               |
| node node_modules/vue-tsc/bin/vue-tsc.js --build --force | Aprobado en el repositorio original                                                                                                                                         |
| npm run build                                            | Aprobado con el comando estándar, incluye vue-tsc; no hubo EPERM                                                                                                            |
| node scripts/check-preview-build.mjs                     | Aprobado: sin rutas/componentes/datos mock de preview en producción                                                                                                         |
| Playwright Chrome desktop/mobile                         | 52 escenarios validados: corrida completa 50 aprobados + 2 fallos por un selector del test de idioma; selector corregido y los 2 reejecutados y aprobados con --last-failed |
| Recorrido W-09/W-10 real                                 | Aprobado en ambos tamaños; sin recargar para recibir la respuesta por polling                                                                                               |
| Regresión W-01/W-02/W-03..W-08 y previews                | Aprobada en escritorio y móvil, incluida la prueba real previa de marketplace                                                                                               |
| git diff --check                                         | Aprobado; advertencias de conversión LF/CRLF propias de Git en Windows                                                                                                      |

El recorrido real publicó desde la UI con A, encontró y contactó con B, verificó la recuperación del mismo chat al contactar otra vez, envió B→A, abrió la bandeja de A, respondió A→B y observó la respuesta en B mediante polling. También comprobó 401 sin cookie, 404 para ID inexistente, 403 de lectura y envío para una cuenta ajena, vista de acceso denegado, borrador vacío después de enviar, ausencia de scroll horizontal móvil, cookies HttpOnly, y ausencia de autenticación en localStorage. Se retiró el aviso y se comprobó que el historial seguía accesible. Finalmente, salir hacia /chats detuvo las consultas de detalle por más de un período de polling. Los E2E reales no registraron errores JS ni advertencias Vue/i18n.

Las pruebas reales crean cuentas sintéticas, imágenes y conversaciones locales; retiran únicamente sus avisos temporales. El API no ofrece eliminación de cuentas/conversaciones para limpiar esos registros. No se borraron datos previos.

No apareció EPERM en esta etapa; los errores históricos registrados en la integración anterior permanecen documentados allí. No se cambiaron vite.config, package.json, lockfiles, symlinks ni permisos de archivos para eludir errores. Se usó Chrome instalado mediante E2E_BROWSER_CHANNEL=chrome. Vite mantiene una advertencia de chunk principal mayor a 500 kB (523.15 kB); la nueva vista de chats ya tiene carga diferida y el build termina correctamente.

Comandos reproducibles en PowerShell:

```powershell
npm.cmd test
node node_modules/vue-tsc/bin/vue-tsc.js --build --force
npm.cmd run build
node scripts/check-preview-build.mjs
$env:E2E_BROWSER_CHANNEL='chrome'
$env:UPCX_LIVE_API='1'
npm.cmd run test:e2e -- --workers=2
```

## Funcionalidades pendientes y límites reales

- W-11 encuentro, W-12 evidencia y W-13 cierre permanecen pendientes por alcance; no se renderizaron acciones simuladas para ellas.
- No hay no-leídos, texto del último mensaje en la bandeja, estados de lectura/entrega, en línea/escribiendo, ni insignia de verificación de contraparte en las respuestas de conversaciones. No se inventaron estos valores.
- El detalle devuelve como máximo los 200 mensajes más recientes. No existe endpoint de mensajes antiguos/paginación del historial; la UI lo indica cuando alcanza ese límite.
- Sin WebSocket; se usa polling como se solicitó. La bandeja se actualiza al entrar, al enviar y mediante su botón Actualizar; no tiene polling independiente.
- La API no garantiza idempotencia de envío de mensajes: reintentar después de una respuesta perdida podría duplicar el mensaje. La interfaz lo distingue de un envío confirmado y conserva el borrador para revisión.
- La imagen del aviso no viene en el DTO de conversación; se recupera opcionalmente desde el detalle y se omite en móvil según el diseño. Si no se puede recuperar, los datos de contexto y el chat continúan disponibles.
