# UPC-X Web

Aplicación web de UPC-X: marketplace para estudiantes UPC verificados con correo institucional. Vue 3 y TypeScript; consume la API de `upcx-api`. Colores, tipografías y pantallas siguen el diseño del informe (`report-UPC`).

## Stack

- Vue 3 y Vite; Vue Router 5 en modo historial
- PrimeVue 4.5.5 con el tema UPC-X. `primevue`, `@primeuix/themes` (1.2.2) y `primeicons` (7.0.0) están fijados a versiones exactas de licencia MIT para evitar el aviso de licencia; no subirlos sin revisarla.
- vue-i18n (`es_419` por defecto, `en_US`)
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
npm test
npm run build
npm run test:e2e
```

El e2e necesita Chromium: `npx playwright install chromium`. Las pruebas en vivo (`UPCX_LIVE_API=1`) requieren una API local; no ejecutarlas contra producción.

## Sesión

La sesión es la cookie HttpOnly `upcx_session` emitida por la API. Las peticiones usan `credentials: include` y la cabecera `X-UPCX-Client: web`; el navegador no guarda tokens.

## Rutas

| Área | Rutas |
|---|---|
| Acceso | `/acceso/registro`, `/acceso/iniciar-sesion`, `/acceso/verificacion`, `/acceso/recuperar`, `/acceso/restablecer` |
| Marketplace | `/inicio`, `/guardados`, `/avisos/:id`, `/publicar`, `/publicar/previsualizacion`, `/mis-avisos`, `/mis-avisos/:id` |
| Conversaciones | `/chats`, `/conversaciones/:id`, `/conversaciones/:id/acuerdo`, `/conversaciones/:id/evidencias`, `/conversaciones/:id/cierre` |
| Cuenta y ayuda | `/perfil`, `/ayuda`, `/terminos`, `/soporte` |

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
