# W-13 · Cierre de transacción y reseñas

Implementación en UPC-X/upcx-web, rama feature/vue-rebuild, sobre el estado local de W-01 a W-12. Se conservaron los cambios existentes. No se realizaron commits ni cambios en upcx-api, autenticación, dependencias o previews.

## Referencias revisadas antes de implementar

- UPC-X/report-UPC, develop, commit 84e2385e9665f1ec8375d4aab357a122da94ca17.
- README: General/Web Style Guidelines, wireframes W-13 desktop/mobile, mock-ups W-13 y variantes W-13a–k, wireflow y User Flow UG-04. Revisión visual de los estados de confirmación, contraparte, reseña, éxito, cancelación e inasistencia.
- upcx-api/docs/openapi.json: ConversationDetail, Deal, Review, ReviewRecord, PublicProfile y operaciones existentes.
- Marketplace.detail, Marketplace.transition, Marketplace.review y Marketplace.studentProfile; MarketController y validación real de ReviewInput.

Se reutilizan AppShell, ConversationContext, tarjetas, tokens, tipografías Inter/Plus Jakarta Sans, PrimeVue, controles accesibles y traducciones es_419/en_US. Distribución con tarjeta de contexto lateral en escritorio y apilada en móvil.

## Rutas y navegación

- Nueva ruta protegida: /conversaciones/:id/cierre, nombre conversation-closeout.
- Acceso mediante “Gestionar entrega” desde W-10 Conversación, W-11 Acuerdo y W-12 Evidencias.
- Desde el cierre se puede volver al chat, consultar el acuerdo y abrir sus evidencias. La cancelación sigue perteneciendo a W-11 y conserva su diálogo existente.
- /perfil muestra la reputación recibida real del estudiante autenticado. El perfil del vendedor en W-05 mantiene su consulta existente; refleja la reputación actual al abrir/recargar la vista. No se creó una ruta nueva de perfiles ni un historial transaccional adicional.

## Endpoints

| Endpoint                                  | Integración                                                                                                           |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| GET /api/conversations/{id}               | Estado, participantes, buyer_confirmed, seller_confirmed, mensajes y reviews. Polling W-10 cada 5 segundos.           |
| POST /api/conversations/{id}/deal/confirm | Confirma la entrega del participante autenticado. Sin campos nuevos ni cuerpo inventado. Devuelve ConversationDetail. |
| POST /api/conversations/{id}/reviews      | Únicamente rating y comment. Devuelve ConversationDetail con la reseña persistida.                                    |
| GET /api/students/{id}?limit=20&offset=…  | Reputación global y reseñas recibidas, con paginación real.                                                           |

Se mantienen credentials: include, cookies HttpOnly y X-UPCX-Client: web en las mutaciones mediante apiClient existente. La aplicación no guarda sesión ni reseñas en localStorage. Consultas de reputación con cache: no-store.

## Confirmación bilateral y fuente de verdad

- Solo los participantes, con acuerdo agreed y aviso reservado, pueden iniciar una confirmación. El backend comprueba además reserved_deal_id: ConversationDetail no expone ese identificador y la última autorización siempre corresponde al servidor.
- Diálogo previo; botón deshabilitado durante el envío; bloqueo común de useConversation evita mutaciones simultáneas, envíos de chat y dobles clics.
- Se muestran los nombres reales y los flags buyer_confirmed/seller_confirmed. Una única confirmación conserva agreed y el aviso reserved; se muestra quién falta.
- Únicamente la respuesta del backend puede devolver completed y listing_status sold tras ambas confirmaciones. Vue no modifica esos estados de forma optimista.
- El backend es idempotente si el mismo participante confirma otra vez mientras el acuerdo sigue agreed: responde 200 sin completarlo por sí solo. La interfaz evita ofrecer esa repetición. Una confirmación posterior a completed responde 409.
- No hay requisito de evidencia de pago ni restricción adicional por hora del encuentro para confirmar. La entrega tampoco verifica pagos.
- proposed y cancelled son de lectura: no habilitan confirmación ni reseñas. Ausencia de acuerdo muestra un aviso. El acuerdo sigue siendo único por conversación, incluso tras cancelación.

## Reseñas y reputación

- Elegibilidad: participante de un acuerdo completed, sin reseña propia previa para ese deal_id. El servidor aplica la misma regla bajo bloqueo transaccional.
- Estrellas mediante grupo de radio accesible: entero de 1 a 5. Comentario obligatorio, no vacío, entre 1 y 1000 caracteres; se recortan espacios exteriores al enviar. Nunca se envían campos extra.
- Éxito solo después de una respuesta correcta que contenga la reseña del autor y acuerdo actuales. Se conserva el borrador ante error; no hay reenvío automático.
- Reseñas de la entrega con rating, comment, created_at y autor derivado de reviewer_id contra los participantes reales. El API de la conversación no proporciona reviewer_name; no se inventa ese campo.
- Recargar vuelve a mostrar la reseña persistida y retira el formulario. Los cambios de la contraparte aparecen por polling; al cambiar las reseñas se refresca su reputación.
- Los perfiles usan rating y review_count globales devueltos por el API. No se calcula el total a partir de la página cargada ni se inventan ventas, entregas o distribución de estrellas. “Ver más reseñas” usa limit/offset y evita repetir registros por ID.
- No se ofrecen edición, eliminación ni una segunda reseña, porque no existen esas operaciones.

## Errores, concurrencia y ciclo de vida

- 400: datos inválidos; mensaje y borrador conservado.
- 401: manejador existente elimina la sesión y lleva al login.
- 403: participante no autorizado o reserva incompatible; se retira la conversación y no se mantiene contenido accesible.
- 404: conversación, acuerdo o perfil inexistente; estado claro sin éxito ficticio.
- 409: estado cambiado o reseña duplicada; se consulta de nuevo el detalle y se deshabilitan las acciones según la respuesta actual.
- Error de red o respuesta incierta: se intenta consultar el detalle antes de permitir un nuevo intento; no se repite automáticamente el POST.
- No se añade otro temporizador. useCloseout opera con mutate y el bloqueo de useConversation; el polling existente se suspende durante la mutación y se reanuda después.
- Al salir se abortan las peticiones de la conversación/reputación; se limpian los borradores y se ignoran respuestas tardías.

## Archivos de esta integración

Creados:

- src/types/review.ts
- src/mappers/review.ts
- src/services/closeoutService.ts
- src/services/closeoutService.spec.ts
- src/features/closeout/validation.ts
- src/features/closeout/validation.spec.ts
- src/features/closeout/useCloseout.ts
- src/features/closeout/useCloseout.spec.ts
- src/features/closeout/useStudentReputation.ts
- src/features/closeout/useStudentReputation.spec.ts
- src/components/closeout/CloseoutPanel.vue
- src/components/closeout/StudentReputation.vue
- src/assets/styles/closeout.css
- src/i18n/closeoutMessages.ts
- e2e/closeout.spec.ts
- e2e/closeout-live.spec.ts
- docs/closeout-integration.md

Modificados para W-13 (algunos ya tenían cambios locales de W-11/W-12):

- src/types/deal.ts y src/mappers/deal.ts: conservar los dos flags reales de entrega.
- src/types/chat.ts y src/mappers/chat.ts: modelos y mapeo de reseñas reales.
- src/services/marketplaceService.ts: AbortSignal, paginación y lectura de reputación sin caché.
- src/router/index.ts: ruta protegida.
- src/views/ChatsView.vue: rama W-13 y enlaces sobre la conversación existente.
- src/components/deals/DealPanel.vue y src/components/paymentEvidences/PaymentEvidencePanel.vue: enlace al cierre.
- src/views/ProfileView.vue: reputación recibida real.
- src/features/chats/useConversation.spec.ts, src/features/deals/useDeal.spec.ts, src/features/paymentEvidences/usePaymentEvidences.spec.ts y src/services/dealService.spec.ts: actualizar fixtures con los campos reales requeridos; conservar las comprobaciones anteriores.
- e2e/payment-evidences-live.spec.ts: límite de espera de acciones y limpieza que conserva el error original al agotar un timeout, sin retirar validaciones del recorrido previo.
- README.md: enlace a este informe.

Los demás archivos que ya aparecían modificados o sin seguimiento al iniciar pertenecen a las integraciones previas y se conservaron.

## Validación

- npm test: **214 pruebas en 29 archivos, todas pasan**. Son 27 casos nuevos sobre la base de 187: límites del formulario, contrato exacto, ambas perspectivas, estados inhabilitados, persistencia, respuestas tardías, exclusión de concurrencia, conflicto de reseña y reputación paginada.
- TypeScript: node node_modules/vue-tsc/bin/vue-tsc.js --build --force, correcto.
- npm run build: **correcto**, 344 módulos; incluye el chequeo TypeScript. Advertencia existente del chunk principal, ahora 531.79 kB.
- E2E: **90 escenarios distintos aprobados**, desktop/mobile. Tanda específica W-13: 22/22; regresión conjunta W-10/W-11/W-12/W-13, marketplace, sesiones y previews: 89/90 en el primer intento, con timeout del recorrido W-12 desktop. Repetición independiente W-12/W-13 real: 4/4, incluido el escenario que agotó el tiempo. Los casos repetidos no se suman como escenarios nuevos. Chrome instalado, E2E_BROWSER_CHANNEL=chrome, UPCX_LIVE_API=1 y --workers=2.
- Formato Prettier de los archivos de W-13 y git diff --check con core.autocrlf=false: correctos; no se cambió la configuración de Git.
- node scripts/check-preview-build.mjs: **correcto sobre el build final actualizado**, sin rutas ni datos mock de previews en producción.

### Recorrido con backend real

Dos cuentas nuevas de prueba mediante OTP/Mailpit, imágenes ficticias y publicaciones sintéticas; una tercera cuenta independiente para permisos. Ejecutado en 1440×1000 y 390×844:

1. A publica desde W-07/W-08; B encuentra el aviso, contacta desde W-05 y envía un mensaje en W-10.
2. A propone en W-11; B acepta; ambos ven agreed y el aviso reservado.
3. B consulta W-12 y navega al cierre. La evidencia es opcional, no se adjunta en este recorrido; la regresión de W-12 comprueba sus cargas privadas.
4. A confirma: seller_confirmed=true, buyer_confirmed=false, agreed y reserved. Recarga y polling mantienen ese estado.
5. Repetición de A todavía agreed: 200 idempotente. Reseña anticipada de B: 409.
6. B confirma: ambos flags true, completed y aviso sold. Repetición tras cierre: 409.
7. Validaciones del servidor: rating 0/6, comentario vacío y más de 1000 caracteres devuelven 400.
8. A reseña con 5; B con 4. Ambos ven las dos reseñas después de polling y recarga; las duplicadas devuelven 409.
9. Perfil de A: rating 4 y review_count 1; perfil de B: rating 5 y review_count 1. También se verifica el perfil del vendedor desde W-05.
10. Cuenta anónima: confirmación y reseña 401. Tercera cuenta: ambas operaciones 403 y vista protegida sin contenido de la conversación. Identificadores inexistentes: 404.
11. Sesión invalidada mediante logout real: POSTs 401 y navegación al login. La prueba de sesión vencida durante una mutación se cubre además con respuesta 401 controlada, sin modificar autenticación.
12. Caso independiente agreed: cancelar mediante W-11, abrir W-13 cancelled, sin confirmación ni formulario; operaciones directas responden 409.

La limpieza usa únicamente endpoints normales. Los avisos vendidos y acuerdos completados no se pueden cancelar ni retirar en el backend actual (409); esos registros ficticios quedan como transacciones completadas locales. Los avisos del caso independiente cancelado se retiran. No se alteró la base de datos ni el backend para borrarlos.

## Diferencias entre el diseño y el backend

| Diseño / variante                                 | Implementación basada en el API                                                                                       |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| W-13e/f, declaración de inasistencia              | Sin endpoint, estado ni metadatos persistibles: no se ofrece una acción ficticia.                                     |
| Disputa, discrepancia o calificación anticipada   | No hay operaciones de cierre para esos flujos. Reseñar exige completed.                                               |
| W-13c/g/h/i, motivo y notificación de cancelación | Se reutiliza cancelación W-11. No se solicita motivo que no se pueda guardar ni se afirma que alguien fue notificado. |
| W-13d, éxito y enlace a historial W-14            | Éxito en la misma ruta y reseñas persistidas; regreso al chat/perfil existentes. W-14 queda fuera del alcance.        |
| W-13b/j, reseña de ambas perspectivas             | Se utiliza el mismo componente con participantes y elegibilidad reales, sin cambiar de identidad ni simular datos.    |
| Reputación ampliada / estadísticas                | Solo promedio global, cantidad de reseñas y lista recibida, que el API proporciona.                                   |
| Evidencia o cierre como confirmación de pago      | Ninguno verifica pagos; no se muestra “Pago confirmado”.                                                              |

## Incidencias encontradas

- EPERM en Vite al arrancar automáticamente el servidor de Playwright: realpath de src/main.ts. Se inició el mismo servidor con npm run dev, sin modificar configuración ni copiar el proyecto.
- EPERM en una ejecución encadenada del build: realpath de index.html. La validación de previews de esa ejecución correspondía al build previo; no se consideró comprobación del build final. El build normal independiente posterior pasó, y se comprobó otra vez la exclusión de previews.
- Se corrigieron durante la implementación un enlace W-11 al cierre ubicado en la rama de formulario equivocada, fixtures que dejaban una petición de bandeja sin interceptar y diagnósticos TypeScript. Sus pruebas se volvieron a ejecutar.
- Timeout de 120 segundos en W-12 real desktop durante la tanda conjunta. La limpieza anterior ocultó el punto original del fallo; se acotó la espera de acciones y se hizo que la limpieza conserve el error original. El mismo recorrido pasó después en escritorio y móvil, sin modificar la funcionalidad de W-12 ni eliminar sus comprobaciones. La causa puntual de ese primer timeout no quedó aislada.
- Vite conserva la advertencia del tamaño del chunk principal, ya existente; no se cambió la configuración para ocultarla.

## Fuera de alcance

Sin endpoints nuevos, cambios de backend, sistema de chat/acuerdos paralelo, no-show, disputas, notificaciones simuladas, edición de reseñas, W-14 ni commits. Los previews de desarrollo siguen separados de producción.
