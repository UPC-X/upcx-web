import { i18n } from '@/i18n';
const es = {
  link: 'Evidencias de pago',
  eyebrow: 'EVIDENCIA DE PAGO',
  title: 'Comparte una constancia, si lo necesitas.',
  subtitle: 'El pago ocurre fuera de UPC-X. Adjuntar evidencia es opcional.',
  safetyTitle: 'UPC-X no valida transferencias.',
  safety: 'Una imagen compartida no confirma el pago. Es un respaldo aportado por un participante.',
  select: 'Seleccionar imagen',
  limits: 'JPEG o PNG, hasta 5 MB y 20 megapíxeles.',
  selected: 'Vista previa de la imagen seleccionada',
  attach: 'Compartir evidencia',
  confirm: '¿Adjuntar esta evidencia?',
  confirmation:
    'La otra persona podrá ver esta imagen. Revisa que no incluya información privada innecesaria.',
  keep: 'Seguir revisando',
  remove: 'Quitar imagen',
  success: 'Evidencia adjuntada',
  shared: 'Comprobante compartido',
  existing: 'Evidencias compartidas',
  empty: 'Todavía no hay evidencias compartidas.',
  author: 'Compartido por {name}',
  unknownAuthor: 'Participante ({id})',
  image: 'Imagen de la evidencia compartida por {name}',
  noDeal: 'Esta conversación todavía no tiene un acuerdo.',
  readOnly:
    'Puedes consultar las evidencias existentes. Para adjuntar una nueva, el acuerdo debe estar aceptado por ambos y el aviso reservado para ese acuerdo.',
  validating: 'Revisando imagen…',
  uploading: 'Adjuntando…',
  loading: 'Cargando evidencias…',
  retry: 'Reintentar',
  errors: {
    invalid: 'La imagen no es válida. Selecciona un JPEG o PNG que pueda abrirse.',
    unauthorized: 'Tu sesión ha caducado.',
    forbidden: 'No tienes permiso para acceder a esta evidencia.',
    notFound: 'No se encontró la conversación o la evidencia.',
    conflict: 'El acuerdo o la reserva cambió. Revisa el estado actualizado antes de adjuntar.',
    tooLarge: 'El archivo supera el límite permitido.',
    unavailable: 'El almacenamiento no está disponible. Intenta nuevamente más tarde.',
    network:
      'No se pudo confirmar la operación. Revisa las evidencias actualizadas antes de reintentar.',
  },
  validation: {
    format: 'Selecciona una imagen JPEG o PNG.',
    size: 'Selecciona una imagen de hasta 5 MB que no esté vacía.',
    pixels: 'La imagen no debe superar los 20 megapíxeles.',
    invalid: 'No se pudo abrir esta imagen. Selecciona otro JPEG o PNG.',
  },
};
const en = {
  link: 'Payment evidence',
  eyebrow: 'PAYMENT EVIDENCE',
  title: 'Share a receipt, if you need to.',
  subtitle: 'Payment takes place outside UPC-X. Attaching evidence is optional.',
  safetyTitle: 'UPC-X does not verify transfers.',
  safety: 'A shared image does not confirm payment. It is evidence provided by a participant.',
  select: 'Select image',
  limits: 'JPEG or PNG, up to 5 MB and 20 megapixels.',
  selected: 'Preview of selected image',
  attach: 'Share evidence',
  confirm: 'Attach this evidence?',
  confirmation:
    'The other person will be able to view this image. Check that it does not contain unnecessary private information.',
  keep: 'Keep reviewing',
  remove: 'Remove image',
  success: 'Evidence attached',
  shared: 'Receipt shared',
  existing: 'Shared evidence',
  empty: 'No evidence has been shared yet.',
  author: 'Shared by {name}',
  unknownAuthor: 'Participant ({id})',
  image: 'Evidence image shared by {name}',
  noDeal: 'This conversation does not have an agreement yet.',
  readOnly:
    'You can read existing evidence. To attach another image, both participants must have accepted the agreement and the listing must be reserved for that agreement.',
  validating: 'Checking image…',
  uploading: 'Attaching…',
  loading: 'Loading evidence…',
  retry: 'Retry',
  errors: {
    invalid: 'Invalid image. Choose a JPEG or PNG that can be opened.',
    unauthorized: 'Your session expired.',
    forbidden: 'You do not have permission to access this evidence.',
    notFound: 'The conversation or evidence could not be found.',
    conflict: 'The agreement or reservation changed. Check the updated state before attaching.',
    tooLarge: 'The file exceeds the allowed size.',
    unavailable: 'Storage is unavailable. Try again later.',
    network: 'The operation could not be confirmed. Check the updated evidence before retrying.',
  },
  validation: {
    format: 'Choose a JPEG or PNG image.',
    size: 'Choose a non-empty image of up to 5 MB.',
    pixels: 'The image must not exceed 20 megapixels.',
    invalid: 'This image could not be opened. Choose another JPEG or PNG.',
  },
};
export function evidenceErrorKey(status: number | null) {
  return (
    'evidence.errors.' +
    ({
      400: 'invalid',
      401: 'unauthorized',
      403: 'forbidden',
      404: 'notFound',
      409: 'conflict',
      413: 'tooLarge',
      503: 'unavailable',
    }[status ?? 0] ?? 'network')
  );
}
export function installPaymentEvidenceMessages() {
  i18n.global.mergeLocaleMessage('es_419', { evidence: es });
  i18n.global.mergeLocaleMessage('en_US', { evidence: en });
}
