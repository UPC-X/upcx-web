import { i18n } from '@/i18n';
const es = {
  safety: {
    action: 'Reportar o bloquear',
    title: 'Reportar o bloquear a {name}',
    reportTitle: 'Reportar',
    reportHelp:
      'El reporte queda registrado para su revisión. No aplica una sanción automática ni avisa a la persona reportada. Si temes por tu seguridad, acude a la seguridad del campus o a las autoridades.',
    reportMessage: 'Reportar este mensaje',
    aboutMessage: 'El reporte incluirá este mensaje como referencia.',
    reason: 'Motivo',
    reasons: {
      harassment: 'Acoso',
      threats: 'Amenazas',
      fraud: 'Estafa o intento de estafa',
      spam: 'Mensajes no deseados',
      inappropriate: 'Contenido inapropiado',
      other: 'Otro motivo',
    },
    detail: 'Detalle (opcional)',
    send: 'Enviar reporte',
    received: 'Recibimos tu reporte. Número de recepción: {id}.',
    blockTitle: 'Bloquear',
    blockHelp:
      'Ninguno de los dos podrá escribirse, iniciar conversaciones ni proponer o aceptar acuerdos, y sus avisos dejarán de aparecer en el catálogo del otro. El historial sigue visible y un acuerdo abierto aún se puede cancelar, confirmar o cerrar. No le avisamos a {name}.',
    unblockHelp: 'Bloqueaste a {name}. Puedes levantar el bloqueo cuando quieras.',
    block: 'Bloquear a {name}',
    unblock: 'Desbloquear a {name}',
    blockedNote: 'Bloqueaste a {name}.',
    error: 'No se pudo completar. Inténtalo de nuevo.',
    closed: 'Esta conversación ya no admite mensajes. El historial sigue disponible.',
    closedByMe:
      'Bloqueaste a {name}, así que ya no pueden escribirse. El historial sigue disponible.',
    manageBlock: 'Gestionar el bloqueo',
    blocksHelp: 'Ni tú ni estas personas pueden contactarse. No les avisamos que las bloqueaste.',
    blocksEmpty: 'No has bloqueado a nadie.',
    blockedOn: 'Desde el {date}',
    unblockShort: 'Desbloquear',
  },
  deletion: {
    title: 'Eliminar mi cuenta',
    summary: 'Se cierra tu cuenta y se retiran tus avisos en oferta. No se puede deshacer.',
    details: 'Qué se borra y qué se conserva',
    dialogTitle: '¿Eliminar tu cuenta?',
    removedTitle: 'Qué se borra',
    removedText:
      'Tu nombre, correo, contraseña, datos de perfil y número de pago; tus sesiones y códigos; tus favoritos, notificaciones y bloqueos. Tus avisos en oferta se retiran y sus fotos se borran.',
    keptTitle: 'Qué se conserva',
    keptText:
      'A nombre de «Cuenta eliminada» y con el contenido que escribiste o adjuntaste, porque también son el registro de la otra persona: conversaciones y mensajes, acuerdos cerrados, avisos vendidos, comprobantes, reseñas, reportes y solicitudes de soporte. Su plazo de conservación aún está pendiente de aprobación.',
    openDeals: 'Ir a mis conversaciones',
    sendCode: 'Enviar código a mi correo',
    codeHelp: 'Enviamos un código de 6 dígitos a {email}. Vence en 10 minutos.',
    code: 'Código de 6 dígitos',
    codeInvalid: 'Ingresa los 6 dígitos del código.',
    confirm: 'Eliminar definitivamente',
    cancel: 'Cancelar',
    resend: 'Enviar otro código',
    error: 'No se pudo completar. Inténtalo de nuevo.',
    pageEyebrow: 'TU CUENTA',
    pageTitle: 'Eliminar tu cuenta de UPC-X',
    pageSubtitle: 'Cómo pedirlo, qué se borra y qué se conserva.',
    doneTitle: 'Tu cuenta fue eliminada',
    doneText: 'Cerramos tu sesión. Si quieres volver, puedes registrarte otra vez con tu correo.',
    howTitle: 'Cómo eliminarla',
    stepSignIn: 'Inicia sesión en la web o en la app de UPC-X y abre tu perfil.',
    stepDeals:
      'Cancela o completa tus acuerdos abiertos: mientras haya alguno, la cuenta no se puede cerrar.',
    stepConfirm: 'Elige Eliminar mi cuenta y confirma con el código que enviamos a tu correo.',
    goProfile: 'Ir a mi perfil',
    noMailTitle: '¿Ya no tienes acceso a tu correo?',
    noMailText:
      'Pídelo desde Contactar soporte, sin iniciar sesión, e indica el correo de la cuenta. El equipo revisará la solicitud antes de cerrarla.',
  },
  termsGate: {
    banner:
      'Para publicar, contactar, escribir, acordar y reseñar, acepta los términos de uso vigentes.',
    review: 'Revisar términos',
    title: 'Acepta los términos de uso',
    intro:
      'Lee la versión vigente antes de seguir. Mientras no la aceptes puedes leer, cerrar lo que ya tienes abierto, bloquear, reportar, pedir ayuda y eliminar tu cuenta.',
    later: 'Ahora no',
    accept: 'Acepto los términos',
    reload: 'Recargar la página',
    error: 'No se pudo registrar tu aceptación. Inténtalo de nuevo.',
  },
};
const en = {
  safety: {
    action: 'Report or block',
    title: 'Report or block {name}',
    reportTitle: 'Report',
    reportHelp:
      'The report is recorded for review. It applies no automatic penalty and does not notify the reported person. If you fear for your safety, go to campus security or the authorities.',
    reportMessage: 'Report this message',
    aboutMessage: 'The report will include this message as a reference.',
    reason: 'Reason',
    reasons: {
      harassment: 'Harassment',
      threats: 'Threats',
      fraud: 'Fraud or attempted fraud',
      spam: 'Unwanted messages',
      inappropriate: 'Inappropriate content',
      other: 'Another reason',
    },
    detail: 'Details (optional)',
    send: 'Send report',
    received: 'We received your report. Receipt number: {id}.',
    blockTitle: 'Block',
    blockHelp:
      "Neither of you will be able to write, start conversations, or propose or accept agreements, and your listings will leave each other's catalog. The history stays visible and an open agreement can still be cancelled, confirmed or closed. We do not tell {name}.",
    unblockHelp: 'You blocked {name}. You can lift the block whenever you want.',
    block: 'Block {name}',
    unblock: 'Unblock {name}',
    blockedNote: 'You blocked {name}.',
    error: 'This could not be completed. Try again.',
    closed: 'This conversation no longer takes messages. The history is still available.',
    closedByMe:
      'You blocked {name}, so you can no longer write to each other. The history is still available.',
    manageBlock: 'Manage the block',
    blocksHelp:
      'You and these people cannot contact each other. We do not tell them you blocked them.',
    blocksEmpty: 'You have not blocked anyone.',
    blockedOn: 'Since {date}',
    unblockShort: 'Unblock',
  },
  deletion: {
    title: 'Delete my account',
    summary: 'Your account closes and your active listings are withdrawn. This cannot be undone.',
    details: 'What is deleted and what is kept',
    dialogTitle: 'Delete your account?',
    removedTitle: 'What is deleted',
    removedText:
      'Your name, email, password, profile details and payment number; your sessions and codes; your favorites, notifications and blocks. Your active listings are withdrawn and their photos are deleted.',
    keptTitle: 'What is kept',
    keptText:
      "Under the name “Cuenta eliminada” and with the content you wrote or attached, because they are also the other person's record: conversations and messages, closed agreements, sold listings, receipts, reviews, reports and support requests. How long they are kept is still awaiting approval.",
    openDeals: 'Go to my conversations',
    sendCode: 'Send a code to my email',
    codeHelp: 'We sent a 6-digit code to {email}. It expires in 10 minutes.',
    code: '6-digit code',
    codeInvalid: 'Enter the 6 digits of the code.',
    confirm: 'Delete for good',
    cancel: 'Cancel',
    resend: 'Send another code',
    error: 'This could not be completed. Try again.',
    pageEyebrow: 'YOUR ACCOUNT',
    pageTitle: 'Delete your UPC-X account',
    pageSubtitle: 'How to request it, what is deleted and what is kept.',
    doneTitle: 'Your account was deleted',
    doneText:
      'We signed you out. If you want to come back, you can register again with your email.',
    howTitle: 'How to delete it',
    stepSignIn: 'Sign in on the UPC-X website or app and open your profile.',
    stepDeals:
      'Cancel or complete your open agreements: while there is one, the account cannot close.',
    stepConfirm: 'Choose Delete my account and confirm with the code we send to your email.',
    goProfile: 'Go to my profile',
    noMailTitle: 'No longer have access to your email?',
    noMailText:
      'Request it from Contact support, without signing in, and include the account email. The team will review the request before closing it.',
  },
  termsGate: {
    banner: 'To publish, contact, write, agree and review, accept the current terms of use.',
    review: 'Review terms',
    title: 'Accept the terms of use',
    intro:
      'Read the current version before continuing. Until you accept it you can read, close what you already have open, block, report, ask for help and delete your account.',
    later: 'Not now',
    accept: 'I accept the terms',
    reload: 'Reload the page',
    error: 'Your acceptance could not be recorded. Try again.',
  },
};
export function installSafetyMessages() {
  i18n.global.mergeLocaleMessage('es_419', es);
  i18n.global.mergeLocaleMessage('en_US', en);
}
