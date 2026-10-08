# Preview de desarrollo — W-03 Catálogo, W-04 Guardados y W-05 Detalle ajeno

En `feature/vue-rebuild`, sin commit. Sirve para avanzar visualmente aunque el registro del API falle. No soluciona ni sustituye la autenticación y no modifica el backend.

## Abrir

Con `npm run dev`:

- <http://127.0.0.1:4200/preview/catalogo>
- <http://127.0.0.1:4200/preview/guardados>
- <http://127.0.0.1:4200/preview/detalle> muestra la calculadora disponible.
- <http://127.0.0.1:4200/preview/detalle/mock-book> muestra el libro reservado.
- <http://127.0.0.1:4200/preview/detalle/retirado> muestra el estado no disponible; los IDs inexistentes se tratan como enlaces retirados.
- En el detalle, **Ver perfil** abre W-05c (`?perfil=1`); **Volver al aviso** devuelve al mismo producto.
- <http://127.0.0.1:4200/preview> redirige al catálogo de ejemplo.

W-03, W-04 y W-05 están implementados y enlazados entre sí. También está disponible el [flujo vendedor W-06/W-07/W-08](seller-preview.md). Verificación, chats y el perfil personal todavía **no** tienen rutas de preview. Reportar publicación tampoco está implementado. Esas acciones quedan explícitamente deshabilitadas. No hay un comodín que permita abrir cualquier pantalla privada.

## Aislamiento y producción

- `createPreviewRoutes()` devuelve una lista vacía cuando `import.meta.env.DEV` es falso. También hay comprobación DEV en `beforeEnter` y en el proveedor mock.
- La vista y sus imports se cargan de forma diferida. Vite/Rollup excluye el catálogo de preview, sus mensajes, estilos, datos y SVG del build de producción.
- No hay flags `VITE_PREVIEW`, parámetros de URL ni tokens que habiliten el modo en producción.
- No se cambia un guard real ni se introduce un `return true` global de desarrollo. Las rutas de acceso y la autenticación existentes quedan iguales. En esta base todavía no existen rutas de catálogo privadas ni sus guards; deberán añadirse con la integración real.
- El banner identifica datos ficticios y ausencia de sesión/API. El usuario de ejemplo no es un `Student` autenticado ni modifica `currentStudent`, challenges o cookies.
- No se importa el cliente HTTP desde el catálogo de preview. No se llama a `/register`, `/login`, `/me` ni a endpoints de catálogo/guardados.
- Los corazones se guardan en un `Set` privado del proveedor, solo en memoria; no usan localStorage/sessionStorage ni simulan credenciales. `previewSession` comparte ese proveedor entre W-03/W-04/W-05. Navegar conserva los cambios; recargar reinicia el ejemplo con calculadora y libro guardados, como W-04. La preferencia de idioma existente es independiente de los mocks.
- Deshacer restaura únicamente el último aviso quitado en W-04, sin sobrescribir cambios en otros favoritos. Guardar ese mismo aviso desde otra vista invalida el deshacer pendiente. No se reservan productos al guardar.
- Contactar solo abre un diálogo accesible que explica que no se creó una conversación ni se contactó al vendedor. No navega a un chat real, no hace peticiones y no simula una sesión. Los avisos reservados/retirados no permiten contactar.
- `noindex,nofollow` se instala mientras se muestra el preview y se restaura al salir. No indexar no es un mecanismo de autenticación; la barrera es la exclusión DEV/build.

## Diseño y ejemplo

Referencia: `report-UPC/develop`, secciones 4.1, 4.1.2 y 4.6.3; mock-ups y wireframes W-03 desktop/mobile y estado vacío W-03b mobile. Se mantiene la navegación superior, filtros laterales, búsqueda, hero cálido con calculadora, tres tarjetas, precios en soles y aviso de seguridad. A 390 px se usan dos columnas y filtros en un diálogo accesible separado del feed. Las ilustraciones son SVG decorativos locales, basados en las del diseño oficial.

Ejemplos: calculadora S/ 65, libro S/ 35 y audífonos S/ 80; nombres/campus de la referencia, todos ficticios.

W-04 sigue los mock-ups y wireframes desktop/mobile `W-04`, `W-04a` (vacío) y `W-04b` (quitar/deshacer), además de UG-05. Reutiliza `CatalogCard` y el marco del catálogo: tres columnas desktop, dos mobile, estado disponible/reservado, corazones y snackbar de deshacer. El ejemplo inicial contiene la calculadora y el libro.

W-05 sigue los mock-ups y wireframes desktop/mobile `W-05`, `W-05a` (reservado), `W-05b` (retirado) y `W-05c` (reputación pública), además de UG-02. Incluye galería, descripción, precio, condición, campus, tipo de oferta, disponibilidad, vendedor verificado, rating, entregas y CTA de contacto simulado. En desktop presenta galería/descripción e información en dos columnas; mobile mantiene el orden del mock-up. No implementa W-05d/e/f (reportes), W-10 (chat) ni W-14 (perfil personal).

Acciones locales: buscar por título (sin distinción de mayúsculas/acentos), combinar campus/categoría/tipo/condición/precio, validar el rango, aplicar orden por fecha o precio, limpiar filtros, estado vacío y alternar guardados temporales. Botones y formularios tienen labels, estados accesibles y foco visible. Los mensajes están preparados en `es_419` y `en_US`.

## Capas y archivos

- `src/router/previewRoutes.ts`: registro y barrera DEV. Cambio en `src/router/index.ts`: añade esas rutas sin alterar las anteriores.
- `src/mocks/catalog.ts` y `src/mocks/assets/*.svg`: datos/proveedor/persona/ilustraciones exclusivamente mock.
- `src/mocks/previewSession.ts`: estado compartido en memoria y deshacer; `listingDetails.ts`: descripciones, galería y reputación ficticia bilingüe.
- `src/features/catalog/types.ts`: contrato `CatalogSource` y modelos de presentación; sin dependencia del API.
- `src/features/catalog/useCatalog.ts`: estado, filtros, orden y operaciones contra el proveedor inyectado.
- `src/components/catalog/CatalogCard.vue`, `CatalogFilters.vue`: presentación reutilizable.
- `src/preview/PreviewCatalogView.vue`, `PreviewLayout.vue`, `messages.ts`, `catalog.css`: montaje del ejemplo, marco de preview y estilos/traducciones cargados únicamente con esa vista.
- `src/preview/PreviewSavedView.vue`, `PreviewDetailView.vue`, `PreviewSellerProfile.vue`, `usePreviewCatalog.ts`, `savedDetailMessages.ts`, `saved-detail.css`: nuevas vistas/composición, estilos responsive y textos es_419/en_US. Los componentes de presentación usan tipos del dominio; solo la capa preview conecta los mocks.
- Specs de rutas, proveedor, catálogo y formulario; `vitest.config.ts` incorpora el plugin Vue ya instalado para probar componentes reales, sin nuevas dependencias.
- `e2e/preview.spec.ts`: casos desktop/mobile sin sesión ni llamadas al API.
- `scripts/check-preview-build.mjs`: inspección de artefactos que falla si se filtran marcadores del preview al build.
- Documentación: este archivo y sección de preview en README.

Para integrar el API después, crear un proveedor real que implemente `CatalogSource` usando el cliente existente y una vista/ruta privada con sus guards. Reutilizar componentes y `useCatalog`, no habilitar `/preview` en producción ni mezclar mocks con autenticación.

## Verificación de esta entrega

- 70 pruebas unitarias aprobadas, incluidas las pruebas existentes de W-01 y W-03. Las nuevas pruebas montan las vistas reales con Vue Router en memoria y cubren favoritos, deshacer, vacío, contacto simulado, reputación, reservado/retirado, idiomas, aislamiento y controles DEV.
- `npm run build`: aprobado, comprobación TypeScript incluida.
- `node scripts/check-preview-build.mjs`: verifica que los artefactos no contienen la ruta, UI ni datos de ejemplo.
- Revisión en navegador: desktop 1440 px y mobile 390 px, navegación entre las tres pantallas, quitar/deshacer/vacío, galería, reputación, ambos idiomas, contacto simulado/Escape/retorno de foco, reservado y enlace retirado. Sin desbordamiento horizontal ni nuevos errores de consola. Las pruebas detectaron y corrigieron el foco de Deshacer mientras su botón estaba deshabilitado durante la operación.
- El puerto 4200 ya tenía el servidor de desarrollo activo; se verificó ese servidor actualizado.
- E2E no aprobado: los 12 casos desktop/mobile de `e2e/preview.spec.ts` no pudieron iniciarse; el entorno bloquea el lanzamiento del worker con `spawn EPERM`. Para ejecutar solamente este incremento desde la terminal de WebStorm:

```powershell
npx playwright install chromium
npm run test:e2e -- e2e/preview.spec.ts
```

No se crearon cuentas ni se enviaron correos reales. No se modificaron archivos de `upcx-api` o del reporte.

## Integración real posterior

Las rutas privadas y servicios reales ya están implementados; ver [integración real](real-integration.md). Los previews y sus datos siguen separados. Los estilos aprobados se compartieron en `src/assets/styles/`; el build de producción puede contener esas clases reutilizadas, pero excluye rutas, vistas y datos mock. Los detalles anteriores describen la entrega inicial del preview.
