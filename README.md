# UPC-X Web

Aplicación web de UPC-X: marketplace para estudiantes UPC verificados con correo institucional. Vue 3 y TypeScript; consume la API de `upcx-api`. Colores, tipografías y pantallas siguen el diseño del informe (`report-UPC`).

## Stack

- Vue 3 y Vite; Vue Router 5 en modo historial
- Controles propios en `src/components/ui` (Button, Dialog, InputText y Textarea), con sus estilos en `src/assets/styles/controls.css`, y una fuente local con solo los iconos usados.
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

Funciona con el contrato 0.12.0 de `upcx-api`, que agrega el trato sin lugar ni hora y las notas de voz. La API decide las reglas; la web las muestra y envía lo que cada paso necesita.

- «Cerrar trato» acuerda el precio. «Fijar lugar y hora» es opcional: propone el primer punto sugerido de la sede y mañana al mediodía, y solo un trato con hora admite reportar inasistencia.
- El chat envía texto, fotos y notas de voz, y cada mensaje se puede responder. Sin texto, el botón redondo graba hasta dos minutos con `MediaRecorder` (WebM, Ogg o MP4, según el navegador); con texto, envía. Las fotos viajan reducidas a 1600 px y sin metadatos. Fotos y audios son privados para los dos participantes y se leen con la sesión.
- El comprobante de pago se manda como foto en el chat. Los comprobantes enviados antes siguen guardados en la API.

- A lo sumo un acuerdo abierto por conversación. Tras una cancelación (motivo opcional, hasta 300 caracteres) o una inasistencia se puede proponer otro en el mismo chat, hasta tres no concretados. El precio puede ser 0.
- Cada paso envía el `dealId` que muestra la pantalla, y aceptar envía también su `revision`. Si la pantalla quedó desactualizada, la API responde 409 con un `code`, que `src/i18n/apiErrorMessages.ts` traduce en es y en.
- Si el trato fijó hora, la inasistencia se declara desde 15 minutos después del encuentro y sin confirmaciones de entrega.
- Si nadie confirma la entrega en los siete días posteriores al encuentro, o al acuerdo cuando no hubo hora, la API cancela el acuerdo. Su paso `expired` no tiene actor, así que la web lo atribuye a UPC-X y el cierre lo explica.
- Una oferta continua no reserva el aviso: tras completar una compra, el mismo comprador puede coordinar otra.
- El historial de acuerdos está en `/conversaciones/:id/acuerdo`. `?acuerdo=<id>` en `/cierre` abre un acuerdo anterior para reseñarlo; los enlaces antiguos a `/evidencias` llevan ahí. UPC-X no verifica pagos.
- Reseñas: una por participante y acuerdo completado, de 1 a 5 estrellas y comentario opcional de hasta 1000 caracteres. La reputación cuenta la más reciente de cada autor.
- Al fijar lugar y hora, el formulario consulta los puntos sugeridos por campus en `/api/meta`, usa sus etiquetas en es/en y conserva el valor estable al enviar. Se puede escribir o ajustar el punto; las sugerencias no garantizan seguridad. La pantalla recomienda un lugar concurrido dentro del campus, revisar el producto y comprobar el destinatario.

## Notificaciones y comunicación

- `/notificaciones` muestra propuestas, cambios, cancelaciones, vencimientos, inasistencias, cierres y reseñas. Se puede filtrar por sin leer, abrir el acuerdo correspondiente y marcar una o todas como leídas.
- Las insignias de Chats y Alertas consultan `/me/summary`: sus totales son exactos aunque solo se haya cargado una página. Se actualizan cada 30 segundos, al recuperar el foco y al marcar mensajes o notificaciones como leídos.
- El chat carga el detalle al abrirse. Cada 5 segundos refresca las condiciones sin mensajes y descarga únicamente los nuevos, con cursor estable. Los reintentos de un mismo mensaje conservan `clientId` para evitar duplicados.
- Cada actividad cargada se marca leída una vez con `/conversations/{id}/read`; no depende de `unread_count`, que pertenece a la bandeja y no al detalle. Luego se actualiza el resumen exacto.
- El catálogo y el detalle usan `is_favorite` sin descargar todos los favoritos. Mis avisos, Guardados y conversaciones usan `X-Total-Count`; el perfil filtra por estado en la API y el buzón ofrece solo sin leer.
- Los avisos vendidos o retirados se pueden republicar: se revisa un borrador precargado y se crea otro aviso con las mismas imágenes. Se admite precio 0 en publicación, edición y coordinación.
- El detalle del vendedor muestra las ventas y los avisos activos exactos de su perfil público.
- En mi reputación se muestra `completed_deals_count` (compras y ventas completadas, sin inferirlo de páginas del historial) y el porcentaje de reseñas de 4 o 5 estrellas sobre el total. Sin reseñas se muestra el estado vacío.
- El chat no ofrece compartir el número de pago, igual que la app: si un mensaje contiene algo con forma de celular peruano (9 dígitos que empiezan por 9, con o sin separadores), debajo aparece «Fuera de UPC-X no hay reseñas, apartado ni reportes.». La nota no bloquea el envío. El número del perfil se conserva y la API no cambia.
- Los errores HTTP conservan `Retry-After` y `X-Request-Id` para esperar ante cuotas y correlacionar fallos. Los títulos del navegador siguen el idioma seleccionado.

## Reportes y soporte

- En el detalle de un aviso ajeno, un estudiante con sesión puede reportarlo. El aviso sigue disponible. Si es propio y está en revisión, el detalle lo indica; los demás no ven esa marca.
- `/soporte` recupera la sesión también al entrar directamente o recargar. Si no se puede comprobar por una falla de red, ofrece reintentar antes de elegir el formulario.
- Con sesión envía a `POST /api/support`; sin sesión solicita correo de respuesta y usa `POST /api/support/guest` sin cookies. Solo una respuesta válida muestra el número de recepción. Una falla conserva los campos y un 429 muestra la espera y la referencia de solicitud.
- Mis solicitudes consulta `GET /api/me/support` con páginas de 20 y `Cache-Control: no-store`; muestra exclusivamente el historial de la cuenta con sus estados. Las consultas invitadas no se vinculan automáticamente a una cuenta ni se listan públicamente.

## Sesión

La sesión es la cookie HttpOnly `upcx_session` emitida por la API. Las peticiones usan `credentials: include`; las escrituras llevan `X-UPCX-Client: web` y GET/HEAD omiten esa cabecera para evitar preflights; el navegador no guarda tokens.

## Rutas

| Área           | Rutas                                                                                                                                                                |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Acceso         | `/acceso/registro`, `/acceso/iniciar-sesion`, `/acceso/verificacion`, `/acceso/recuperar`, `/acceso/restablecer`                                                     |
| Marketplace    | `/inicio`, `/guardados`, `/avisos/:id`, `/publicar`, `/publicar/previsualizacion`, `/mis-avisos`, `/mis-avisos/:id`                                                  |
| Notificaciones | `/notificaciones`                                                                                                                                                    |
| Conversaciones | `/chats`, `/conversaciones/:id`, `/conversaciones/:id/acuerdo`, `/conversaciones/:id/cierre` (acepta `?acuerdo=<id>`; `/conversaciones/:id/evidencias` redirige ahí) |
| Cuenta y ayuda | `/perfil`, `/ayuda`, `/terminos`, `/soporte`                                                                                                                         |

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

## Eficiencia

- Las lecturas, incluida `config.json` del staging que comparte proceso con la API, reintentan fallos de red y 502/503/504 hasta 150 segundos. A los cuatro segundos se anuncia el despertar. Antes de escribir tras diez minutos sin respuesta se comparte una sola sonda de salud; las escrituras se envían una sola vez. Cambiar de pantalla cancela la espera del solicitante.
- `POST /auth/login` aprovecha `student` cuando viene en la respuesta y conserva compatibilidad con la API anterior. La web mantiene perfil y catálogo en memoria; no escribe datos de sesión en el disco del navegador. Las páginas del catálogo se reutilizan 60 segundos, comparten consultas en curso y se vacían al cerrar sesión, también si responde después una consulta anterior. Publicar, editar, retirar, cambiar el estado o guardar un aviso las vacía de inmediato. Mis avisos y Guardados muestran lo recordado y siempre vuelven a preguntar, porque un acuerdo puede reservar o vender un aviso desde el chat. Un error al refrescar conserva las filas.
- Al elegir una foto se crean un JPEG de hasta 1600 px (calidad 80) y una miniatura de hasta 480 px (calidad 70). La orientación se corrige en el navegador y no se copia EXIF. Se suben dos fotos a la vez, con estado y reintento por foto. El borrador conserva los identificadores recibidos si publicar falla; las previsualizaciones usan `blob:` y se liberan al quitar la foto o descartar el borrador.
- `config.json` acepta `mediaBase` opcional, por ejemplo `https://media.upcx.tech`; `scripts/write-runtime-config.mjs` la escribe cuando se define `UPCX_MEDIA_ORIGIN`. Se usa `listing/{UUID}/full` o `/thumb`, con tipo real JPEG/PNG. Sin esa opción las imágenes se piden a `/api/images/{UUID}` y `?variant=thumb`. Tarjetas usan miniaturas y `srcset`; la galería descarga la foto grande seleccionada. Los comprobantes mantienen su transporte autenticado y privado.
- El chat presenta mensajes pendientes de inmediato, reconcilia el resultado por `clientId` y mantiene el mismo identificador al reintentar. Pide `?return=message`, con compatibilidad con respuestas anteriores. El sondeo usa ETag de detalle sin mensajes; un 304 evita descargar mensajes. Tras 30 segundos sin cambios pasa de 5 a 15 segundos, y tras dos minutos a 30. La pestaña oculta pausa las consultas. El validador se olvida si los mensajes que lo acompañaban no llegaron a la pantalla, para que un 304 no los oculte.
- Las rutas se descargan a demanda. Button, Dialog, InputText y Textarea son componentes propios; Dialog usa el modal nativo para enfocar y contener el teclado, con cierre localizado. PrimeVue y Aura salen de dependencias. Los 38 iconos usados se sirven en una fuente local de 6072 bytes con su licencia MIT. Una pestaña abierta antes de un despliegue, que pide una ruta cuyo archivo ya no existe, recarga una sola vez hacia esa ruta; sin conexión se queda donde está.
- `npm run check:bundle` comprueba que el JavaScript necesario para acceso, incluidos sus imports estáticos, no supere 90 KiB Brotli. Los mensajes de cada área se descargan con su ruta; el inglés base se carga solo al elegirlo (o al abrir con ese idioma guardado). En producción, `scripts/precompile-i18n.ts` convierte los catálogos TypeScript a AST de Intlify y se usa el runtime sin compilador. Un cambio de idioma espera su catálogo sin perder el anterior si falla la descarga. Se sigue la [optimización oficial de Vue I18n](https://vue-i18n.intlify.dev/guide/advanced/optimization).

DNS, buckets públicos y purga del CDN siguen la configuración del runbook de `upcx-api`, activa en producción y staging desde el 3-nov-2026. Las pruebas de carga y de red lenta de producción siguen pendientes. CI admite `workflow_dispatch` para verificar un commit que solo cambió documentación, además de las comprobaciones por push y PR.

Las mediciones locales y sus límites se registran en [docs/rendimiento.md](docs/rendimiento.md).

`npm run test:e2e:production` inicia el preview del `dist` ya construido en 4201 y recorre las pantallas con los mensajes precompilados. CI usa ese recorrido, además de los 12 casos de preview de desarrollo, para no duplicar ambas suites completas.
