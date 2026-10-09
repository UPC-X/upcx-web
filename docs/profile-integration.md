# W-14 · Perfil de usuario con backend real

Implementado en UPC-X/upcx-web, rama feature/vue-rebuild. Al iniciar, git status estaba limpio y HEAD era 5347cef19963ac8288594fff0d53d5e147c1c507. Se conservaron W-01 a W-13. No se realizaron commits ni cambios en upcx-api, authService, apiClient, los mecanismos de autenticación o los previews.

## Diseño y contrato revisados

- UPC-X/report-UPC en develop, commit 84e2385e9665f1ec8375d4aab357a122da94ca17: General/Web Style Guidelines, mock-ups W-14 desktop/mobile y variantes W-14a–j, wireframes W-14 desktop/mobile y flujo UG-06.
- Se revisaron visualmente identidad, publicaciones, historial, preferencias, salida, datos de cobro, estados de validación y reputación.
- OpenAPI: upcx-api/docs/openapi.json, AuthProfile, ListingWithSeller, FavoriteListing, ConversationSummary y PublicProfile; operaciones de identidad, sesión y colecciones.
- Implementación real de AuthController/AuthService.current, Marketplace.ownListings, favorites, conversations y studentProfile, además de ProfileView y StudentReputation existentes.

Se reutilizan AppShell, CatalogCard, StudentReputation, servicios de marketplace/chat, estilos compartidos, tokens, Vue Router, PrimeVue y vue-i18n. La vista mantiene tipografía, tarjetas, colores, avatar, jerarquía y barra lateral del diseño. A 390 px el contenido se apila y las opciones de cuenta se despliegan en un menú accesible para dejar espacio al contenido. El diálogo de salida es modal y responsive.

## Resumen funcional y navegación

La ruta real y protegida sigue siendo /perfil. Las secciones se mantienen dentro de ella usando Vue Router:

| URL                            | Contenido                                                           |
| ------------------------------ | ------------------------------------------------------------------- |
| /perfil                        | Identidad institucional, accesos a actividad y reputación recibida. |
| /perfil?section=publicaciones  | Publicaciones propias con filtros por los cuatro estados reales.    |
| /perfil?section=guardados      | Favoritos reales y acceso a W-04/W-05.                              |
| /perfil?section=conversaciones | Conversaciones paginadas por última actividad y acceso a W-10.      |
| /perfil?section=reputacion     | Componente StudentReputation existente, promedio y total reales.    |
| /perfil?section=preferencias   | Nombre/correo de lectura e idioma local del navegador.              |

La sección seleccionada permanece al recargar por estar en la URL. Un valor de section desconocido vuelve a la vista de perfil. Los filtros de estado son locales a la lista cargada y se restablecen al salir o recargar.

Los enlaces a avisos propios abren /mis-avisos/:id, incluido un aviso retirado accesible a su dueño. “Abrir mis publicaciones” conserva /mis-avisos. Los favoritos abren /avisos/:id y “Abrir Guardados” lleva a /guardados para utilizar las acciones de W-04 existentes. Las conversaciones abren /conversaciones/:id; desde W-10 se conservan acuerdo, evidencias y cierre.

## Endpoints utilizados

| Endpoint                                 | Uso                                                                                                 |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------- |
| GET /api/auth/me                         | Identidad mediante restoreSession/currentStudent existentes y guard de sesión.                      |
| GET /api/me/listings?limit=20&offset=…   | Incluye available, reserved, sold y withdrawn.                                                      |
| GET /api/me/favorites?limit=20&offset=…  | Guardados; el servidor omite retirados.                                                             |
| GET /api/conversations?limit=20&offset=… | Conversaciones auténticas por actividad; reutiliza chatService.                                     |
| GET /api/students/{id}?limit=20&offset=… | StudentReputation existente; los parámetros paginan reviews y los agregados son globales.           |
| POST /api/auth/logout                    | Revoca sesión y expira cookie; usa authService.logout existente.                                    |
| GET /api/images/{id}                     | Fotografías públicas de avisos mediante CatalogCard y mapeo existentes. No son evidencias privadas. |

No se añadieron operaciones ni campos al contrato. Se mantienen cookies HttpOnly, credentials: include y X-UPCX-Client: web en logout. No hay tokens de sesión ni datos privados del perfil en localStorage.

## Identidad institucional

Se muestran únicamente id para llamadas internas, name y email reales de AuthProfile. El avatar usa las iniciales del nombre, sin inventar una fotografía. No se añade campus personal, carrera, fecha de alta ni otro dato que el API no proporcione.

AuthProfile no contiene un flag verified. La insignia “Correo UPC verificado” corresponde a la sesión autenticada: AuthService.current exige una sesión vigente y s.verified en su consulta. No se creó un campo ficticio en el modelo ni se interpreta verificación como reputación o verificación de pagos.

## Publicaciones, guardados y conversaciones

- Paginación de 20 registros por petición. “Ver más” continúa con el offset real de la página recibida; no se avanza por la cantidad deduplicada de filas visibles.
- Se conserva el orden del servidor y se evita repetir IDs. Si una página tiene exactamente 20 filas, se permite consultar la siguiente para determinar si terminó la colección; no se inventa un total.
- Filtros de publicaciones: Todos, Disponible, Reservado, Vendido y Retirado. El API no ofrece filtro por estado; se filtran únicamente los avisos ya cargados, con esa limitación visible y el botón de paginación disponible aunque el filtro no encuentre filas.
- CatalogCard se reutiliza con una presentación compacta del perfil. Las variantes previas de catálogo/guardados/previews conservan su comportamiento; no se replica la lógica de favoritos ni la administración de avisos.
- Cada conversación muestra título, contraparte y last_activity_at reales. No se etiqueta como compra completada, venta completada o inasistencia a partir de un resumen que no contiene esos estados.
- La página dice expresamente que las conversaciones no representan un historial completo de transacciones. Para comprobar un caso individual se abre W-10 y su acuerdo; GET /api/conversations/{id} permite consultar ese estado allí.
- No se muestran números globales de ventas, entregas o avisos activos derivados de la primera página.

useProfilePage controla carga, vacío, errores, reintento, paginación, peticiones duplicadas y AbortSignal. Ante error en una siguiente página conserva las filas y reintenta ese mismo offset. Ante 401/403/404 retira las filas privadas. Al cambiar de sección o salir se abortan peticiones, se vacían filas y se ignoran respuestas tardías. 401 utiliza la redirección de sesión existente. No se crea un polling paralelo ni un sistema de historial transaccional nuevo.

## Reputación

StudentReputation y useStudentReputation de W-13 se reutilizan sin cambios. Se muestran rating y review_count globales del servidor, autores, comentarios y fechas reales, con estados de carga, error, sin reseñas y “Ver más reseñas”. No se recalcula el promedio a partir de una página parcial. Una reseña registrada por W-13 aparece al abrir o recargar el perfil.

La pantalla principal conserva esa reputación para mantener la integración previa de W-13; la sección dedicada permite consultarla con la organización W-14. No se cargan las colecciones de publicaciones/favoritos/conversaciones hasta abrir cada sección.

## Preferencias, edición y cobro

El idioma usa setLocale existente con es_419 y en_US. La única persistencia es la clave upcx-locale que ya utilizaba la aplicación. La pantalla explica que es una preferencia de este navegador, sin sincronización de cuenta. La selección se aplica inmediatamente; no se muestra una confirmación de guardado en el servidor.

Nombre y correo se presentan como datos de lectura. No existe PUT/PATCH de perfil en el contrato revisado. No se ofrece formulario ni botón que aparenten guardar nombre/campus.

No existen endpoints para datos de cobro. La pantalla indica que esa configuración todavía no está disponible: no solicita, almacena ni comparte automáticamente números de Yape/Plin. Los previews que existían se mantienen intactos; no se añadió un preview W-14 ficticio.

## Cierre de sesión

El botón del perfil, el menú de cuenta y el pie de AppShell abren la misma confirmación; no hay una entrada que salte directamente al POST.

- Cancelar o volver conserva la sesión y no envía logout.
- Confirmar llama al servicio existente. El diálogo bloquea repetición, cierre y Escape mientras envía.
- Solo tras la respuesta correcta se usa clearSession existente y se navega al acceso con router.replace.
- Error del servidor conserva la vista, muestra el error y permite un reintento explícito; no aparenta haber cerrado la sesión.
- Tras logout desaparecen identidad y contenido privado. Volver atrás o abrir una ruta protegida exige autenticación otra vez.

AppShell solo aporta la apertura del diálogo mediante un slot a ProfileView; LogoutConfirmation/useLogout concentran el estado de envío y reutilizan authService. No se cambió el contrato ni la implementación de autenticación.

## Archivos creados

- src/features/profile/useProfilePage.ts
- src/features/profile/useProfilePage.spec.ts
- src/features/profile/useLogout.ts
- src/features/profile/useLogout.spec.ts
- src/components/profile/ProfileListings.vue
- src/components/profile/ProfileConversations.vue
- src/components/profile/LogoutConfirmation.vue
- src/assets/styles/profile.css
- src/i18n/profileMessages.ts
- e2e/profile.spec.ts
- e2e/profile-live.spec.ts
- docs/profile-integration.md

## Archivos modificados

- src/views/ProfileView.vue: composición W-14 y secciones sobre /perfil, reutilizando StudentReputation.
- src/layouts/AppShell.vue: confirmación compartida antes del logout, conservando navegación y sesión existentes.
- src/components/catalog/CatalogCard.vue: variante visual compacta para perfil; estados reales y enlaces existentes.
- src/services/marketplaceService.ts: AbortSignal opcional en consultas de publicaciones y favoritos, sin cambiar los contratos anteriores.
- e2e/session.spec.ts: texto oficial actualizado del perfil y mock de reputación tras recuperar la sesión.
- README.md: enlace a este informe.

## Pruebas y resultados

- npm test: **225 pruebas en 31 archivos, todas aprobadas**. Base anterior 214 más 8 casos de colecciones paginadas y 3 de logout: cursores, duplicados, error/reintento, permisos, abortos, respuestas tardías y confirmación única.
- TypeScript: node node_modules/vue-tsc/bin/vue-tsc.js --build --force, correcto.
- npm run build: correcto, 354 módulos. Advertencia de tamaño del chunk principal ya existente, ahora 549.32 kB; no se cambió configuración para ocultarla.
- node scripts/check-preview-build.mjs: correcto sobre el build nuevo, sin rutas ni datos mock de preview en producción.
- E2E específica: **34/34**, 28 casos nuevos W-14 más 6 de sesión, en desktop/mobile. Incluye dos recorridos reales con API/Mailpit.
- Regresión conjunta W-10 a W-14, marketplace, sesiones y previews: **118/118 aprobadas en 4.7 minutos**, con 59 casos en desktop y 59 en mobile. Incluye recorridos con el backend local para chats, acuerdos, evidencias, cierre, marketplace y perfil.
- Formato de todos los archivos creados/modificados y git diff --check: correctos.
- Revisión visual de diez capturas del recorrido real: perfil, publicaciones, conversaciones, reputación y confirmación de logout en desktop/mobile. Se comprobó el menú móvil desplegable y la ausencia de desbordamiento horizontal.

### Recorrido real con datos ficticios

1. A y B crean cuentas locales mediante OTP/Mailpit y login real. Identidad de /perfil coincide con GET /api/auth/me; estado inicial sin reseñas ni publicaciones.
2. A publica con imagen ficticia usando W-07/W-08; abre desde el perfil el aviso propio y verifica available.
3. B encuentra el producto y contacta desde W-05. Crean/aceptan un acuerdo con los endpoints reales y el perfil muestra reserved.
4. Ambos confirman según W-13; el servidor devuelve completed/sold. B registra una reseña de 4 estrellas: el perfil de A muestra promedio 4, una reseña y autor/comentario reales.
5. Se generan casos independientes available, reserved y withdrawn; el perfil muestra simultáneamente los cuatro estados y conserva las publicaciones al recargar.
6. A guarda un aviso de B y lo consulta en Guardados. Las dos conversaciones muestran la contraparte correcta y enlaces a W-10.
7. Reputación y reseña sobreviven a la recarga. Idioma inglés se conserva al actualizar y la preferencia se identifica como local.
8. Cancelar el diálogo conserva GET /api/auth/me en 200. Confirmar obtiene POST logout 200; luego auth/me es 401, identidad/reseñas desaparecen y /perfil, /mis-avisos/:id y /conversaciones/:id vuelven al acceso, también al retroceder.
9. La sesión de B permanece válida: cerrar A no afecta a la otra cuenta.

La paginación más allá de 20 registros y reseñas se prueba mediante respuestas controladas fieles al contrato, además de las pruebas unitarias. No se crean decenas de transacciones reales solo para simular un volumen de datos. Se prueban vacíos, errores 401/403/503, reintento y fallo de logout en desktop/mobile.

Los casos activos ficticios se cancelan/retiran con endpoints normales antes de salir. La venta completada y su reseña permanecen en el backend local porque un aviso vendido no se puede retirar ni cancelar (409). No se editaron datos directamente en PostgreSQL.

## Diferencias con W-14 y funciones pendientes

| Diseño                                                    | Comportamiento real / limitación                                                                                                                |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Identidad con campus frecuente                            | Solo nombre/correo de la cuenta; no hay campus de perfil.                                                                                       |
| W-14c/h/g: editar nombre/campus y éxito de guardado       | Sin endpoint de actualización; lectura y aviso de indisponibilidad.                                                                             |
| W-14e/f: titular, Yape/Plin y autorización para compartir | Sin endpoints de cobro; sin formulario ni almacenamiento ficticio.                                                                              |
| Preferencia de idioma guardada en cuenta                  | Se usa la preferencia local existente y se explica su alcance.                                                                                  |
| W-14a/i: activos/pausados/vendidos, pausar y reactivar    | Estados reales available/reserved/sold/withdrawn. No existe pausa/reactivación; administración se abre en W-06.                                 |
| W-14b: historial de compras/ventas con inasistencias      | Conversaciones paginadas y acceso al estado individual; no se presenta como historial completo ni se inventa no-show.                           |
| W-14j: distribución de estrellas y totales de entregas    | Promedio y total de reseñas del API. No se calcula una distribución con una página parcial ni se muestra un total de entregas no proporcionado. |
| Salida W-14d como pantalla                                | Confirmación modal compartida, conservando contexto, cancelación y logout real.                                                                 |

Funciones que realmente necesitan nuevas operaciones del backend: actualizar perfil y campus, sincronizar preferencias de cuenta, guardar/consultar/eliminar datos de cobro y gestionar su permiso de uso, pausar/reactivar avisos, registrar inasistencias/disputas y notificaciones persistidas.

Un historial agregado fiable y estadísticas globales se beneficiarían de endpoints que devuelvan estados y totales bajo un contrato explícito. No se afirma que sea imposible reconstruir casos individuales: los acuerdos sí están disponibles al abrir cada conversación. La distribución de estrellas podría calcularse después de cargar todas las reseñas; no se implementa como estadística de una página parcial.

## Incidencias

- No se han observado errores EPERM durante las validaciones de esta integración. No se aplicaron soluciones temporales ni cambios de configuración para evitarlos.
- En la primera tanda E2E se corrigieron dos supuestos de las pruebas: es-PE usa punto decimal y router.replace no deja una ruta protegida en el historial si la única entrada previa era about:blank. La prueba ahora crea navegación interna antes del logout y comprueba una ruta protegida real al retroceder. La tanda posterior de 34 casos pasó.
- La advertencia de tamaño de chunk se conserva y está documentada.

Sin commits. Previews separados de producción, autenticación y backend conservados.
