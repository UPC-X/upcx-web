# Integración real W-11 — Acuerdo / Coordinación de encuentro

Validación: 8 de octubre de 2026. Proyecto: C:\Users\USER\OneDrive\Documentos\GitHub\upcx-web. Rama: feature/vue-rebuild. Estado inicial limpio, HEAD b893201 (feat: integrate marketplace and real-time chat workflows). Se trabajó directamente en este checkout, sin reset, borrados, cambios en autenticación/previews/upcx-api ni commit.

## Referencias revisadas antes de editar

UPC-X/report-UPC, develop, commit 49c28c0fec9ba271b3dce050e53dc996b3ff7ba9. README local idéntico a develop:README.md (hash 67323eed74602446ac5e2d97c7fc91b84cc5a842). Se consultaron las General/Web Style Guidelines (4.1.1 y 4.1.2), wireframes W-11 desktop/mobile, mock-ups W-11, W-11a campus incorrecto, W-11b aceptado y W-11c contraparte, además del flujo UG-04.

Se revisaron upcx-api/docs/openapi.json y la implementación de DealInput, Marketplace.propose y Marketplace.transition. No se hicieron cambios al backend.

## Rutas e integración

| Ruta                        | Comportamiento                                                                                                                                                         |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| /conversaciones/:id         | W-10 existente. Proponer encuentro si no hay acuerdo y el aviso está disponible; Ver acuerdo si existe. Muestra el estado recibido por polling y la reserva del aviso. |
| /conversaciones/:id/acuerdo | W-11. Formulario, revisión, aceptación de contraparte y cancelación; misma ChatsView, ID de conversación, servicio, guard y useConversation de W-10.                   |

No existe un chat separado. W-11 consulta el detalle con el polling existente de 5 segundos. Al salir, cambiar de conversación o caducar la sesión se cancelan solicitudes y temporizadores como en W-10. Volver al chat conserva los mensajes del servidor.

| Endpoint                                 | Uso                                                                                                        |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| GET /api/conversations/{id}              | DTO ConversationDetail real, con deal nullable, estados de aceptación y listing_status; polling y recarga. |
| POST /api/conversations/{id}/deal        | Solo price, campus, meetingPoint y meetingAt; devuelve el detalle completo.                                |
| POST /api/conversations/{id}/deal/accept | Aceptación por la contraparte. Ambos aceptados → agreed y listing_status reserved.                         |
| POST /api/conversations/{id}/deal/cancel | Cancelación y liberación de la reserva cuando reserved_deal_id corresponde al acuerdo.                     |

Se mantienen credentials: include, cookies HttpOnly y X-UPCX-Client: web para las mutaciones mediante el apiClient existente. No se modificó autenticación ni se añadió persistencia en localStorage.

## Formulario y estados

- Precio entre 0.01 y 99,999,999.99, máximo dos decimales; admite coma decimal en la UI, envía un número JSON. Se inicia con el precio real del aviso.
- Campus limitado a los cuatro valores OpenAPI y obligado a coincidir con el aviso. Se inicia con el campus real; cambiarlo muestra el aviso de W-11a y bloquea el envío en validación.
- Punto de encuentro libre, recortado, de 1 a 200 caracteres. El API no suministra un catálogo de puntos.
- Fecha y hora obligatorias y futuras; se rechazan fechas normalizadas inválidas. Los campos se interpretan en la zona local del navegador y se convierten a ISO con UTC/offset para meetingAt. La lectura usa Intl según español/inglés.
- proposed: el creador ya aparece aceptado, de acuerdo con el backend. Solo la contraparte sin aceptación puede pulsar Aceptar propuesta. Se muestran ambos participantes y sus booleanos reales de aceptación.
- agreed: aceptado por ambos, con mensaje de reserva únicamente si listing_status es reserved. El precio del acuerdo se distingue del precio original del aviso.
- cancelled: estado persistido y acciones de propuesta/aceptación/cancelación ocultas; se informa que el acuerdo no puede reemplazarse.
- completed: solo lectura del estado existente; sin cancelación ni acciones de W-13.
- Cancelar se ofrece para proposed/agreed y usa un diálogo de confirmación que explica el efecto y el límite de un único acuerdo. El usuario puede cerrar el diálogo conservando el acuerdo.
- 400 muestra revisión de datos; 409 muestra conflicto y refresca el detalle; errores de red conservan el borrador y refrescan el estado antes de permitir reintento. 401 conserva el manejo existente de sesión; 403/404 eliminan el detalle y muestran el estado específico sin formulario.
- Todas las acciones pasan por la exclusión mutua de useConversation: se pausa/aborta la lectura, se bloquean acciones concurrentes y doble envío, se aplica la respuesta real y se reanuda el polling. Las respuestas antiguas de lectura no sobrescriben el acuerdo nuevo; al desmontar se ignoran respuestas tardías.

La página reproduce las dos columnas de W-11: formulario/revisión a la izquierda y contexto compartido del aviso a la derecha; en móvil se apilan. Reutiliza AppShell, ConversationContext, tokens, fuentes, aviso de seguridad y PrimeVue Button/InputText/Dialog. Los textos están en vue-i18n en ambos idiomas.

## Archivos de esta etapa

Base: C:\Users\USER\OneDrive\Documentos\GitHub\upcx-web.

Creados:

- src/types/deal.ts — DTO de acuerdo, modelo de UI, entrada y borrador.
- src/mappers/deal.ts — conversión snake_case, con estado y aceptaciones reales.
- src/services/dealService.ts y src/services/dealService.spec.ts — tres mutaciones y validación del contrato.
- src/features/deals/validation.ts y validation.spec.ts — precio, campus, lugar y tiempo.
- src/features/deals/useDeal.ts y useDeal.spec.ts — elegibilidad, borrador, errores, acciones y bloqueo de duplicados.
- src/components/deals/DealPanel.vue — formulario, resumen inmutable, aceptación y diálogo de cancelación.
- src/assets/styles/deals.css — desktop/mobile según W-11 y tokens compartidos.
- src/i18n/dealMessages.ts — español e inglés.
- e2e/deals-live.spec.ts — recorrido con backend real y pruebas de acceso/conflictos.
- e2e/deals.spec.ts — errores y estados controlados, validación, diálogo, idioma y bloqueo de aceptación duplicada.
- docs/deals-integration.md — este informe.

Modificados:

- src/types/chat.ts — deal nullable en el contrato de detalle/modelo existente.
- src/mappers/chat.ts — mapear el acuerdo de todas las respuestas de conversación.
- src/services/chatService.ts — helper requestConversation compartido por el servicio de acuerdos.
- src/features/chats/useConversation.ts — canal de mutación serializado con polling/envío de mensajes, cancelación y limpieza.
- src/features/chats/useConversation.spec.ts — dos pruebas de concurrencia/cancelación y actualización del fixture de detalle.
- src/components/chats/ConversationContext.vue — slot de acción y contraparte opcional para W-11.
- src/views/ChatsView.vue — integra W-11, enlaces y estado de acuerdo en W-10.
- src/router/index.ts — ruta protegida conversation-deal reutilizando ChatsView.
- src/layouts/AppShell.vue — Chats activo en la nueva ruta.
- README.md — enlace a la documentación de W-11.

## Validación y resultados

| Verificación                                                         | Resultado                                                                                                                                                   |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| npm test                                                             | 161 pruebas aprobadas en 22 archivos, 31 pruebas nuevas; incluye toda la suite anterior.                                                                    |
| TypeScript: node node_modules/vue-tsc/bin/vue-tsc.js --build --force | Aprobado; también se ejecutó en el build final.                                                                                                             |
| npm run build                                                        | Aprobado con el comando estándar en el repositorio original. Advertencia de chunk principal 523.32 kB; no bloquea.                                          |
| E2E pertinentes Chrome desktop/mobile                                | 36 escenarios validados: 34 aprobados en la corrida de regresión y 2 aprobados tras corregir la espera de cierre de diálogo y reejecutar con --last-failed. |
| W-11 real                                                            | Aprobado completo en ambos tamaños: propuesta, contraparte, aceptación, reserva, persistencia, cancelación independiente y errores HTTP.                    |
| W-09/W-10, marketplace, sesión y previews                            | Regresión aprobada en ambos tamaños; no se alteraron los previews.                                                                                          |
| Formato y diff                                                       | Verificados mediante Prettier y git diff --check.                                                                                                           |

El recorrido real creó A y B, publicó desde la UI de A, encontró/contactó con B y envió un mensaje. A propuso por UI; B visualizó por polling y aceptó; A recibió el estado por polling, sin recarga. Se comprobaron por GET los dos flags de aceptación, status agreed y la publicación reserved; se recargó B y persistió el acuerdo.

Para cancelación se creó otro aviso/conversación independiente con las mismas cuentas. B propuso y A aceptó; A canceló mediante confirmación de UI. B vio cancelled por polling y después de recargar; el aviso volvió a available y un nuevo POST deal fue rechazado con 409. El chat siguió disponible. Se comprobaron también repetición de aceptación y propuesta (409), datos inválidos (400), ID inexistente (404), ausencia de cookie (401), y los tres POST con una tercera cuenta ajena de control (403). No hubo errores JS ni advertencias Vue/i18n en los recorridos reales; se comprobó ausencia de scroll horizontal móvil.

Una primera versión del test real validaba campus/fecha inválidos después de reservar, y recibió correctamente 409 antes de esas validaciones de dominio. Se movió esa comprobación al estado disponible y se reejecutó el recorrido completo con éxito. En el test de diálogo se añadió espera por desmontaje antes de reabrir para evitar dos botones accesibles con el mismo nombre durante la transición; ambos casos fallidos se reejecutaron y pasaron.

Las pruebas crean cuentas e imágenes sintéticas y conversaciones locales. Cancelan únicamente sus propios acuerdos de prueba y retiran sus avisos. No borran cuentas/conversaciones ni registros previos; el API no tiene endpoints de eliminación de esos datos.

### EPERM

Una ejecución de Vitest se detuvo antes de ejecutar tests: 22 suites, EPERM: operation not permitted, realpath, incluyendo src/mocks/catalog.spec.ts y src/features/deals/useDeal.spec.ts, en la resolución de Vite. Se repitió npm.cmd test sin cambiar archivos ni configuración y pasaron las 161 pruebas. Se documenta como fallo intermitente de resolución del entorno; no se atribuye a una causa más concreta sin evidencia. No hubo EPERM en TypeScript, build o E2E. No se movió/copió el proyecto, no se modificaron configs, lockfiles, permisos ni symlinks para eludirlo.

Comandos reproducibles:

```powershell
npm.cmd test
node node_modules/vue-tsc/bin/vue-tsc.js --build --force
npm.cmd run build
node scripts/check-preview-build.mjs
$env:E2E_BROWSER_CHANNEL='chrome'
$env:UPCX_LIVE_API='1'
npm.cmd run test:e2e -- e2e/deals.spec.ts e2e/deals-live.spec.ts e2e/chats.spec.ts e2e/chats-live.spec.ts e2e/marketplace-live.spec.ts e2e/session.spec.ts e2e/preview.spec.ts --workers=2
```

## Diferencias diseño/backend y alcance

- El mock-up incluye Nota para la otra persona. DealInput no tiene ese campo: se omitió el control, sin enviar ni simular una nota persistida. Las notas se pueden conversar en W-10 como mensajes normales.
- El diseño muestra un punto de encuentro con lista; el API admite un string libre y no expone catálogo de lugares. Se usa un campo de texto validado.
- OpenAPI exige price aunque el formulario del mock-up no lo muestra editable. Se incorporó Precio acordado en soles separado del precio de referencia del aviso.
- La revisión se presenta como datos de solo lectura, en lugar de campos que parezcan modificables. No existe PUT/PATCH/modificación/reemplazo; cancelled también ocupa permanentemente el único acuerdo de esa conversación.
- Proponer ya acepta por quien crea. La segunda aceptación es la que reserva. Se usan los flags reales y no se ofrece repetir la aceptación al creador.
- El backend admite cancelar proposed/agreed y repetir cancelled, pero rechaza completed. La UI ofrece cancelar solo proposed/agreed; no ofrece repetir una cancelación ya reflejada.
- Solo la reserva asociada a este acuerdo se libera al cancelar; no se promete liberar una reserva ajena.
- W-12 evidencia y W-13 gestión/cierre permanecen fuera de alcance. No se añadió Gestionar entrega, confirmación de entrega, reseñas ni acciones simuladas.
- Las mutaciones no tienen claves de idempotencia. El frontend bloquea duplicados concurrentes y refresca después de un fallo, pero no puede garantizar el resultado de una respuesta de red perdida; siempre prevalece el detalle persistido del servidor.
