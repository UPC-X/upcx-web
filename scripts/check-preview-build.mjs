import { readdir, readFile } from 'node:fs/promises';
import { join, extname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = fileURLToPath(new URL('../dist/', import.meta.url));
const forbidden = [
  '/preview/publicar',
  '/preview/mi-aviso',
  'mock-own-listing',
  'PreviewOwnListingView',
  '/preview/catalogo',
  '/preview/guardados',
  '/preview/detalle',
  'developmentPreview',
  'mock-calculator',
  'mock-headphones',
  'PREVIEW DE DESARROLLO',
  'DEVELOPMENT PREVIEW',
  'PreviewCatalogView',
  'PreviewSavedView',
  'PreviewDetailView',
  'Camila Rojas',
];

async function checkDirectory(path) {
  for (const entry of await readdir(path, { withFileTypes: true })) {
    const file = join(path, entry.name);
    if (entry.isDirectory()) await checkDirectory(file);
    else if (['.js', '.css', '.html', '.json', '.svg'].includes(extname(file))) {
      const text = await readFile(file, 'utf8');
      for (const marker of forbidden) {
        if (text.includes(marker)) {
          throw new Error(
            `Development preview leaked into ${relative(directory, file)}: ${marker}`,
          );
        }
      }
    }
  }
}

try {
  await checkDirectory(directory);
  console.log(
    'Production build contains no preview route or mock catalog data; shared presentation styles are allowed.',
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
