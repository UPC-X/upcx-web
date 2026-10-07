# Preview de desarrollo — W-03 Catálogo

En `feature/vue-rebuild`, sin commit. Sirve para avanzar visualmente aunque el registro del API falle. No soluciona ni sustituye la autenticación y no modifica el backend.

## Abrir

Con `npm run dev`:

- <http://127.0.0.1:4200/preview/catalogo>
- <http://127.0.0.1:4200/preview> redirige al catálogo de ejemplo.

Solo W-03 está implementado. Verificación, guardados, detalle, publicar, chats y perfil todavía **no** tienen rutas de preview. La navegación no implementada queda explícitamente deshabilitada. No hay un comodín que permita abrir cualquier pantalla privada.

## Aislamiento y producción

- `createPreviewRoutes()` devuelve una lista vacía cuando `import.meta.env.DEV` es falso. También hay comprobación DEV en `beforeEnter` y en el proveedor mock.
- La vista y sus imports se cargan de forma diferida. Vite/Rollup excluye el catálogo de preview, sus mensajes, estilos, datos y SVG del build de producción.
- No hay flags `VITE_PREVIEW`, parámetros de URL ni tokens que habiliten el modo en producción.
- No se cambia un guard real ni se introduce un `return true` global de desarrollo. Las rutas de acceso y la autenticación existentes quedan iguales. En esta base todavía no existen rutas de catálogo privadas ni sus guards; deberán añadirse con la integración real.
- El banner identifica datos ficticios y ausencia de sesión/API. El usuario de ejemplo no es un `Student` autenticado ni modifica `currentStudent`, challenges o cookies.
- No se importa el cliente HTTP desde el catálogo de preview. No se llama a `/register`, `/login`, `/me` ni a endpoints de catálogo/guardados.
- Los corazones se guardan en un `Set` privado del proveedor, solo en memoria; no usan localStorage/sessionStorage ni simulan credenciales. Recargar o salir y volver restablece los ejemplos. La preferencia de idioma existente es independiente de los mocks.
- `noindex,nofollow` se instala mientras se muestra el preview y se restaura al salir. No indexar no es un mecanismo de autenticación; la barrera es la exclusión DEV/build.

## Diseño y ejemplo

Referencia: `report-UPC/develop`, secciones 4.1, 4.1.2 y 4.6.3; mock-ups y wireframes W-03 desktop/mobile y estado vacío W-03b mobile. Se mantiene la navegación superior, filtros laterales, búsqueda, hero cálido con calculadora, tres tarjetas, precios en soles y aviso de seguridad. A 390 px se usan dos columnas y filtros en un diálogo accesible separado del feed. Las ilustraciones son SVG decorativos locales, basados en las del diseño oficial.

Ejemplos: calculadora S/ 65, libro S/ 35 y audífonos S/ 80; nombres/campus de la referencia, todos ficticios.

Acciones locales: buscar por título (sin distinción de mayúsculas/acentos), combinar campus/categoría/tipo/condición/precio, validar el rango, aplicar orden por fecha o precio, limpiar filtros, estado vacío y alternar guardados temporales. Botones y formularios tienen labels, estados accesibles y foco visible. Los mensajes están preparados en `es_419` y `en_US`.

## Capas y archivos

- `src/router/previewRoutes.ts`: registro y barrera DEV. Cambio en `src/router/index.ts`: añade esas rutas sin alterar las anteriores.
- `src/mocks/catalog.ts` y `src/mocks/assets/*.svg`: datos/proveedor/persona/ilustraciones exclusivamente mock.
- `src/features/catalog/types.ts`: contrato `CatalogSource` y modelos de presentación; sin dependencia del API.
- `src/features/catalog/useCatalog.ts`: estado, filtros, orden y operaciones contra el proveedor inyectado.
- `src/components/catalog/CatalogCard.vue`, `CatalogFilters.vue`: presentación reutilizable.
- `src/preview/PreviewCatalogView.vue`, `PreviewLayout.vue`, `messages.ts`, `catalog.css`: montaje del ejemplo, marco de preview y estilos/traducciones cargados únicamente con esa vista.
- Specs de rutas, proveedor, catálogo y formulario; `vitest.config.ts` incorpora el plugin Vue ya instalado para probar componentes reales, sin nuevas dependencias.
- `e2e/preview.spec.ts`: casos desktop/mobile sin sesión ni llamadas al API.
- `scripts/check-preview-build.mjs`: inspección de artefactos que falla si se filtran marcadores del preview al build.
- Documentación: este archivo y sección de preview en README.

Para integrar el API después, crear un proveedor real que implemente `CatalogSource` usando el cliente existente y una vista/ruta privada con sus guards. Reutilizar componentes y `useCatalog`, no habilitar `/preview` en producción ni mezclar mocks con autenticación.

## Verificación de esta entrega

- 58 pruebas unitarias aprobadas, incluidas las pruebas existentes de W-01.
- `npm run build`: aprobado, comprobación TypeScript incluida.
- `node scripts/check-preview-build.mjs`: verifica que los artefactos no contienen la ruta, UI ni datos de ejemplo.
- Revisión en navegador: desktop 1440 px y mobile 390 px, búsqueda/filtros/orden/guardados/estado vacío. Se detectó y corrigió la conversión numérica de Vue al editar precios; se añadió prueba de componente para rango inválido, foco, rango válido y máximo vacío. Sin nuevos errores de consola después de la corrección.
- El puerto 4200 ya tenía el servidor de desarrollo activo; se verificó ese servidor actualizado.
- E2E no aprobado: el entorno bloquea el lanzamiento del worker con `spawn EPERM`. Para ejecutar solamente este incremento desde la terminal de WebStorm:

```powershell
npx playwright install chromium
npm run test:e2e -- e2e/preview.spec.ts
```

No se crearon cuentas ni se enviaron correos reales. No se modificaron archivos de `upcx-api` o del reporte.
