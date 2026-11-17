import { i18n } from '@/i18n';
// Keyed by the code the API sends with each error, so the text follows the app language.
const es = {
  deal: {
    exists: 'Esta conversación ya tiene un acuerdo abierto. Revisa el estado actualizado.',
    campus_mismatch: 'El encuentro debe ser en el campus del aviso.',
    meeting_not_future: 'Elige una fecha y hora futuras.',
    closed: 'Este acuerdo se canceló o se cerró por inasistencia.',
    delivery_declared:
      'Ya se confirmó una entrega en este acuerdo. Completen la confirmación o cancelen el acuerdo antes de continuar.',
    listing_taken: 'Otro acuerdo ya reservó el aviso o dejó de estar disponible.',
    completed: 'La entrega ya se completó.',
    not_awaiting_acceptance: 'El acuerdo ya no espera aceptación.',
    reserved_elsewhere: 'Otro acuerdo ya reservó el aviso.',
    meeting_passed: 'La fecha del encuentro ya pasó. Reprográmalo o cancélalo.',
    not_agreed: 'Primero ambos deben aceptar el encuentro.',
    attempts_exhausted:
      'Esta conversación alcanzó el límite de encuentros que no se concretaron y ya no admite propuestas.',
    id_required:
      'Esta conversación tiene varios acuerdos. Recarga la página y vuelve a intentarlo.',
    terms_changed: 'Las condiciones cambiaron. Revisa la nueva propuesta antes de aceptarla.',
    no_show_too_early:
      'Podrás declarar la inasistencia cuando termine el tiempo de espera después de la hora del encuentro.',
    no_show_after_delivery:
      'Ya se confirmó una entrega en este acuerdo, así que no se puede declarar inasistencia.',
  },
  review: {
    not_completed: 'La reseña se habilita cuando ambos confirman la entrega.',
    duplicate: 'Ya habías publicado una reseña para esta entrega; no se registró otra.',
  },
  evidence: {
    no_deal: 'Primero ambos deben aceptar un acuerdo.',
    deal_not_agreed: 'Los comprobantes se adjuntan mientras el acuerdo está aceptado por ambos.',
    reservation_lost: 'El aviso ya no está reservado para este acuerdo.',
    not_found: 'No se encontró el comprobante.',
    method_invalid: 'Elige Yape, Plin u otro medio de pago.',
    amount_invalid: 'El importe debe ser mayor que 0 y tener como máximo dos decimales.',
    reference_invalid: 'La referencia tiene de 1 a 4 letras o dígitos.',
    own: 'No puedes responder tu propio comprobante.',
    already_reviewed: 'Este comprobante ya fue respondido.',
    already_replaced: 'Este comprobante ya se corrigió con otro.',
    already_received:
      'El pago ya se declaró recibido, así que el comprobante no se puede corregir.',
    replace_invalid: 'Solo puedes corregir un comprobante que adjuntaste a este acuerdo.',
  },
  image: {
    size_invalid: 'La imagen debe pesar hasta 5 MB.',
    format_invalid: 'Usa una imagen JPEG o PNG válida.',
    too_large: 'La imagen supera 20 megapíxeles.',
  },
  voice: {
    size_invalid: 'Una nota de voz puede pesar hasta 2 MB.',
    format_invalid: 'Este navegador grabó un audio que UPC-X no acepta. Prueba con otro navegador.',
    duration_invalid: 'Una nota de voz dura entre medio segundo y dos minutos.',
  },
  storage: { unavailable: 'El almacenamiento no está disponible. Intenta nuevamente.' },
  listing: { unavailable: 'El aviso ya no está disponible.' },
  contact: { closed: 'No puedes contactar a esta persona ni continuar esta conversación.' },
  block: { self: 'No puedes bloquear tu propia cuenta.' },
  report: {
    self: 'No puedes reportar tu propia cuenta.',
    person_already_open: 'Ya tienes un reporte abierto sobre esta persona.',
  },
  terms: {
    acceptance_required: 'Acepta los términos de uso vigentes para continuar.',
    version_outdated:
      'Hay una versión más reciente de los términos. Recarga la página para leerla.',
  },
  account: { open_deals: 'Cancela o completa tus acuerdos abiertos antes de eliminar tu cuenta.' },
  auth: {
    code_wait: 'Espera un minuto antes de solicitar otro código.',
    code_daily_limit:
      'Llegaste al límite de códigos de hoy. Revisa tu carpeta de spam o inténtalo mañana.',
    code_invalid: 'Código inválido o vencido.',
    code_expired: 'Código inválido o vencido. Solicita uno nuevo.',
  },
  mail: {
    unavailable: 'No se pudo enviar el código. Inténtalo de nuevo en unos minutos.',
    daily_quota:
      'Hoy ya no podemos enviar más códigos porque se agotó el cupo diario de correos. Inténtalo después de las 19:00 (hora de Perú).',
    monthly_quota:
      'Se agotó el cupo mensual de correos y ahora no podemos enviarte el código. Escríbenos desde Ayuda para resolverlo.',
  },
  profile: { payment_phone_invalid: 'Usa exactamente 9 dígitos para el número de pago.' },
  request: {
    rate_limited: 'Alcanzaste el límite de solicitudes. Espera antes de reintentar.',
    timeout:
      'El servidor tardó demasiado en responder. Comprueba el resultado antes de reintentar.',
  },
  response: {
    invalid:
      'La respuesta del servidor no se pudo confirmar. Comprueba el resultado antes de reintentar.',
  },
};
const en = {
  deal: {
    exists: 'This conversation already has an open agreement. Check the updated state.',
    campus_mismatch: 'The meeting must take place at the listing campus.',
    meeting_not_future: 'Choose a future date and time.',
    closed: 'This agreement was cancelled or closed after a no-show.',
    delivery_declared:
      'A delivery was already confirmed in this agreement. Complete the confirmation or cancel the agreement before continuing.',
    listing_taken: 'Another agreement already reserved the listing, or it is no longer available.',
    completed: 'The delivery was already completed.',
    not_awaiting_acceptance: 'The agreement is no longer awaiting acceptance.',
    reserved_elsewhere: 'Another agreement already reserved the listing.',
    meeting_passed: 'The meeting time has passed. Reschedule or cancel it.',
    not_agreed: 'Both people must accept the meeting first.',
    attempts_exhausted:
      'This conversation reached the limit of meetings that fell through and takes no more proposals.',
    id_required: 'This conversation has several agreements. Reload the page and try again.',
    terms_changed: 'The terms changed. Review the new proposal before accepting it.',
    no_show_too_early: 'You can report a no-show once the waiting time after the meeting is over.',
    no_show_after_delivery:
      'A delivery was already confirmed in this agreement, so a no-show cannot be reported.',
  },
  review: {
    not_completed: 'Reviews open once both people confirm the delivery.',
    duplicate: 'You had already reviewed this delivery; no other review was recorded.',
  },
  evidence: {
    no_deal: 'Both people must accept an agreement first.',
    deal_not_agreed: 'Receipts are attached while both people have accepted the agreement.',
    reservation_lost: 'The listing is no longer reserved for this agreement.',
    not_found: 'The receipt could not be found.',
    method_invalid: 'Choose Yape, Plin or another payment method.',
    amount_invalid: 'The amount must be greater than 0, with at most two decimals.',
    reference_invalid: 'The reference has 1 to 4 letters or digits.',
    own: 'You cannot answer your own receipt.',
    already_reviewed: 'This receipt was already answered.',
    already_replaced: 'This receipt was already corrected with another one.',
    already_received:
      'The payment was already declared received, so the receipt cannot be corrected.',
    replace_invalid: 'You can only correct a receipt you attached to this agreement.',
  },
  image: {
    size_invalid: 'The image must weigh at most 5 MB.',
    format_invalid: 'Use a valid JPEG or PNG image.',
    too_large: 'The image exceeds 20 megapixels.',
  },
  voice: {
    size_invalid: 'A voice note can weigh up to 2 MB.',
    format_invalid: 'This browser recorded audio UPC-X does not accept. Try another browser.',
    duration_invalid: 'A voice note lasts between half a second and two minutes.',
  },
  storage: { unavailable: 'Storage is unavailable. Try again.' },
  listing: { unavailable: 'The listing is no longer available.' },
  contact: { closed: 'You cannot contact this person or continue this conversation.' },
  block: { self: 'You cannot block your own account.' },
  report: {
    self: 'You cannot report your own account.',
    person_already_open: 'You already have an open report about this person.',
  },
  terms: {
    acceptance_required: 'Accept the current terms of use to continue.',
    version_outdated: 'There is a newer version of the terms. Reload the page to read it.',
  },
  account: { open_deals: 'Cancel or complete your open agreements before deleting your account.' },
  auth: {
    code_wait: 'Wait a minute before requesting another code.',
    code_daily_limit:
      'You reached the limit of codes for today. Check your spam folder, or try again tomorrow.',
    code_invalid: 'Invalid or expired code.',
    code_expired: 'Invalid or expired code. Request a new one.',
  },
  mail: {
    unavailable: 'The code could not be sent. Try again in a few minutes.',
    daily_quota:
      'We cannot send more codes today because the daily email quota ran out. Try again after 7:00 p.m. Peru time.',
    monthly_quota:
      'The monthly email quota ran out, so we cannot send your code right now. Contact us from Help to sort it out.',
  },
  profile: { payment_phone_invalid: 'Use exactly 9 digits for the payment number.' },
  request: {
    rate_limited: 'You reached the request limit. Wait before retrying.',
    timeout: 'The server took too long to respond. Check the result before retrying.',
  },
  response: {
    invalid: 'The server response could not be confirmed. Check the result before retrying.',
  },
};
/** The message for an API error code, or the fallback key when the app has no text for that code. */
export function apiErrorKey(code: string | null | undefined, fallback: string) {
  return code && i18n.global.te('api.' + code) ? 'api.' + code : fallback;
}
export function installApiErrorMessages() {
  i18n.global.mergeLocaleMessage('es_419', { api: es });
  i18n.global.mergeLocaleMessage('en_US', { api: en });
}
