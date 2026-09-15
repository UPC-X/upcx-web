# UPC-X Web

Angular 22 · Node.js 24 (mínimo 24.15) · npm. Aplicación responsive del marketplace universitario.

## Inicio

Arrancar primero los servicios y la API de `../upcx-api`.

```bash
nvm use
npm ci
npm start
```

Abrir http://127.0.0.1:4200. El proxy dirige `/api` a `http://localhost:8080`. En desarrollo la API debe usar `COOKIE_SECURE=false`.

Crear una cuenta sintética o de prueba `@upc.edu.pe`; abrir http://localhost:8025 para leer el código en Mailpit. Crear una segunda cuenta desde otro perfil del navegador o desde Android. No publicar correos reales ni códigos en capturas.

## Recorrido implementado

Registro → código → acceso → publicar con foto y revisión → explorar/contactar → conversación → propuesta de encuentro → aceptación de contraparte → confirmación individual por cada estudiante → reseña. Incluye recuperación, salida, filtros y cancelación. Las conversaciones se actualizan cada cinco segundos y con el botón Actualizar.

## Verificar

```bash
npm test
npm run build
# Requiere API + Mailpit en local y Chromium instalado por Playwright:
npx playwright install chromium
npm run test:e2e
```

También se puede usar Chrome existente: `CHROME_PATH=/opt/google/chrome/chrome npm run test:e2e`.
La prueba de navegador crea dos cuentas sintéticas, publica con imagen, coordina y completa una entrega, verifica reseña y salida, y comprueba desbordamiento a 390 px. Capturas temporales en `test-results/` (ignoradas por Git).

CI ejecuta pruebas unitarias y build. El E2E requiere los servicios de `upcx-api` y se ejecuta como comprobación local de integración.

## Configuración de despliegue

`public/config.json` define `apiBase`: vacío usa `/api` en el mismo origen. Para despliegue futuro en Render, indicar el origen HTTPS de la API; configurar el fallback de rutas hacia `/index.html`. Build: `npm ci && npm run build`; salida: `dist/upcx-web/browser`.

La sesión web usa cookie HttpOnly y nunca se guarda en localStorage. CORS de API debe permitir el origen exacto. Para web/API en orígenes distintos se requiere el dominio compartido previsto (por ejemplo `app.dominio.me` y `api.dominio.me`) para las cookies SameSite. Dos dominios independientes `onrender.com` no garantizan ese flujo; el despliegue autenticado queda pendiente del dominio o de un proxy del mismo origen.

Se conserva la paleta del capítulo IV: burdeos `#A6192E`, verde `#0B6B5B` y fondo `#F6F5F3`. Es el primer incremento funcional; no equivale a la implementación de todas las vistas ni historias del diseño.

## Estado de publicación

El código está publicado en `main` y `develop`. Los workflows están preparados en la rama local `feature/ci`; GitHub rechazó subirlos porque la credencial actual solo tiene `repo` y necesita además `workflow`. Las verificaciones descritas se ejecutaron localmente. No hay todavía una ejecución de CI remota verificada.
