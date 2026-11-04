# Rendimiento web y landing

Mediciones locales del 3 de noviembre de 2026, con datos sintéticos, anteriores a publicar. El mismo día la web y la landing llegaron a producción; lo comprobado allí está en el [rendimiento de la API](https://github.com/UPC-X/upcx-api/blob/main/docs/rendimiento.md).

## JavaScript de acceso

`npm run build` y `npm run check:bundle` recorren los imports estáticos del entry y de AccessView y comprimen cada recurso con Brotli de Node. La métrica cubre JavaScript de la ruta de acceso en español; no incluye HTML, CSS, fuentes ni transferencia HTTP real.

| Corte medido                                                                        |                                         Tamaño |
| ----------------------------------------------------------------------------------- | ---------------------------------------------: |
| Entrada original anotada en el plan de eficiencia                                   |                   606 KB bruto / 171 KB Brotli |
| Código local tras rutas perezosas y retirar PrimeVue, antes de precompilar mensajes | 65,5 KiB Brotli para acceso y sus dependencias |
| Código local con idioma inglés bajo demanda y mensajes precompilados                |         **60,3 KiB Brotli**, siete archivos JS |
| Presupuesto comprobado en CI                                                        |                                  90 KiB Brotli |

Las unidades y el alcance del dato original no son idénticos al nuevo recorrido; se conserva como referencia, sin inferir tiempos de carga. La precompilación por sí sola redujo 5,4 KiB Brotli (~8 %) frente al corte local anterior. La entrada resultante ocupa 164,28 KB bruto y 60,92 KB gzip. El catálogo inglés base es un recurso separado de 9,39 KB bruto / 2,61 KB gzip, descargado solo cuando se necesita. Los 38 iconos usados ocupan 6072 bytes en la fuente local. La compilación de mensajes ocurre en el build; el navegador ejecuta los AST con el runtime de Vue I18n.

## Fotos y esperas

La prueba de navegador `e2e/efficiency.spec.ts` genera una imagen PNG de 3000×2000 en canvas, elige el archivo desde publicación y comprueba el multipart real: JPEG full de 1600×1067 y thumb de 480×320, antes de confirmar el aviso. Verifica también que no se publica el borrador durante esa carga. La prueba usa dos viewports, escritorio y móvil. No mide una subida de cinco fotos contra Render ni sustituye una prueba en teléfono físico.

Las lecturas y el archivo de configuración toleran hasta 150 segundos de despertar; las escrituras esperan una sonda compartida si hace más de diez minutos que no responde el servidor y se transmiten una vez. La revalidación conserva filas anteriores al fallar. La caché en memoria distingue cuenta, idioma, filtros y página, y se vacía al cerrar sesión. No se guardan mensajes, comprobantes ni tokens en almacenamiento del navegador.

## Landing

Las variantes se generan con `Landing-Page/scripts/optimize_images.py` desde los JPEG originales conservados.

| Recurso               | JPEG original | AVIF pequeño | AVIF grande | WebP pequeño | WebP grande |
| --------------------- | ------------: | -----------: | ----------: | -----------: | ----------: |
| Hero (800/1600 px)    |     252 022 B |     57 125 B |   137 622 B |     73 548 B |   180 376 B |
| App-home (270/540 px) |      65 175 B |     10 361 B |    26 193 B |     12 676 B |    31 738 B |

La inspección con Chromium local a 1440×1000 y 390×844, DPR 1, seleccionó `hero-image-800.avif` y `app-home-270.avif`, con las fuentes locales cargadas, cero respuestas HTTP fallidas y cero peticiones externas. El preload descargó una sola variante del hero, no ambas. El ancho del documento coincidió con el viewport y se revisaron las capturas. Hero + app-home pasaron de 317 197 a 67 486 bytes en esas dos configuraciones (~79 % menos). Un DPR mayor puede elegir las variantes grandes; no se extrapola el resultado a todos los dispositivos.

## Verificación

- Unitarios: 404 pruebas en 47 archivos.
- `npm run format:check`, `npm run build`, `npm run check:bundle` y `node scripts/check-preview-build.mjs`.
- Suite sobre el bundle de producción con mensajes precompilados: **234 escenarios aprobados y 18 de API real omitidos**. Los 12 casos de preview se excluyen de ese bundle por diseño y se comprobaron aparte, en desarrollo.
- Los 18 flujos HTTP reales se comprobaron contra una API local que sirve el mismo bundle, como en CI: 17 aprobaron en la pasada completa y el otro al repetirlo solo, sin que se conservara la causa de su primer fallo. En la computadora usada, el navegador de pruebas sufre caídas nativas de vez en cuando; una repetición en serie quedó invalidada por una de ellas. La corrida de integración debe confirmarlos antes de desplegar.
- Controles propios en Chromium real: un diálogo que no debe cerrarse sigue abierto y modal tras varios Escape; sin el arreglo, Chromium lo cierra. Un archivo de ruta que ya no existe recarga una vez y abre la página pedida. Las capas CSS quedaron en el orden declarado: `controls.css` se importaba antes que `main.css`, de modo que el reset anulaba el peso y el tamaño de letra de los botones.
- Landing: cuatro pruebas de transporte y `node --check` de sus scripts.

Los tiempos percibidos con Render dormido, cache HIT del dominio público, ancho de banda real y pruebas en dispositivo físico requieren sus entornos correspondientes. No se consideran medidos por disponer del código.
