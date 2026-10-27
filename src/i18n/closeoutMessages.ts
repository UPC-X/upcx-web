import { i18n } from '@/i18n';
const es = {
  link: 'Gestionar entrega',
  eyebrow: 'CIERRE DE LA COORDINACIÓN',
  title: '¿Cómo fue la entrega?',
  reviewTitle: 'Tu experiencia ayuda a la comunidad.',
  context: '{title} · {point}, {campus}',
  confirmTitle: 'Confirma solo si ya se realizó',
  confirm: 'Confirmar entrega',
  dialogTitle: '¿Confirmar tu entrega?',
  dialogText:
    'Confirma que el producto se entregó según lo acordado. El cierre requiere también la confirmación de la otra persona. Esta acción no verifica un pago.',
  keep: 'Seguir revisando',
  confirmed: 'Entrega confirmada',
  pending: 'Pendiente de confirmar',
  waiting: 'Esperando la confirmación de {name}.',
  both: 'Entrega confirmada por ambos',
  needed: 'Se necesitan ambas confirmaciones',
  optional:
    'La reseña se habilita cuando ambos confirman. Puedes completar una entrega sin adjuntar evidencia de pago.',
  proposed: 'Primero ambos deben aceptar el encuentro.',
  cancelled:
    'Este acuerdo se canceló. El chat y las evidencias existentes se conservan; no permite confirmar entregas ni publicar reseñas.',
  expired:
    'UPC-X canceló este acuerdo porque nadie confirmó la entrega en los siete días posteriores al encuentro. El chat y las evidencias existentes se conservan; no permite confirmar entregas ni publicar reseñas.',
  noShow:
    'Este acuerdo se cerró por inasistencia. El chat y las evidencias existentes se conservan; no permite confirmar entregas ni publicar reseñas.',
  noDeal: 'Esta conversación todavía no tiene un acuerdo.',
  previous: 'Estás viendo el acuerdo del {date}.',
  current: 'Ver el acuerdo actual',
  rate: 'Califica a {name}',
  rating: 'Tu calificación',
  stars: '{count} estrellas',
  comment: 'Comentario',
  limit: 'Opcional, hasta 1000 caracteres.',
  sendReview: 'Enviar reseña',
  reviewSuccess: 'Tu reseña fue enviada',
  reviewed: 'Ya publicaste tu reseña para esta entrega.',
  oneReview: 'Una reseña por participante',
  reviewHelp: 'La valoración queda vinculada a esta transacción completada.',
  reviews: 'Reseñas de esta entrega',
  empty: 'Todavía no hay reseñas para esta entrega.',
  reviewBy: 'Reseña de {name}',
  unknown: 'Participante ({id})',
  ratingError: 'Selecciona entre 1 y 5 estrellas.',
  commentError: 'El comentario puede tener hasta 1000 caracteres.',
  reputation: 'Reputación de {name}',
  reputationSummary: '{rating} de 5 · 1 reseña | {rating} de 5 · {count} reseñas',
  noReputation: 'Todavía no ha recibido reseñas.',
  salesCount: 'Ventas completadas: {count}',
  completedDeals: 'Intercambios completados (compras y ventas): {count}',
  positiveReviews: 'Opiniones positivas (4 o 5 estrellas): {percent} %',
  noPositiveReviews: 'Opiniones positivas: aún no hay reseñas.',
  noShows: 'Inasistencias declaradas por sus contrapartes: {count}',
  breakdown: 'Distribución de calificaciones',
  more: 'Ver más reseñas',
  retry: 'Reintentar',
  loading: 'Cargando reputación…',
  busy: 'Procesando…',
  errors: {
    invalid: 'No se pudo enviar. Revisa los datos.',
    unauthorized: 'Tu sesión ha caducado.',
    forbidden: 'No tienes permiso para realizar esta acción.',
    notFound: 'No se encontró la conversación, el acuerdo o el perfil.',
    conflict: 'El estado cambió o ya registraste esta acción. Revisa los datos actualizados.',
    network:
      'No se pudo confirmar la operación. Revisa los datos actualizados antes de reintentar.',
  },
};
const en = {
  link: 'Manage delivery',
  eyebrow: 'TRANSACTION CLOSEOUT',
  title: 'How did the delivery go?',
  reviewTitle: 'Your experience helps the community.',
  context: '{title} · {point}, {campus}',
  confirmTitle: 'Confirm only after delivery',
  confirm: 'Confirm delivery',
  dialogTitle: 'Confirm your delivery?',
  dialogText:
    'Confirm that the product was delivered as agreed. The other person must also confirm before the transaction closes. This action does not verify payment.',
  keep: 'Keep reviewing',
  confirmed: 'Delivery confirmed',
  pending: 'Awaiting confirmation',
  waiting: 'Waiting for {name} to confirm.',
  both: 'Delivery confirmed by both',
  needed: 'Both confirmations are required',
  optional:
    'Reviews become available when both people confirm. You can complete a delivery without attaching payment evidence.',
  proposed: 'Both people must accept the meeting first.',
  cancelled:
    'This agreement was cancelled. The chat and existing evidence are preserved; delivery confirmations and reviews are unavailable.',
  expired:
    'UPC-X cancelled this agreement because nobody confirmed the delivery within seven days of the meeting. The chat and existing evidence are preserved; delivery confirmations and reviews are unavailable.',
  noShow:
    'This agreement closed after a no-show. The chat and existing evidence are preserved; delivery confirmations and reviews are unavailable.',
  noDeal: 'This conversation does not have an agreement yet.',
  previous: 'You are viewing the agreement of {date}.',
  current: 'View the current agreement',
  rate: 'Review {name}',
  rating: 'Your rating',
  stars: '{count} stars',
  comment: 'Comment',
  limit: 'Optional, up to 1000 characters.',
  sendReview: 'Submit review',
  reviewSuccess: 'Your review was submitted',
  reviewed: 'You already reviewed this delivery.',
  oneReview: 'One review per participant',
  reviewHelp: 'The rating is linked to this completed transaction.',
  reviews: 'Reviews for this delivery',
  empty: 'There are no reviews for this delivery yet.',
  reviewBy: 'Review by {name}',
  unknown: 'Participant ({id})',
  ratingError: 'Choose between 1 and 5 stars.',
  commentError: 'The comment can have up to 1000 characters.',
  reputation: '{name}’s reputation',
  reputationSummary: '{rating} out of 5 · 1 review | {rating} out of 5 · {count} reviews',
  noReputation: 'No reviews received yet.',
  salesCount: 'Completed sales: {count}',
  completedDeals: 'Completed exchanges (purchases and sales): {count}',
  positiveReviews: 'Positive reviews (4 or 5 stars): {percent}%',
  noPositiveReviews: 'Positive reviews: no reviews yet.',
  noShows: 'No-shows reported by counterparts: {count}',
  breakdown: 'Rating distribution',
  more: 'More reviews',
  retry: 'Retry',
  loading: 'Loading reputation…',
  busy: 'Processing…',
  errors: {
    invalid: 'The operation could not be submitted. Check its details.',
    unauthorized: 'Your session expired.',
    forbidden: 'You do not have permission for this action.',
    notFound: 'The conversation, agreement or profile could not be found.',
    conflict: 'The state changed or you already performed this action. Check the updated data.',
    network: 'The operation could not be confirmed. Check the updated data before retrying.',
  },
};
export function closeoutErrorKey(status: number | null) {
  return (
    'closeout.errors.' +
    ({ 400: 'invalid', 401: 'unauthorized', 403: 'forbidden', 404: 'notFound', 409: 'conflict' }[
      status ?? 0
    ] ?? 'network')
  );
}
export function installCloseoutMessages() {
  i18n.global.mergeLocaleMessage('es_419', { closeout: es });
  i18n.global.mergeLocaleMessage('en_US', { closeout: en });
}
