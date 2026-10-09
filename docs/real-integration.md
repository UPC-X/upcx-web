# Integración real UPC-X

Repositorio: C:\Users\USER\OneDrive\Documentos\GitHub\upcx-web
Rama: feature/vue-rebuild. Sin commit. Se conservaron los cambios locales anteriores. No se modificó upcx-api.

## Comportamiento implementado

Login consulta /api/auth/me y navega a /inicio. El arranque en una ruta protegida restaura la cookie HttpOnly antes de mostrar la vista, con estado de carga. Un 401 limpia la sesión y los datos privados en memoria y lleva a /acceso/iniciar-sesion. Los errores de red de restauración muestran una pantalla para reintentar.

Registro conserva challengeId + email en memoria y lleva a W-02. W-02 verifica el OTP, reenvía el código reemplazando challengeId y vuelve al login al verificar. El reenvío respeta los 60 segundos que exige el API. No se guarda la sesión, los challenges ni el borrador en localStorage; solo sigue existiendo la preferencia de idioma.

Catálogo y Guardados usan datos reales y paginación de 24 elementos con limit/offset. La búsqueda y campus/categoría se envían al servidor; no se simulan filtros adicionales. Favoritos usa PUT/DELETE y deshacer vuelve a hacer PUT. Hay loading, empty y error/reintento.

Detalle obtiene el aviso y el perfil/reputación real del vendedor. Contactar crea/recupera la conversación y navega a /conversaciones/:id. W-09 y W-10 ya están integrados: [rutas, endpoints, archivos, pruebas y límites actuales](chats-integration.md).

Publicación mantiene un borrador en memoria entre información, foto y previsualización. Volver a editar conserva los datos. Solo confirmar sube una imagen y crea el aviso. La respuesta de /images es {id,url}; ese id se envía como imageId en el JSON de creación. Tras publicar se abre /mis-avisos/:id. Editar reutiliza la imagen existente, o permite reemplazarla por una sola nueva foto, y envía un PUT completo. Retirar usa DELETE y refleja withdrawn.

Se reutilizaron CatalogCard, CatalogFilters, ListingDetailContent, ListingGallery, ListingReferenceCard, PublicationForm/Photos/Steps y ListingConfirmation. Los estilos aprobados se trasladaron a assets/styles y los previews los siguen importando. La versión real usa AppShell y traducciones compartidas; no importa mocks ni previewSession. Las rutas preview continúan siendo solo de desarrollo.

## Rutas reales

| Ruta                       | Uso                                       |
| -------------------------- | ----------------------------------------- |
| /inicio                    | W-03 Catálogo                             |
| /guardados                 | W-04 Guardados                            |
| /avisos/:id                | W-05 Detalle ajeno                        |
| /publicar                  | W-07 Información y una imagen             |
| /publicar/previsualizacion | W-08 Revisión y confirmación              |
| /mis-avisos/:id            | W-06 Aviso propio                         |
| /mis-avisos                | Colección real de publicaciones propias   |
| /perfil                    | Usuario autenticado y acceso a sus avisos |
| /acceso/verificacion       | W-02 OTP y reenvío                        |
| /acceso/iniciar-sesion     | Login; /acceso/ingresar conserva un alias |
| /sesion/reintentar         | Error recuperable al consultar /auth/me   |

Las ocho primeras rutas requieren sesión. La raíz lleva al catálogo; sin cookie válida se redirige al login.

## Endpoints integrados

- POST /api/auth/register, /api/auth/verify, /api/auth/resend, /api/auth/login, /api/auth/logout.
- GET /api/auth/me.
- GET /api/listings con q, campus, category, limit y offset.
- GET /api/listings/{id}.
- GET /api/me/favorites y PUT/DELETE /api/me/favorites/{id}.
- GET /api/students/{id} y POST /api/listings/{id}/contact.
- POST /api/images (multipart/form-data, campo file); GET /api/images/{id} para renderizar la foto.
- POST /api/listings; PUT/DELETE /api/listings/{id}.
- GET /api/me/listings.

Se mantuvieron recuperación/reset existentes. Todas las peticiones del cliente usan credentials: include y X-UPCX-Client: web. No se introdujo Authorization ni persistencia de tokens. Los DTO snake_case se convierten en modelos de UI camelCase mediante mappers.

## Archivos creados en esta integración

- src/types/marketplace.ts; src/mappers/marketplace.ts.
- src/services/marketplaceService.ts y marketplaceService.spec.ts.
- src/features/catalog/useMarketplace.ts y useMarketplace.spec.ts.
- src/features/listings/publicationState.ts, publicationState.spec.ts y usePublicationPresentation.ts.
- src/views/MarketplaceView.vue, ListingView.vue, PublicationView.vue, PublicationReviewView.vue, ProfileView.vue y SessionErrorView.vue.
- src/i18n/marketplaceMessages.ts, messages.ts, savedDetailMessages.ts y sellerMessages.ts (textos compartidos, sin datos mock).
- src/assets/styles/marketplace.css, listing-detail.css y publication.css (estilos trasladados de previews).
- src/assets/images/catalog-hero.svg (ilustración decorativa reutilizada).
- e2e/marketplace-live.spec.ts, e2e/session.spec.ts y e2e/fixtures/local-test.png.
- scripts/check-real-api.mjs y docs/real-integration.md.

## Archivos existentes modificados en esta integración

- src/App.vue, src/router/index.ts y src/layouts/AppShell.vue.
- src/services/apiClient.ts, authService.ts y authService.spec.ts.
- src/features/auth/useAccess.ts, useAccess.spec.ts y src/features/catalog/types.ts.
- src/views/AccessView.vue y VerificationPendingView.vue.
- src/components/catalog/CatalogCard.vue, CatalogFilters.vue y ListingDetailContent.vue.
- src/components/listings/PublicationForm.vue, PublicationPhotos.vue y ListingConfirmation.vue.
- src/i18n/locales/auth-es.ts y auth-en.ts.
- src/preview/catalog.css, saved-detail.css y seller.css: ahora importan los mismos estilos compartidos, sin quitar los previews.
- e2e/access.spec.ts y scripts/check-preview-build.mjs.
- README.md y docs/preview.md: actualización de documentación.

Los componentes que ya estaban sin seguimiento en Git se trataron como archivos existentes. Los otros cambios previos del usuario, incluidos los previews de vendedor, se conservaron.

## Validación realizada

- TypeScript: vue-tsc --build --force aprobado directamente en el repositorio.
- Unitarias: 111 pruebas aprobadas en 16 archivos en una copia idéntica del código fuera de OneDrive. Incluyen sesión/challenges, contrato de cookie/multipart/JSON, mappers, paginación, respuestas obsoletas, errores, favoritos/deshacer y publicación/edición con una sola imagen.
- API local: 10 comprobaciones aprobadas con cuentas sintéticas y Mailpit. Registro -> reenvío -> OTP -> login -> auth/me, imagen -> publicación -> catálogo/filtros/paginación -> detalle/perfil -> favoritos/quitar/deshacer -> conversación -> publicaciones propias -> edición -> retiro. Se retiraron los avisos de prueba. Las cuentas sintéticas quedan en el backend local porque no hay endpoint para borrarlas.
- Navegador manual Chrome: se recuperó la sesión existente desde /inicio y se revisaron catálogo/formulario real. El upload manual por la extensión se bloqueó por falta de acceso a archivos locales. El E2E completó posteriormente la carga y todo el recorrido real.
- E2E: 42 pruebas aprobadas en el repositorio, desktop y móvil, usando el Chrome instalado mediante E2E_BROWSER_CHANNEL=chrome. Incluyen dos recorridos reales completos, refresh, restauración, 401, error/reintento, acceso y regresiones de previews. Sin errores de Vue ni traducciones en el recorrido real.
- npm run build se ejecutó: el sandbox dio EPERM en realpath nativo de index.html. Un build estándar pasó inicialmente en la copia de validación, pero la repetición final encontró el mismo bloqueo. La compilación Vite final del código actualizado pasó en esa copia usando resolve.preserveSymlinks=true únicamente como opción temporal de ejecución; no se modificaron vite.config.ts ni package.json para esquivar el error. La copia contiene archivos ordinarios, sin enlaces de dependencias.
- Inspección del build final: check-preview-build.mjs aprobado; no incluye rutas preview, componentes preview ni datos/personas mock. Los estilos de presentación compartidos sí pertenecen al producto real.
- Vite reporta un aviso de tamaño de chunk superior a 500 kB; la compilación de validación terminó correctamente.

Comandos reproducibles desde WebStorm:

```powershell
npm test
npm run build
node scripts/check-preview-build.mjs
$env:E2E_BROWSER_CHANNEL = 'chrome'
$env:UPCX_LIVE_API = '1'
npm run test:e2e -- --workers=1
node scripts/check-real-api.mjs
```

El E2E real es opt-in: crea cuentas sintéticas en el backend local y retira sus propios avisos; no toca las publicaciones anteriores. El script de API usa la imagen de fixtures y espera el cooldown de reenvío. Los E2E de acceso/previews/sesión pueden ejecutarse sin activar UPCX_LIVE_API.

## Diferencias entre diseño y backend

- Una foto por aviso: no existe soporte para múltiples imageId.
- Sin pausar/reactivar: permanece solo en preview.
- Reservar/vender no se simulan desde W-06. El API cambia esos estados mediante acuerdos/conversaciones; la integración de W-09/W-10 permite mensajes reales; W-11/W-12/W-13 y las acciones de acuerdos/cierre permanecen pendientes.
- Catálogo no ofrece tipo de oferta, condición, rango de precios ni ordenamiento como filtros de servidor: el contrato actual solo soporta q/campus/category/limit/offset.
- Publicación solo ofrece las categorías Tecnología, Libros, Ropa, Otros y las condiciones Nuevo/Usado; no simula tutorías, servicios, disponibilidad recurrente ni Como nuevo como campos de la API.
- Se muestra rating y número de reseñas reales. No se inventan entregas completadas ni conteos de avisos activos que el perfil no devuelve. Las insignias de vendedor se habilitan en detalle cuando el perfil verificado pudo recuperarse.
- Contactar abre una conversación real. La bandeja y el historial usan /api/conversations; los datos no disponibles en ese contrato no se simulan. Consulta la validación actual en [W-09/W-10](chats-integration.md).

## Bugs del API encontrados

No se encontraron bugs en los endpoints ejercitados. El 429 de reenvío inmediato corresponde al cooldown documentado por la implementación; el frontend ahora lo respeta. Los bloqueos de resolución de archivos/Chromium fueron del entorno de ejecución, no errores del API.
