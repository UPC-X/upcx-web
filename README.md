# UPC-X Web

Aplicación web de UPC-X: marketplace para estudiantes UPC verificados con correo institucional. Vue 3 y TypeScript; consume la API de `upcx-api`. Colores, tipografías y pantallas siguen el diseño del informe (`report-UPC`).

## Stack

- Vue 3 y Vite; Vue Router 5 en modo historial
- PrimeVue 4.5.5 con el tema UPC-X. `primevue`, `@primeuix/themes` (1.2.2) y `primeicons` (7.0.0) están fijados a versiones exactas de licencia MIT para evitar el aviso de licencia; no subirlos sin revisarla.
- vue-i18n (`es_419` por defecto, `en_US`). Cada petición envía `Accept-Language` (`es-419` o `en-US`) según el idioma de la app.
- Vitest (unitarias) y Playwright (e2e)

## Requisitos

- Node.js 22.12 o superior y menor que 25 (ver `.nvmrc`)
- npm 10 o superior

## Desarrollo

```bash
npm install
npm run dev
```

Abrir <http://127.0.0.1:4200>. Vite reenvía `/api` a `http://localhost:8080`, por lo que la API debe estar corriendo (ver `upcx-api`). `public/config.json` define el origen de la API en el despliegue.

Las rutas `/preview/*` muestran datos de ejemplo sin API y solo existen en desarrollo. `npm run build` las excluye; comprobarlo con `node scripts/check-preview-build.mjs`.

## Verificación

```bash
npm run format:check
npm test
npm run build
npm run test:e2e
```

El e2e necesita Chromium: `npx playwright install chromium`. La suite simulada corre como en CI, sin nada escuchando en el puerto 8080: Vite reenvía `/api`, y una llamada sin simular llegaría a la API real. Las pruebas en vivo (`UPCX_LIVE_API=1`) requieren la API local con `COOKIE_SECURE=false`, PostgreSQL y Mailpit; no ejecutarlas contra producción.
`MAILPIT_URL` permite seleccionar el origen local de Mailpit (predeterminado `http://localhost:8025`), por ejemplo `http://127.0.0.1:18025` para un entorno descartable separado.

## Coordinación y cierre

Requiere el contrato 0.9.0 de `upcx-api`. La API decide las reglas; la web las muestra y envía lo que cada paso necesita.

- A lo sumo un acuerdo abierto por conversación. Tras una cancelación (motivo opcional, hasta 300 caracteres) o una inasistencia se puede proponer otro en el mismo chat, hasta tres no concretados. El precio puede ser 0.
- Cada paso envía el `dealId` que muestra la pantalla, y aceptar envía también su `revision`. Si la pantalla quedó desactualizada, la API responde 409 con un `code`, que `src/i18n/apiErrorMessages.ts` traduce en es y en.
- La inasistencia se declara desde 15 minutos después del encuentro y sin confirmaciones de entrega.
- Si nadie confirma la entrega en los siete días posteriores al encuentro, la API cancela el acuerdo. Su paso `expired` no tiene actor, así que la web lo atribuye a UPC-X y el cierre lo explica.
- Una oferta continua no reserva el aviso: tras completar una compra, el mismo comprador puede coordinar otra.
- El historial de acuerdos está en `/conversaciones/:id/acuerdo`. `?acuerdo=<id>` en `/cierre` o `/evidencias` abre un acuerdo anterior para reseñarlo o leer sus comprobantes.
- Comprobantes: imagen con medio, importe y referencia (1 a 4 caracteres) opcionales. La contraparte confirma la recepción o reporta una discrepancia con nota opcional; el autor la corrige con un comprobante nuevo. UPC-X no verifica pagos.
- Reseñas: una por participante y acuerdo completado, de 1 a 5 estrellas y comentario opcional de hasta 1000 caracteres. La reputación cuenta la más reciente de cada autor.
- El formulario de encuentro consulta los puntos sugeridos por campus en `/api/meta`, usa sus etiquetas en es/en y conserva el valor estable al enviar. Se puede escribir o ajustar el punto; las sugerencias no garantizan seguridad. La pantalla recomienda un lugar concurrido dentro del campus, revisar el producto y comprobar el destinatario.

## Notificaciones y comunicación

- `/notificaciones` muestra propuestas, cambios, cancelaciones, vencimientos, inasistencias, comprobantes, cierres y reseñas. Se puede filtrar por sin leer, abrir el acuerdo correspondiente y marcar una o todas como leídas.
- Las insignias de Chats y Alertas consultan `/me/summary`: sus totales son exactos aunque solo se haya cargado una página. Se actualizan cada 30 segundos, al recuperar el foco y al marcar mensajes o notificaciones como leídos.
- El chat carga el detalle al abrirse. Cada 5 segundos refresca las condiciones sin mensajes y descarga únicamente los nuevos, con cursor estable. Los reintentos de un mismo mensaje conservan `clientId` para evitar duplicados.
- Cada actividad cargada se marca leída una vez con `/conversations/{id}/read`; no depende de `unread_count`, que pertenece a la bandeja y no al detalle. Luego se actualiza el resumen exacto.
- El catálogo y el detalle usan `is_favorite` sin descargar todos los favoritos. Mis avisos, Guardados y conversaciones usan `X-Total-Count`; el perfil filtra por estado en la API y el buzón ofrece solo sin leer.
- Los avisos vendidos o retirados se pueden republicar: se revisa un borrador precargado y se crea otro aviso con las mismas imágenes. Se admite precio 0 en publicación, edición y coordinación.
- El detalle del vendedor muestra las ventas y los avisos activos exactos de su perfil público.
- En mi reputación se muestra `completed_deals_count` (compras y ventas completadas, sin inferirlo de páginas del historial) y el porcentaje de reseñas de 4 o 5 estrellas sobre el total. Sin reseñas se muestra el estado vacío.
- El vendedor puede revisar y confirmar que compartirá su número de pago como un mensaje privado. Usa el envío existente con `clientId` y conserva el borrador del chat. Solo se comparten números de 9 dígitos; los números legados sin cambiar pueden conservarse al editar otros datos, pero deben actualizarse para compartirlos.
- Los errores HTTP conservan `Retry-After` y `X-Request-Id` para esperar ante cuotas y correlacionar fallos. Los títulos del navegador siguen el idioma seleccionado.

## Reportes y soporte

- En el detalle de un aviso ajeno, un estudiante con sesión puede reportarlo. El aviso sigue disponible. Si es propio y está en revisión, el detalle lo indica; los demás no ven esa marca.
- `/soporte` recupera la sesión también al entrar directamente o recargar. Si no se puede comprobar por una falla de red, ofrece reintentar antes de elegir el formulario.
- Con sesión envía a `POST /api/support`; sin sesión solicita correo de respuesta y usa `POST /api/support/guest` sin cookies. Solo una respuesta válida muestra el número de recepción. Una falla conserva los campos y un 429 muestra la espera y la referencia de solicitud.
- Mis solicitudes consulta `GET /api/me/support` con páginas de 20 y `Cache-Control: no-store`; muestra exclusivamente el historial de la cuenta con sus estados. Las consultas invitadas no se vinculan automáticamente a una cuenta ni se listan públicamente.

## Sesión

La sesión es la cookie HttpOnly `upcx_session` emitida por la API. Las peticiones usan `credentials: include` y la cabecera `X-UPCX-Client: web`; el navegador no guarda tokens.

## Rutas

| Área           | Rutas                                                                                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Acceso         | `/acceso/registro`, `/acceso/iniciar-sesion`, `/acceso/verificacion`, `/acceso/recuperar`, `/acceso/restablecer`                                                         |
| Marketplace    | `/inicio`, `/guardados`, `/avisos/:id`, `/publicar`, `/publicar/previsualizacion`, `/mis-avisos`, `/mis-avisos/:id`                                                      |
| Notificaciones | `/notificaciones`                                                                                                                                                        |
| Conversaciones | `/chats`, `/conversaciones/:id`, `/conversaciones/:id/acuerdo`, `/conversaciones/:id/evidencias`, `/conversaciones/:id/cierre` (las dos últimas aceptan `?acuerdo=<id>`) |
| Cuenta y ayuda | `/perfil`, `/ayuda`, `/terminos`, `/soporte`                                                                                                                             |

## Estructura

```text
src/
├── assets/styles/    # tokens (--upcx-*) y estilos
├── components/       # componentes por área
├── features/         # composables y validaciones por caso de uso
├── i18n/             # traducciones
├── layouts/          # AppShell y AuthLayout
├── mappers/          # DTO snake_case de la API a modelos de interfaz
├── router/           # rutas
├── services/         # acceso a la API
├── types/            # tipos compartidos
├── views/            # vistas por ruta
└── mocks/, preview/  # datos y vistas de ejemplo, solo en desarrollo
```
