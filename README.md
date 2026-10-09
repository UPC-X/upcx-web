# UPC-X Web

Aplicación web de UPC-X sobre Vue 3 y TypeScript. Módulos reales implementados: **W-01/W-02 Acceso y verificación** y **W-03 a W-08 marketplace** conectados al backend.

## Stack

- Vue 3 + Vite
- Vue Router
- PrimeVue 4.5.5 (MIT) + tema UPC-X
- vue-i18n (`es_419` y `en_US`)
- Vitest y Playwright

Se siguen los colores, tipografías y mock-ups de `report-UPC/develop`. W-02 verifica y reenvía el OTP; las rutas reales de catálogo, guardados, detalle, publicación y aviso propio requieren sesión. [Detalle de W-01, contrato API, licencias y verificación](docs/W-01.md).

## Requisitos

- Node.js 22.12 o superior (también se incluye `.nvmrc` para Node 24)
- npm 10 o superior

## Desarrollo

```bash
npm install
npm run dev
```

Abrir <http://127.0.0.1:4200>. Durante el desarrollo, Vite redirige `/api` a `http://localhost:8080`; el backend no necesita cambios. `public/config.json` permite indicar otro origen de API al desplegar.

### Preview visual sin sesión (solo desarrollo)

Con `npm run dev`, abrir [Catálogo W-03](http://127.0.0.1:4200/preview/catalogo), [Guardados W-04](http://127.0.0.1:4200/preview/guardados) o [Detalle W-05](http://127.0.0.1:4200/preview/detalle). Usan mocks separados, sin conexión al API ni tokens simulados. Favoritos y deshacer existen solo en memoria y se conservan al navegar; recargar restablece el ejemplo. Contacto solo muestra una simulación. Las rutas y assets de preview no se incluyen en producción. El flujo vendedor W-07 → W-08 → W-06 está disponible en [Publicar](http://127.0.0.1:4200/preview/publicar), [Previsualización](http://127.0.0.1:4200/preview/publicar/previsualizacion) y [Aviso propio](http://127.0.0.1:4200/preview/mi-aviso), con borrador, fotos y estados exclusivamente en memoria. [Detalles del vendedor](docs/seller-preview.md). Las demás pantallas aún no están implementadas. [Arquitectura y límites del preview](docs/preview.md).

Después de `npm run build`, comprobar la exclusión con `node scripts/check-preview-build.mjs`.

## Verificación

```bash
npm test
npm run build
npm run test:e2e
```

El E2E requiere instalar Chromium una vez con `npx playwright install chromium`.

## Estructura inicial

```text
src/
├── assets/styles/      # tokens y estilos globales
├── components/common/ # componentes reutilizables
├── components/auth/   # campos, avisos y tarjeta de W-01
├── features/auth/     # estado y validaciones de acceso
├── i18n/              # configuración y traducciones
├── layouts/           # estructura general de la aplicación
├── plugins/           # tema e integraciones
├── router/            # rutas de la aplicación
├── services/          # acceso al API
└── views/             # vistas asociadas a rutas
```

La sesión del API conserva el contrato existente: cookies HttpOnly, `credentials: include` y cabecera `X-UPCX-Client: web`; no se almacenan tokens bearer en el navegador.

## Integración real del marketplace

Después del login se abre `/inicio`. También están disponibles `/guardados`, `/avisos/:id`, `/publicar`, `/publicar/previsualizacion`, `/mis-avisos/:id`, `/mis-avisos` y `/perfil`. La sesión se restaura por cookie HttpOnly al refrescar. Se preservan los previews separados. [Endpoints, archivos, validación y gaps del backend](docs/real-integration.md).

W-09 Chats y W-10 Conversación están disponibles en `/chats` y `/conversaciones/:id`, con Contactar desde el detalle, mensajes reales y polling. [Diseño revisado, endpoints, archivos y validación con dos cuentas](docs/chats-integration.md).

W-11 Acuerdo se abre desde una conversación en `/conversaciones/:id/acuerdo`. Permite proponer, aceptar por la contraparte y cancelar según el estado real; conserva el límite de un único acuerdo por conversación. [Contrato, diseños, archivos, validación y gaps](docs/deals-integration.md).

W-12 Evidencia de pago se abre en `/conversaciones/:id/evidencias` desde el chat o el acuerdo. Permite compartir imágenes privadas y consultar su historial, sin verificar pagos. [Contrato, privacidad, archivos, pruebas y diferencias con el diseño](docs/payment-evidences-integration.md).

W-13 Cierre y reseñas se abre en `/conversaciones/:id/cierre` desde el chat, acuerdo o evidencias. La entrega requiere confirmación bilateral del backend; las reseñas se habilitan después y alimentan la reputación real. [Diseño, endpoints, archivos, validación y diferencias con el backend](docs/closeout-integration.md).

W-14 Perfil organiza identidad institucional, publicaciones, guardados, conversaciones, reputación y preferencias locales en `/perfil`. El cierre de sesión requiere confirmación y usa el API existente. [Endpoints, archivos, pruebas y diferencias con los diseños](docs/profile-integration.md).

W-15 Ayuda y W-17 Términos y privacidad están disponibles sin sesión en `/ayuda` y `/terminos`. Incluyen preguntas frecuentes, consulta accesible de un borrador informativo y acceso al contacto externo documentado del proyecto. No registran aceptación legal ni solicitudes en el servidor. [Diseños, contenido pendiente de aprobación, archivos y validación](docs/help-terms-integration.md).

W-16 Soporte está disponible sin sesión en `/soporte`, desde Ayuda y el footer compartido. Valida una consulta, prepara un correo externo para revisión y ofrece copia automática o selección manual del mensaje. No envía correos desde UPC-X ni registra tickets o recepción. [Archivos, pruebas, diferencias con W-16/W-16b y capacidades pendientes](docs/support-integration.md).
