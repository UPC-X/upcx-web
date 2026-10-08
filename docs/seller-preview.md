# Preview del vendedor — W-06, W-07 y W-08

Solo desarrollo, en `feature/vue-rebuild`, sin API ni sesión real.

## Recorrido

- `/preview/publicar`: información y fotografías. El ejemplo comienza con la calculadora del diseño; todos los campos pueden editarse. Cancelar sale sin borrar el borrador.
- `/preview/publicar/previsualizacion`: datos y portada exactos del borrador. Volver a editar conserva todo. Publicar crea una copia en memoria y muestra W-08a/W-08c; **Ver mi publicación** lleva a W-06.
- `/preview/mi-aviso`: aviso propio. Editar clona su información al borrador; Guardar cambios conserva el mismo identificador y estado. El botón Fotografías permite editar las imágenes.

Precio obligatorio, no negativo y con precisión de céntimos; título, descripción, campus, categoría, tipo y disponibilidad obligatorios. Condición solo para productos. Revisión/publicación requiere una fotografía. Se aceptan JPG/PNG de hasta 5 MB comprobando MIME, firma y decodificación; archivos inválidos no borran las fotos anteriores. La primera foto es portada y se puede cambiar o quitar. Las imágenes seleccionadas se leen como data URLs, sin subirlas a ningún servidor.

Estados en memoria: disponible → reservado/vendido/pausado/retirado; reservado → vendido/retirado; pausado → disponible/retirado. Vendido y retirado son terminales. Reserva exige la conversación mock del mismo aviso y admite solo una activa. Ofertas continuas no permiten reserva ni venta; se pausan/reactivan o retiran. Venta/retirada requieren confirmación; cancelar o Escape no cambia el estado. Marcar vendido no confirma una entrega por la contraparte ni habilita reseñas.

No se implementan conversaciones W-09+, perfil personal W-14 ni otras pantallas. Sus CTA se presentan deshabilitados con explicación. Los avisos nuevos no se insertan en el catálogo mock de comprador: esta entrega cubre exclusivamente el recorrido vendedor. Recargar reinicia el ejemplo, incluidas fotos y borrador; no se utiliza localStorage/sessionStorage para estos datos.

## Referencia y arquitectura

Referencia local `UPC-X/report-UPC`, rama `develop`: 4.1, 4.1.2, 4.6.1, 4.6.3 y UG-03; wireframes y mock-ups W-06/W-06a–h, W-07/W-07a–e y W-08/W-08a–c, desktop/mobile. Se conservan tokens, tipografías, breakpoints 1150/700 px, disposición de formulario/sidebar, galería/detalle y tarjetas de confirmación/resultado. El banner adicional identifica el entorno ficticio.

- `src/features/listings/`: tipos y validaciones, sin proveedor API.
- `src/mocks/sellerSession.ts`: borrador, fotos, publicación y transiciones exclusivamente en memoria.
- `src/components/listings/`: formulario, fotos, pasos, acciones, confirmaciones y resultados.
- `src/components/catalog/ListingGallery.vue`, `ListingDetailContent.vue` y `ListingReferenceCard.vue`: presentación compartida con W-05, sin duplicar la galería o detalle.
- `src/preview/PreviewPublicationView.vue`, `PreviewPublicationReviewView.vue` y `PreviewOwnListingView.vue`: coordinación del recorrido.
- `sellerMessages.ts` y `seller.css`: mensajes es_419/en_US y estilos cargados solo en preview.
- `src/router/previewRoutes.ts`: rutas explícitas únicamente en DEV y comprobación adicional al entrar. Guards y autenticación reales no se modifican.

## Verificar

```bash
npm test
npm run build
node scripts/check-preview-build.mjs
npm run dev
```

Las pruebas cubren validación, firmas/tamaño de imágenes, copia del borrador, portada, edición, reserva, estados terminales, oferta continua, navegación real entre vistas, idiomas, errores asociados/foco y aislamiento de fetch/storage/autenticación. El build incluye comprobación TypeScript y la inspección adicional detecta rutas, UI o datos mock filtrados a producción.

Revisión manual realizada con navegador en 1440×1080 y 390×844: formulario, errores de precio/campus, carga inválida conservando fotos, lectura de PNG válido, cambio de portada, datos exactos en W-08, retorno a editar, publicación y navegación a W-06, pausa/reactivación, cancelación de retirada con Escape, traducción es/en y botones móviles sin desbordamiento. Consola sin errores ni advertencias durante el recorrido. La habilidad de revisión en navegador se utilizó para contrastar ambos tamaños con los diseños locales.

## Archivos de esta entrega

Modificados:

- `README.md`
- `docs/preview.md`
- `scripts/check-preview-build.mjs`
- `src/preview/PreviewDetailView.vue`
- `src/preview/PreviewLayout.vue`
- `src/preview/PreviewSellerProfile.vue`
- `src/router/previewRoutes.spec.ts`
- `src/router/previewRoutes.ts`

Creados:

- `docs/seller-preview.md`
- `src/components/catalog/ListingDetailContent.vue`
- `src/components/catalog/ListingGallery.vue`
- `src/components/catalog/ListingReferenceCard.vue`
- `src/components/listings/ListingConfirmation.vue`
- `src/components/listings/OwnListingActions.vue`
- `src/components/listings/PublicationForm.vue`
- `src/components/listings/PublicationPhotos.vue`
- `src/components/listings/PublicationSteps.vue`
- `src/components/listings/SellerResult.vue`
- `src/features/listings/types.ts`
- `src/features/listings/validation.ts`
- `src/features/listings/validation.spec.ts`
- `src/mocks/sellerSession.ts`
- `src/mocks/sellerSession.spec.ts`
- `src/preview/PreviewPublicationView.vue`
- `src/preview/PreviewPublicationReviewView.vue`
- `src/preview/PreviewOwnListingView.vue`
- `src/preview/seller.css`
- `src/preview/sellerMessages.ts`
- `src/preview/sellerViews.spec.ts`
- `src/preview/useSellerPresentation.ts`

Sin cambios en autenticación, guards reales, `src/services/`, paquetes/dependencias ni `upcx-api`. No se hace commit.
