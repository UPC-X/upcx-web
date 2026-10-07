# UPC-X Web

Aplicación web de UPC-X sobre Vue 3 y TypeScript. Primer módulo implementado: **W-01 Acceso** (registro, login y recuperación de contraseña).

## Stack

- Vue 3 + Vite
- Vue Router
- PrimeVue 4.5.5 (MIT) + tema UPC-X
- vue-i18n (`es_419` y `en_US`)
- Vitest y Playwright

Se siguen los colores, tipografías y mock-ups de `report-UPC/develop`. W-02 solo tiene una ruta mínima posterior al registro; no se implementa catálogo ni los demás módulos. [Detalle de W-01, contrato API, licencias y verificación](docs/W-01.md).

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

Con `npm run dev`, abrir [Catálogo W-03](http://127.0.0.1:4200/preview/catalogo), [Guardados W-04](http://127.0.0.1:4200/preview/guardados) o [Detalle W-05](http://127.0.0.1:4200/preview/detalle). Usan mocks separados, sin conexión al API ni tokens simulados. Favoritos y deshacer existen solo en memoria y se conservan al navegar; recargar restablece el ejemplo. Contacto solo muestra una simulación. Las rutas y assets de preview no se incluyen en producción. Las demás pantallas aún no están implementadas. [Arquitectura y límites del preview](docs/preview.md).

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
