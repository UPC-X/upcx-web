# W-12 · Evidencia de pago real

Implementación en `UPC-X/upcx-web`, rama `feature/vue-rebuild`. Se conservaron los cambios locales de W-11 y no se realizó ningún commit. No se modificaron upcx-api, la autenticación ni los previews de desarrollo. W-13 queda fuera del alcance.

## Diseño y contrato revisados

- Reporte local UPC-X/report-UPC en develop, commit `49c28c0fec9ba271b3dce050e53dc996b3ff7ba9`: README, General/Web Style Guidelines, wireframes W-12 desktop/mobile, mock-ups W-12 y variantes W-12a/b/c/d, wireflow y User Flow UG-04.
- Contrato OpenAPI de upcx-api y PaymentEvidenceController, PaymentEvidenceService, ImageService e ImageController. El backend comprueba participantes, acuerdo agreed y reserved_deal_id mediante una transacción; las consultas no restringen el estado del acuerdo.
- Se reutilizan AppShell, ConversationContext, los estilos y componentes PrimeVue existentes. La vista conserva las tarjetas, colores, tipografías y distribución desktop/mobile del reporte, con mensajes accesibles y confirmación modal.

## Ruta e integración

Ruta protegida: `/conversaciones/:id/evidencias`, nombre `conversation-evidences`. Acceso desde W-10 cuando existe un acuerdo y desde W-11. Permite volver al chat y consultar el acuerdo.

Se monta sobre ChatsView y useConversation existentes. El polling de W-10, cada cinco segundos, actualiza el acuerdo y dispara la consulta de evidencias y reserva; no se añade otro temporizador de chat. Las mutaciones comparten el bloqueo y AbortSignal de la conversación. Una operación en curso impide enviar mensajes, modificar el acuerdo o volver a adjuntar simultáneamente.

| Endpoint                                       | Uso                                                                         |
| ---------------------------------------------- | --------------------------------------------------------------------------- |
| GET /api/conversations/{id}/payment-evidences  | Lista ordenada de metadatos reales.                                         |
| POST /api/conversations/{id}/payment-evidences | multipart/form-data con el único campo file.                                |
| GET /api/payment-evidences/{id}/image          | Lectura autenticada de la imagen privada.                                   |
| GET /api/conversations/{id}                    | Polling existente del chat y estado del acuerdo.                            |
| GET /api/listings/{id}                         | Comprueba status y reserved_deal_id, también inmediatamente antes de subir. |

ConversationDetail no devuelve reserved_deal_id. Esa consulta auxiliar al aviso permite comprobar la reserva exacta; no basta con que listing_status diga reserved. El backend mantiene la última decisión ante una carrera con cancelación.

## Comportamiento y privacidad

- Selección JPEG/PNG, límite binario de 5 MiB (5 × 1024 × 1024 bytes) y 20.000.000 píxeles. Se inspeccionan firma y dimensiones antes de decodificar, y después se comprueba que el navegador pueda abrir la imagen. No se confía únicamente en la extensión o MIME declarado.
- Vista previa, nombre del archivo seleccionado, opción de quitarlo y confirmación antes del POST. El éxito muestra “Evidencia adjuntada”; no confirma un pago.
- Lista de imágenes con autor identificado por author_id frente a los participantes de la conversación y fecha created_at. No se inventan campos ausentes del API.
- Nuevas cargas solo con acuerdo agreed, aviso reserved y reserved_deal_id idéntico al acuerdo. proposed, cancelled, completed, ausencia de acuerdo o reserva diferente impiden adjuntar.
- La lectura de evidencias existentes permanece disponible en cancelled y completed; no exige que la reserva siga vigente.
- Cookies con credentials: include y X-UPCX-Client: web. El navegador determina el boundary del multipart; no se fuerza Content-Type JSON.
- Las imágenes se obtienen por ID de evidencia desde el endpoint privado, con cache: no-store. No se utiliza /api/images/{image_id} ni image_url arbitrario. El endpoint público sigue usándose únicamente para fotografías del aviso.
- Blobs y object URLs solo en memoria. Se abortan peticiones y se revocan URLs al reemplazar o quitar archivos, fallar la decodificación, cambiar permisos o salir. No hay imágenes privadas en localStorage, IndexedDB, Cache Storage ni otras cachés persistentes de la aplicación.
- Estados de carga, revisión, envío, vacío, error y éxito. Errores 400, 401, 403, 404, 409, 413 y 503 con textos es_419/en_US. 401 usa el manejador de sesión existente; 403/404 no muestran un éxito ficticio. Ante respuesta incierta no se reenvía automáticamente: se consultan los datos actuales antes de reintentar.

## Archivos de W-12

Nuevos:

- src/types/paymentEvidence.ts
- src/mappers/paymentEvidence.ts
- src/services/paymentEvidenceService.ts
- src/services/paymentEvidenceService.spec.ts
- src/features/paymentEvidences/validation.ts
- src/features/paymentEvidences/validation.spec.ts
- src/features/paymentEvidences/usePaymentEvidences.ts
- src/features/paymentEvidences/usePaymentEvidences.spec.ts
- src/features/paymentEvidences/usePrivateEvidenceImage.ts
- src/components/paymentEvidences/PaymentEvidencePanel.vue
- src/components/paymentEvidences/PaymentEvidenceCard.vue
- src/assets/styles/payment-evidences.css
- src/i18n/paymentEvidenceMessages.ts
- e2e/payment-evidences.spec.ts
- e2e/payment-evidences-live.spec.ts
- docs/payment-evidences-integration.md

Modificados para esta integración:

- src/services/apiClient.ts: extracción de la petición común y soporte Blob privado; conserva cookies, cabeceras y manejador 401.
- src/features/chats/useConversation.ts: operación genérica bajo el bloqueo existente; mutate de acuerdos mantiene su comportamiento.
- src/views/ChatsView.vue: rama W-12 y accesos, sobre el chat existente.
- src/components/deals/DealPanel.vue: acceso a evidencias para cualquier acuerdo existente.
- src/router/index.ts: ruta protegida.
- README.md: enlace a este informe.

Los restantes cambios de W-11 que ya aparecían en git status son previos a W-12 y permanecen intactos.

## Validación

- npm test: **187 pruebas, 25 archivos, todas pasan**; 26 casos nuevos de W-12. Incluyen dimensiones PNG/JPEG, límites, multipart real, errores, reserva exacta, bloqueo de duplicados, polling, lectura en estados no admitidos para carga, limpieza y respuestas tardías.
- TypeScript: node node_modules/vue-tsc/bin/vue-tsc.js --build --force, correcto.
- npm run build: correcto. Conserva la advertencia de tamaño del chunk principal existente; no se cambió la configuración para ocultarla.
- E2E finales: **68 casos distintos aprobados**, sumando la tanda de 44 casos (W-10/W-11/W-12) y la tanda final de 52 (W-12, sesiones, marketplace y previews; 28 casos se repiten). W-12 tiene 32 casos desktop/mobile, incluidos dos recorridos con API real. Se usó Chrome instalado, E2E_BROWSER_CHANNEL=chrome y UPCX_LIVE_API=1, con --workers=2.
- node scripts/check-preview-build.mjs: build de producción sin rutas de preview ni datos mock.
- git diff --check con core.autocrlf=false: correcto, sin cambiar la configuración Git.

Recorrido real en desktop (1440 × 1000) y móvil (390 × 844), con cuentas locales creadas mediante OTP/Mailpit y datos sintéticos:

1. A publica un aviso con imagen; B lo encuentra, contacta y envía un mensaje.
2. Antes del acuerdo y durante proposed, el POST de evidencia devuelve 409.
3. A propone el encuentro; B acepta. El aviso queda reservado para ese acuerdo.
4. B selecciona una imagen “EVIDENCIA FICTICIA / Prueba local UPC-X / Sin valor de pago”, revisa y confirma el envío.
5. A abre evidencias desde el chat, ve la imagen y sus metadatos, y conserva la lectura tras recargar.
6. Sin sesión: 401 en lista, carga e imagen. Tercera cuenta: 403 en lista, carga e imagen y rechazo al abrir la conversación. UUID inexistente: 404. Acceso público por image_id: 404.
7. Archivo corrupto: 400. Archivo mayor de 5 MiB: rechazo 400/413 según la capa que aplica el límite.
8. Segundo aviso/conversación/acuerdo independiente: B adjunta, cancela; A recibe el estado cancelled por polling, sigue leyendo después de recargar y un nuevo POST devuelve 409.
9. Sin errores JavaScript ni advertencias Vue/vue-i18n. Sin desbordamiento horizontal móvil.

Se retiran solo los avisos sintéticos creados por estas pruebas y se cancelan sus acuerdos en la limpieza. No se eliminan registros previos del usuario.

completed se comprueba con contrato/backend revisados, pruebas unitarias y E2E con respuestas controladas; no se ejecuta ni implementa el flujo W-13 para producir ese estado. 413 y 503 se prueban también mediante respuestas controladas, sin provocar indisponibilidad del almacenamiento real.

La primera ejecución E2E detectó dos fallos de sincronización del test al cerrar el diálogo “Seguir revisando”: el selector encontraba durante la transición ambos botones “Compartir evidencia”. Se añadió la espera de cierre del diálogo; la repetición pasó. No era un fallo de persistencia del producto.

No apareció un error EPERM en las ejecuciones de npm test, TypeScript o build de W-12. No se aplicaron soluciones temporales, cambios de permisos del proyecto ni modificaciones de dependencias. El incidente EPERM anterior de W-11 permanece documentado en deals-integration.md.

Para repetir:

- npm test
- node node_modules/vue-tsc/bin/vue-tsc.js --build --force
- npm run build
- E2E_BROWSER_CHANNEL=chrome y UPCX_LIVE_API=1: node node_modules/@playwright/test/cli.js test e2e/payment-evidences.spec.ts e2e/payment-evidences-live.spec.ts e2e/session.spec.ts e2e/preview.spec.ts e2e/marketplace-live.spec.ts --workers=2
- Regresión: node node_modules/@playwright/test/cli.js test e2e/deals.spec.ts e2e/deals-live.spec.ts e2e/chats.spec.ts e2e/chats-live.spec.ts --workers=2

## Diferencias del diseño frente al API

| Diseño W-12 / UG-04                                                          | Implementación con contrato actual                                                                                                                                                       |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W-12b: “Recepción declarada”; W-12d: declarar haber recibido el pago.        | No hay endpoint ni campo de declaración del receptor. No se ofrecen esos botones ni se simula persistencia.                                                                              |
| W-12c: discrepancia, “No reconozco el pago” y “Compartir corrección”.        | No hay estado de discrepancia ni operación de corregir/reemplazar evidencia. Se puede conversar en W-10 y adjuntar otra imagen, si el acuerdo aún lo admite; conserva el historial real. |
| Canal Yape/Plin, referencia, importe de la transferencia y mensaje opcional. | El contrato acepta solo file y devuelve IDs y fecha. No se inventan canal, referencia o importe; los mensajes se escriben en el chat existente.                                          |
| Nombre del archivo después de compartir.                                     | Solo disponible durante la selección; el API no devuelve el nombre original.                                                                                                             |
| Una constancia ilustrada en los mock-ups.                                    | El GET devuelve una lista; se muestran todas las evidencias reales con sus autores y fechas.                                                                                             |
| “Gestionar entrega” y cierre bilateral.                                      | W-13 pendiente por alcance del usuario; no se introduce ninguna acción de cierre.                                                                                                        |

La plataforma no procesa ni verifica pagos. El comprobante adjunto no constituye una confirmación de transferencia.
