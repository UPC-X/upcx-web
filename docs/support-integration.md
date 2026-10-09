# W-16 Soporte: contacto externo provisional

Implementado en `C:\Users\USER\OneDrive\Documentos\GitHub\upcx-web`, rama `feature/vue-rebuild`, sobre HEAD `5347cef19963ac8288594fff0d53d5e147c1c507`. Se revisó git status antes de editar y se conservaron los cambios locales anteriores de W-14, W-15 y W-17. No se hicieron commits ni cambios en upcx-api, autenticación, marketplace o previews.

## Referencias y capacidades verificadas

- UPC-X/report-UPC, `develop`, commit `84e2385e9665f1ec8375d4aab357a122da94ca17`: Style Guidelines generales/Web; las doce imágenes de mock-ups y wireframes W-16, W-16a y W-16b en desktop/mobile; User Flow UG-08 y sus recorridos de consulta pública, corrección y retorno a Ayuda.
- Implementación existente de W-15/W-17, router, AppShell, vue-i18n, AuthField, AuthNotice, estilos de información y tokens compartidos.
- `upcx-api/docs/openapi.json`: no contiene endpoints de soporte, registro de solicitudes, tickets ni seguimiento. Se consultó únicamente en lectura; no se añadieron operaciones ficticias al contrato ni al frontend.
- El contacto es el mismo `SUPPORT_EMAIL` documentado en W-15: `u201821684@upc.edu.pe`, procedente del canal configurado por el proyecto en la landing. Se reutiliza la constante existente. Su uso como canal definitivo de soporte sigue **pendiente de confirmación por el equipo**, y la pantalla lo indica.

El informe anterior de W-15/W-17 documenta su estado al finalizar aquella integración, cuando W-16 aún no estaba implementado. Este informe describe la incorporación posterior del formulario externo.

## Rutas, navegación y sesión

`/soporte`, nombre `support`, es una ruta pública con carga diferida y sin `requiresSession`, siguiendo la persona Visitante de UG-08. Funciona incluso con todos los endpoints API bloqueados.

- W-15 añade el acceso a Contactar soporte y conserva el enlace directo al correo externo y `/ayuda#soporte`.
- Footer de AppShell → `/soporte` desde pantallas públicas y autenticadas.
- W-17, sección Consulta y soporte → `/soporte`.
- Formulario y revisión → Volver a Ayuda; panel lateral → Preguntas frecuentes.
- Privacidad → `/terminos#privacidad` en una nueva pestaña, con `noopener noreferrer`, para consultar el borrador sin perder el texto en memoria.

Se reutiliza la variante pública de AppShell. La navegación desde una vista autenticada conserva la identidad en memoria y los enlaces privados. Una carga directa o recarga pública no consulta `auth/me` ni restaura identidad privada: no elimina ni altera la cookie existente. El guard original sigue verificando la sesión al entrar al marketplace. No se modifica AuthLayout, la aceptación del registro ni el mecanismo de autenticación.

## Formulario y validación

| Campo                    | Obligatoriedad | Límite y validación                                                                                          |
| ------------------------ | -------------- | ------------------------------------------------------------------------------------------------------------ |
| Nombre de contacto       | Opcional       | Hasta 80 caracteres; una línea sin caracteres de control.                                                    |
| Correo de respuesta      | Obligatorio    | Hasta 254 caracteres, formato de correo y una sola línea. Se permite correo externo para consultas públicas. |
| Asunto / motivo          | Obligatorio    | Entre 1 y 120 caracteres tras verificar que no esté vacío; una línea sin caracteres de control.              |
| Descripción del problema | Obligatoria    | Entre 1 y 2000 caracteres; permite párrafos.                                                                 |

Los límites se comprueban también en el modelo, no solo mediante maxlength. Los campos compuestos exclusivamente por espacios no son válidos. No se trunca silenciosamente el texto al preparar el correo; se eliminan espacios exteriores. Los saltos de línea y caracteres de control se rechazan en campos de cabecera. El nombre es un complemento opcional solicitado para esta integración; el mock-up original solo muestra correo, asunto y mensaje.

W-16a reutiliza el aviso y los campos accesibles existentes: resumen de error, mensajes junto a cada campo, `required`, `aria-invalid`, `aria-describedby`, foco en el primer error y conservación del texto mientras siga abierta esta vista. Corregir un campo limpia su error; el siguiente intento valida de nuevo todos los datos.

Se advierte explícitamente que no deben compartirse contraseñas, PIN, códigos OTP, información financiera sensible ni documentos de identidad. No se exige ni precompleta información privada de la cuenta.

## Preparación y envío externo

1. **Preparar correo** valida y muestra una revisión en la misma ruta, sin invocar una aplicación externa todavía.
2. La revisión muestra destinatario, asunto con prefijo `[UPC-X]`, nombre opcional, correo de respuesta y descripción.
3. **Abrir aplicación de correo** usa `mailto:` con `subject` y `body` codificados mediante `encodeURIComponent`, conservando tildes, Unicode, párrafos y caracteres como `&`, `#` y `?` como datos.
4. La persona revisa y envía desde su aplicación. La web no puede comprobar que exista una aplicación configurada, que reciba todo el texto, que se envíe el correo o que alguien lo reciba.
5. **Copiar mensaje** copia la revisión completa, incluido destinatario y asunto. Solo muestra “Mensaje copiado” después de que la API del portapapeles confirme la escritura. Las operaciones de copia simultáneas se bloquean.
6. Si el portapapeles falta o rechaza el permiso, se conserva el texto, se selecciona para copia manual y se ofrece **Seleccionar mensaje** con instrucciones del dispositivo/Ctrl+C/Cmd+C.
7. **Editar consulta** vuelve al formulario conservando el texto en memoria. Cambiar idioma traduce los controles y las etiquetas del correo sin alterar lo escrito, e invalida el aviso de copia anterior.

El estado de revisión dice **“Correo preparado. Envíalo desde tu aplicación de correo.”**. No existe confirmación de recepción, número de ticket, solicitud registrada, historial o estado de atención. No se generan peticiones API, POST, analítica o cargas de archivos desde el formulario. No hay endpoint integrado de soporte.

La compatibilidad efectiva de `mailto` depende del dispositivo y su aplicación; no puede garantizarse el traspaso completo de mensajes largos. Por eso la copia y selección manual están disponibles. Las pruebas inspeccionan el enlace y su contenido sin abrir el correo del usuario ni enviar un mensaje real.

## Datos, accesibilidad y presentación

El borrador vive solo en el composable de la vista. Al abandonar se limpian campos, revisión y errores, y se ignoran resultados asíncronos tardíos del portapapeles. Recargar inicia un formulario vacío. No se escriben consultas en localStorage, sessionStorage, cookies, URL de la aplicación, cachés persistentes ni servidor. `upcx-locale` sigue siendo la preferencia de idioma existente. Copiar al portapapeles o abrir la aplicación externa transfiere el texto por elección de la persona; su almacenamiento posterior queda fuera de la vista web.

Se mantienen Vue 3, TypeScript, PrimeVue, Router y vue-i18n es_419/en_US. AuthField/AuthNotice se reutilizan como componentes de presentación sin modificar su código ni la autenticación. Se conservan AppShell, tarjetas blancas, colores granate/teal, tipografía y tokens existentes. El formulario y panel lateral utilizan dos columnas en 1440 px y se apilan en 390 px. Los controles tienen etiquetas, foco visible y acceso por teclado; la revisión recibe foco al preparar y el correo de respuesta al volver a editar. Los mensajes de copia utilizan `role=status`.

## Archivos de esta integración

### Creados

- `src/views/SupportView.vue`: formulario, validación, revisión, enlaces externos y retorno.
- `src/features/support/supportContact.ts`: modelo, límites, validación y composición del correo.
- `src/features/support/useSupportContact.ts`: estado efímero, corrección, preparación y copia con limpieza.
- `src/features/support/supportContact.spec.ts`: límites, correo, cabeceras y codificación.
- `src/features/support/useSupportContact.spec.ts`: errores, copia real/denegada, concurrencia, idioma y descarte.
- `src/i18n/supportMessages.ts`: textos en español e inglés.
- `src/assets/styles/support.css`: presentación acotada a soporte.
- `e2e/support.spec.ts`: recorridos públicos y sesión simulada, validación, idioma, mailto, portapapeles, fallback y privacidad en ambos viewports.
- `e2e/support-live.spec.ts`: sesión real local, recarga pública y logout en ambos viewports.
- `docs/support-integration.md`: este informe.

### Modificados

- `src/router/index.ts`: añade solamente la ruta pública de soporte a la implementación existente.
- `src/layouts/AppShell.vue`: enlace de soporte del footer ahora apunta a la ruta nueva.
- `src/views/HelpView.vue`: acceso al formulario, conservando el contacto directo anterior.
- `src/views/TermsView.vue`: enlace de consulta hacia soporte.
- `src/i18n/helpTermsMessages.ts`: actualiza la FAQ que antes indicaba que no existía formulario; sigue explicando que no hay tickets ni recepción confirmada.
- `e2e/help-terms.spec.ts`: ajusta el destino del enlace de W-17 a `/soporte`, preservando las pruebas restantes.
- `README.md`: rutas, alcance provisional y enlace a este informe, conservando las entradas anteriores.

Las diferencias acumuladas frente a HEAD incluyen modificaciones previas de W-14/W-15/W-17. Esta integración no las revierte ni las atribuye a W-16.

## Validación técnica y funcional

- `npm test`: **244/244 aprobadas, 33 archivos**, incluidas 19 pruebas nuevas de soporte.
- TypeScript: `node node_modules/vue-tsc/bin/vue-tsc.js --build --force`, correcto. `npm run build` vuelve a comprobar los tipos.
- `npm run build`: correcto, 367 módulos; W-16 en chunk independiente. Se conserva la advertencia de chunk principal mayor de 500 kB (565.93 kB); no se altera configuración para ocultarla.
- `node scripts/check-preview-build.mjs`: correcto sobre el build nuevo; no hay rutas ni datos de previews en producción.
- Regresión completa E2E: **172/172 aprobadas en 5.4 minutos**, 86 en escritorio a 1440 px y 86 en móvil a 390 px. Incluye las 156 anteriores y 16 nuevas de soporte (14 con backend bloqueado/simulado y 2 con sesión real). Se ejecutó con Chrome, `UPCX_LIVE_API=1` y dos workers, contra frontend local/API/Mailpit. No se omitieron los recorridos reales anteriores.
- Formato de los archivos de esta integración y `git diff --check`: correctos. Se revisaron capturas del formulario, validación, revisión y copia manual en escritorio y móvil, conservando columnas/apilado y controles visibles.

Las pruebas nuevas cubren acceso público sin backend, Ayuda → Soporte → Ayuda, footer y W-17, campos vacíos/email inválido y foco, texto conservado al corregir, preparación correcta de Unicode y separación de cabeceras, portapapeles real y alternativa denegada, edición posterior, español/inglés, ausencia de solicitudes API y almacenamiento de consultas, descarte por recarga/navegación, sesión simulada y sesión real local. Se comprueba ausencia de errores de Vue/vue-i18n y desbordamiento horizontal. Las cuentas locales y textos son ficticios; no se envía ningún correo de soporte.

## Diferencias con el diseño y futuro backend

| Diseño / recorrido                                         | Implementación provisional y pendiente                                                                                                                                                          |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W-16 “Enviar consulta”                                     | “Preparar correo”, revisión y apertura externa. Registrar/enviar una solicitud desde UPC-X requiere un contrato y servicio real.                                                                |
| W-16 correo, asunto, mensaje                               | Mismos campos principales; nombre adicional opcional. Límites explícitos y advertencias alineadas con la operación real.                                                                        |
| Aceptación de privacidad del mock-up                       | Enlace al borrador informativo existente; no se añade aceptación legal de un texto aún no aprobado. Una futura aceptación versionada necesita definición legal y persistencia real si se exige. |
| W-16a validación incompleta                                | Validación local accesible, conservando texto y permitiendo corrección. Validación del servidor, rechazo del envío y control antiabuso necesitan backend.                                       |
| W-16b “Tu solicitud fue recibida”, referencia UPCX-SOP-001 | Se sustituye por correo preparado y revisión, sin referencia ni recepción. Un recibo y número solo podrán mostrarse después de creación confirmada por un backend real.                         |
| W-16b conservar contexto de solicitud                      | Se conserva únicamente en memoria mientras se edita/revisa. Historial, recuperación, seguimiento y estados de atención necesitan backend y reglas de acceso/conservación.                       |
| UG-08 envío → recepción → Ayuda                            | Preparación → revisión/envío externo → Ayuda. Se mantiene acceso de Visitante y retorno; no se simula el paso de recepción.                                                                     |
| Header con identidad del ejemplo                           | AppShell usa identidad real ya disponible o su variante pública sin persona inventada.                                                                                                          |

Capacidades pendientes: registro y entrega de solicitudes, identificador real, acuse confirmado, notificaciones, seguimiento, estados, acceso autorizado e historial. También requieren definición el canal definitivo, quién atiende, tratamiento y conservación de consultas, y cualquier compromiso de respuesta. No se prometen plazos ni garantías. La revisión del correo y su confirmación como canal operativo corresponden al equipo; no se necesita inventar un endpoint para mantener el contacto externo actual.

## Incidencias

- La primera ejecución unitaria en paralelo con tipos/E2E tuvo 243 pruebas aprobadas y un fallo de tiempo en `sellerViews.spec.ts` al esperar navegación. La ejecución final independiente pasó 244/244 sin cambiar previews ni aumentar sus tiempos.
- Una repetición que lanzó formato y tests en la misma invocación produjo **EPERM: operation not permitted, realpath** al resolver los 33 archivos de tests. Se documenta el error; no se modificaron permisos del proyecto, dependencias, configuración, rutas, código de Vite ni se trasladó el repositorio. Repetir `npm test` de forma independiente funcionó. El build independiente también pasó.
- En la tanda E2E inicial hubo tres fallos de comprobación: dos por CRLF del portapapeles de Windows frente a LF del textarea y uno por contar imágenes del catálogo cargadas al desplazarse hacia el footer. Se corrigieron las pruebas normalizando únicamente los saltos al comparar y entrando desde el perfil ya cargado antes de medir las peticiones de soporte. No se introdujeron cambios en producto para ocultar errores.
- Se conserva la advertencia de tamaño de bundle indicada arriba y la dependencia del dispositivo para abrir correo externo.

Sin commits ni cambios en upcx-api, autenticación o previews de desarrollo.
