# W-15 Ayuda y W-17 Términos y privacidad

Implementación en UPC-X/upcx-web, rama feature/vue-rebuild, sobre HEAD 5347cef19963ac8288594fff0d53d5e147c1c507. Al comenzar existían los cambios locales de W-14: README, AppShell, ProfileView, CatalogCard, marketplaceService, la prueba de sesión y sus nuevos componentes, estilos, mensajes, composables, pruebas e informe. Se conservaron. No se hicieron commits ni cambios en upcx-api, autenticación o previews.

## Referencias revisadas antes de programar

- UPC-X/report-UPC, develop, commit 84e2385e9665f1ec8375d4aab357a122da94ca17: Style Guidelines generales/Web, mock-ups y wireframes W-15/W-17 en desktop/mobile, User Flow UG-08 y la sección 5.2.4 de acuerdo de servicio.
- Se inspeccionaron las ocho imágenes de W-15/W-17 y el flujo UG-08. Se mantienen encabezado, breadcrumb, jerarquía, dos columnas de ayuda en escritorio, tarjetas blancas, preguntas desplegables, panel de soporte, página de lectura y retorno a Ayuda. A 390 px se apilan los bloques.
- Router, AppShell, AuthLayout, ProfileView, vue-i18n, componentes compartidos, tokens y estilos existentes.
- upcx-api/docs/openapi.json y AuthService/AuthController, MarketController/Marketplace, PaymentEvidenceController/Service, ImageController y SecurityConfig, consultados únicamente en lectura.
- [Documento publicado en la landing](https://upc-x.github.io/Landing-Page/terminos.html) y [canal de correo configurado por el proyecto](https://github.com/UPC-X/Landing-Page/blob/main/js/main.js), consultados el 8 de octubre de 2026. El correo allí definido es u201821684@upc.edu.pe.

La existencia de un documento publicado no demuestra su aprobación para esta versión. El documento de la landing presenta versión 1.0 y una fecha de vigencia, pero también incluye carrera/campus personales, reportes, suspensión, solicitudes de eliminación y políticas de conservación que no corresponden a las capacidades confirmadas de la aplicación actual. No se trasladan esas afirmaciones como compromisos de producción.

## Rutas y navegación

| Ruta                 | Acceso y funcionamiento                                                     |
| -------------------- | --------------------------------------------------------------------------- |
| /ayuda               | Pública; ocho preguntas frecuentes y acceso al correo externo del proyecto. |
| /ayuda#soporte       | Pública; desplaza y enfoca el panel de soporte.                             |
| /terminos            | Pública; resumen informativo marcado como borrador pendiente de aprobación. |
| /terminos#comunidad  | Reglas y responsabilidades de estudiantes.                                  |
| /terminos#pagos      | Pagos y coordinación de encuentros.                                         |
| /terminos#privacidad | Datos utilizados, visibilidad real y contenido legal pendiente.             |
| /terminos#consulta   | Consulta, soporte y referencia publicada del proyecto.                      |

UG-08 incluye la persona Visitante, por lo que ambas rutas se añaden sin requiresSession. Una carga directa o recarga no llama a auth/me ni depende de que el backend esté disponible. AppShell incorpora una variante pública mínima: sin identidad en memoria muestra Ayuda, Términos y privacidad e Inicia sesión. Al navegar desde una pantalla autenticada mantiene la identidad y navegación privadas existentes. Al recargar una página pública no restaura datos privados; la cookie permanece intacta y se comprueba mediante el guard existente al entrar al marketplace.

El pie compartido añade enlaces a Ayuda, Términos y privacidad y soporte. Se conserva el selector de idioma y la confirmación real de logout para la sesión existente. Se reutiliza AppShell, no se crea un segundo shell. Los enlaces internos cambian el hash, desplazan a la sección y llevan el foco a un destino con tabindex=-1; funcionan también al recargar.

La navegación pública no convierte el catálogo, perfil, chats, acuerdos ni evidencias en rutas públicas. El breadcrumb Marketplace sigue llevando al catálogo protegido y solicita sesión cuando corresponde. Se conserva noindex,nofollow y no se modifica ningún control de privacidad de las vistas anteriores. AuthLayout, AccessView, los diálogos anteriores del acceso, sus formularios y la aceptación del registro permanecen sin cambios; W-17 no registra aceptación ni reemplaza esa lógica.

## W-15: contenido e interacción

Ocho preguntas frecuentes en español e inglés:

1. Pago externo: UPC-X no procesa, verifica ni garantiza pagos; una imagen no acredita una transferencia por sí sola.
2. Encuentros en el campus del aviso: propuesta, aceptación, reserva y confirmación honesta de entrega.
3. Uso exclusivo para estudiantes UPC y verificación del acceso al correo institucional, sin garantía de identidad civil o conducta.
4. Reseñas después del cierre bilateral y reputación como experiencia compartida, sin garantía de seguridad.
5. Cómo pedir ayuda y las limitaciones reales de soporte, reportes, disputas e inasistencias.
6. Publicación, previsualización, acceso a avisos propios y restricciones de edición/retiro por estado.
7. Búsqueda, filtros, guardados y contacto desde un aviso disponible de otra persona.
8. Evidencias JPEG/PNG: máximo 5 MB y 20 megapíxeles, vista previa, confirmación, acceso privado de participantes y lectura posterior a cancelación/cierre.

Los desplegables usan details/summary nativos. Las dos primeras preguntas están inicialmente abiertas, como en el diseño; las demás pueden abrirse independientemente. Enter y Espacio funcionan con foco visible. La información no depende de iconos o colores y todos los textos usan vue-i18n es_419/en_US.

El panel de soporte muestra el correo configurado en la landing y un enlace mailto bajo la etiqueta “Abrir correo”. Se explica que la persona debe enviar desde su aplicación externa: no hay envío automático, tickets, números de referencia, confirmación de recepción ni tiempos de respuesta garantizados. La prueba valida el destino sin enviar correos ni abrir una aplicación externa.

No existe /api/support, operación de reportes ni endpoint para W-16 en el OpenAPI revisado. No se implementa W-16, formulario, validación de consulta o pantalla de solicitud recibida ficticia.

## W-17: alcance del contenido

Se conservan las cuatro secciones del mock-up: espacio para estudiantes UPC, pagos y encuentros, privacidad y datos compartidos, consulta y soporte. Se añaden índice con enlaces y un aviso destacado de borrador.

La información comprobada se basa en el código/contrato actuales: correo institucional para registro y acceso, coordinación entre participantes, reserva al aceptar un acuerdo, vendido solo después del cierre bilateral, reseñas posteriores, evidencias sin verificación de pagos y controles de acceso de conversaciones/imágenes privadas.

La descripción de privacidad enumera los datos que esas funciones usan: nombre, correo y credenciales, publicaciones/fotos, favoritos, mensajes, acuerdos, evidencias y reseñas. Se distingue la cookie HttpOnly de sesión del idioma local del navegador. Los nombres y reputación se consultan desde el marketplace con sesión. Las fotografías de avisos utilizan un endpoint público; la lectura de imágenes de evidencia exige autorización del participante. No se afirma que todo el contenido esté protegido de la misma manera ni se promete un proceso de moderación inexistente.

### Pendiente de aprobación

Todo W-17 se presenta como **borrador informativo pendiente de aprobación**, no como una política definitiva ni como texto legal aprobado. Los hechos funcionales comprobados no se etiquetan como aprobación jurídica.

La sección específica de contenido pendiente identifica lo que falta definir/aprobar: responsable del tratamiento, bases y alcance del uso de datos, conservación/eliminación, destinatarios y canales para ejercer derechos. No se inventan obligaciones legales, plazos, garantías, SLA ni promesas adicionales de tratamiento. Tampoco se ofrece un mecanismo ficticio de edición/eliminación de cuenta o datos de cobro.

Se enlaza el documento publicado en la landing como referencia del proyecto, con una explicación de las diferencias. El enlace abre otra pestaña con noopener noreferrer y selecciona el idioma de consulta. No se descarga ni almacena una copia como supuesta política vigente.

## Backend y privacidad

W-15/W-17 no integran endpoints nuevos ni realizan peticiones API para consultar su contenido. No hay servicios o modelos de solicitudes de soporte inventados. El contenido informativo se contrastó con las operaciones de autenticación, avisos, conversaciones, acuerdos, reseñas y evidencias ya implementadas en W-01 a W-14.

La navegación a una vista privada y el logout mantienen los servicios existentes: GET /api/auth/me, POST /api/auth/logout, cookie HttpOnly, credentials: include y X-UPCX-Client: web en mutaciones. No se modifican authService, apiClient ni el guard de autenticación. Solo se añaden rutas públicas y navegación por hash al router.

No se guarda identidad, correo de consulta, evidencia, contraseña o token en almacenamiento persistente. La única preferencia usada por estas páginas es upcx-locale, existente. No hay nuevos consentimientos guardados en el navegador o servidor.

## Archivos de esta integración

### Creados

- src/views/HelpView.vue
- src/views/TermsView.vue
- src/i18n/helpTermsMessages.ts
- src/assets/styles/information.css
- e2e/help-terms.spec.ts
- e2e/help-terms-live.spec.ts
- docs/help-terms-integration.md

### Modificados

- src/router/index.ts: dos rutas públicas con carga diferida y desplazamiento/foco de enlaces internos; guard de sesión intacto.
- src/layouts/AppShell.vue: variante de navegación pública y enlaces de recursos en el footer, reutilizando el shell y logout de W-14. Estilos del footer acotados al componente y áreas táctiles de 48 px.
- README.md: rutas nuevas y enlace a este informe, conservando la entrada de W-14.

No se modifican los demás archivos locales de W-14, componentes del marketplace, autenticación, dependencias, configuración ni previews. No se modificó upcx-api.

## Pruebas y resultados

- npm test: **225/225 aprobadas en 31 archivos**. No se añadieron pruebas unitarias que solo reproduzcan texto estático; la interacción y navegación nuevas se verifican en el navegador.
- TypeScript: node node_modules/vue-tsc/bin/vue-tsc.js --build --force, correcto. El build también repite esta comprobación sobre las fuentes finales.
- npm run build: correcto, 361 módulos. Rutas W-15/W-17 cargadas en chunks independientes. Advertencia de tamaño del chunk principal ya existente: 565.74 kB. No se ocultó ni se alteró la configuración.
- node scripts/check-preview-build.mjs: correcto sobre el build nuevo, sin rutas ni datos de previews en producción.
- Tanda E2E específica: **22/22 aprobadas** en 1440 px y 390 px: 16 nuevas W-15/W-17 y 6 existentes de sesión.
- Regresión completa E2E: **156/156 aprobadas en 5.2 minutos**, 78 en desktop y 78 en mobile. Incluye las 118 de la tanda anterior, 16 nuevas de esta integración y 22 existentes de acceso que también se ejecutaron para comprobar el router/shell compartidos. Pasaron los recorridos reales de marketplace, chats, acuerdos, evidencias, cierre, perfil y consulta pública.
- Formato de los diez archivos creados/modificados de esta integración y git diff --check: correctos.

Las 16 pruebas nuevas incluyen lectura sin sesión y con todos los endpoints bloqueados, Ayuda → Términos → Ayuda, ocho FAQs, teclado Enter/Espacio, foco y recarga de los cuatro enlaces internos, soporte, idioma persistente, referencia externa, ausencia de formulario/operaciones falsas, conservación de identidad al navegar desde perfil y protección del marketplace/perfil. Se comprueba noindex,nofollow, ausencia de desbordamiento horizontal y de errores de Vue/vue-i18n.

En dos recorridos reales, uno por viewport, se crea una cuenta ficticia mediante OTP/Mailpit y se inicia sesión. Desde el marketplace se abre Ayuda y Términos con identidad real; la recarga pública no expone identidad restaurada, pero GET auth/me sigue en 200 y entrar al marketplace recupera correctamente la sesión. El logout confirmado obtiene el resultado real y auth/me pasa a 401. Ayuda y Términos continúan disponibles; el idioma persiste. No se crean publicaciones/transacciones ni se envían correos de soporte.

Se revisaron capturas públicas y autenticadas de escritorio y móvil, con ambos idiomas. Se mantuvieron tarjetas, columnas de ayuda y apilado móvil; el texto adicional de funcionamiento y borrador amplía la longitud de las páginas respecto del mock-up.

## Diferencias con los diseños y pendientes

| Diseño                                                       | Implementación y motivo                                                                                                               |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Header autenticado con persona de ejemplo                    | Misma navegación para la sesión en memoria; variante pública sin persona ficticia para Visitante UG-08.                               |
| Cinco FAQs de ejemplo                                        | Ocho FAQs para cubrir publicación, búsqueda, evidencias y todos los temas solicitados. Dos inicialmente abiertas.                     |
| Contactar soporte → W-16 → solicitud recibida                | Enlace al correo externo publicado; sin formulario, ticket ni recepción simulada porque no hay endpoint.                              |
| “Reporta un problema” / revisión de reportes e inasistencias | Se explica que esas acciones no están implementadas. No se ofrece moderación o disputa ficticia.                                      |
| Resumen de términos del prototipo                            | Cuatro secciones conservadas, índice accesible, borrador explícito y contenido de privacidad pendiente de aprobación.                 |
| Documento de la landing publicado como vigente               | Referencia externa contextualizada; no se adopta como aprobación definitiva ni se copian compromisos incompatibles con el API actual. |
| Consulta durante el registro                                 | /terminos es pública; la autenticación y los diálogos anteriores del registro no se alteran ni se registra consentimiento nuevo.      |

Pendientes de contenido: validar y aprobar el texto legal definitivo, su titularidad, alcance y coherencia entre landing y aplicaciones; confirmar responsables y procedimientos de privacidad; confirmar la continuidad operativa del correo de contacto. El enlace usa el contacto documentado, sin garantizar que el equipo responderá.

Pendientes que requieren nuevos contratos/operaciones si se decide implementarlos: envío y seguimiento de soporte W-16, reportes/moderación/disputas/inasistencias, ejercicio de solicitudes y eliminación de cuenta, y registro de consentimiento/versiones legales. Publicar un texto aprobado en estas vistas no necesita por sí solo un endpoint nuevo.

## Incidencias

- No se observaron errores EPERM. No se aplicaron soluciones temporales ni cambios de configuración.
- En la primera tanda fallaron dos variantes de una prueba por contar peticiones antes de terminar la carga inicial del perfil. Se corrigió la prueba para esperar la reputación existente antes de medir que la navegación pública no genera nuevas peticiones; la tanda siguiente pasó 22/22. No se relajó la comprobación ni se cambió el producto para resolverla.
- Se conserva la advertencia de tamaño del bundle documentada arriba.

Sin commits. Los cambios locales de W-14, el backend, autenticación y previews se conservan.
