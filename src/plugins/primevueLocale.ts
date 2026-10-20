// PrimeVue solo muestra su texto en inglés en el nombre accesible del botón de cierre de los diálogos.
// La app usa Button, Dialog, InputText, Textarea y Tag; el resto de etiquetas conserva los valores por defecto.
export function applyPrimeLocale(
  config: { locale?: { aria?: { close?: string } } },
  locale: string,
) {
  config.locale = {
    ...config.locale,
    aria: { ...config.locale?.aria, close: locale === 'en_US' ? 'Close' : 'Cerrar' },
  };
}
