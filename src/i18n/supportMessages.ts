import { i18n } from '@/i18n';

const es = {
  eyebrow: 'Contacto y soporte',
  title: 'Estamos para ayudarte.',
  subtitle:
    'Describe tu consulta sin incluir contraseñas, códigos OTP ni información financiera sensible.',
  formTitle: 'Preparar una consulta',
  name: 'Nombre de contacto (opcional)',
  nameHint: 'Opcional, hasta 80 caracteres.',
  email: 'Correo de respuesta',
  subject: 'Asunto / motivo',
  description: 'Descripción del problema',
  emailHint: 'Hasta 254 caracteres. No es necesario un correo UPC para consultar ayuda.',
  subjectHint: 'De 1 a 120 caracteres, en una sola línea.',
  ticketTitle: 'Enviar una consulta',
  ticketSubject: 'Asunto',
  ticketBody: 'Mensaje',
  ticketSubjectHint: 'De 1 a 100 caracteres, en una sola línea.',
  ticketSend: 'Enviar consulta',
  ticketSending: 'Enviando…',
  ticketReceived: 'Consulta recibida',
  ticketReceivedText: 'Tu número de recepción es {id}. El estado actual es {status}.',
  ticketStatus: { open: 'abierta', reviewing: 'en revisión', closed: 'cerrada' },
  ticketError: 'No se pudo registrar la consulta. Vuelve a intentar.',
  descriptionHint:
    'De 1 a 2000 caracteres. Incluye el contexto o la referencia del aviso si la tienes.',
  privacy: 'Consulta el borrador informativo de privacidad',
  noStorage:
    'Los datos se usan solo para preparar el correo en esta vista y se descartan al salir o recargar. No se registra una solicitud en UPC-X.',
  prepare: 'Preparar correo',
  back: 'Volver a Ayuda',
  validationTitle: 'Hay campos por revisar',
  validationText:
    'Revisa los campos indicados. Tu texto se conserva mientras permanezcas en esta vista.',
  adviceTitle: 'Una consulta clara ayuda a orientarte.',
  adviceText:
    'Incluye el contexto y la referencia de tu consulta, si la tienes. El correo del proyecto está sujeto a confirmación por el equipo.',
  safetyTitle: 'Protege tu información',
  safetyText:
    'No incluyas contraseñas, PIN, códigos OTP, datos financieros sensibles ni documentos de identidad.',
  faq: 'Preguntas frecuentes',
  preparedTitle: 'Correo preparado. Envíalo desde tu aplicación de correo.',
  preparedText:
    'Revisa el destinatario, asunto y mensaje. Abrir la aplicación no confirma envío ni recepción; debes revisar y enviar allí. UPC-X no genera tickets ni garantiza atención o tiempos de respuesta.',
  open: 'Abrir aplicación de correo',
  edit: 'Editar consulta',
  copy: 'Copiar mensaje',
  copying: 'Copiando…',
  copied: 'Mensaje copiado. Pégalo y envíalo desde tu aplicación de correo.',
  manual:
    'No se pudo copiar automáticamente. Selecciona el mensaje y usa la opción Copiar de tu dispositivo o Ctrl+C / Cmd+C.',
  select: 'Seleccionar mensaje',
  preview: 'Correo preparado para revisión',
  to: 'Para',
  mailSubject: 'Asunto',
  mailName: 'Nombre de contacto',
  replyEmail: 'Correo de respuesta',
  mailDescription: 'Descripción',
  alternative:
    'Si no se abre una aplicación de correo o el mensaje aparece incompleto, copia el texto de revisión. La web no puede comprobar el funcionamiento de una aplicación externa.',
  errors: {
    required: 'Completa este campo.',
    nameLength: 'Usa hasta 80 caracteres.',
    emailLength: 'Usa hasta 254 caracteres.',
    subjectLength: 'Usa hasta 120 caracteres.',
    ticketSubjectLength: 'Usa hasta 100 caracteres.',
    descriptionLength: 'Usa hasta 2000 caracteres.',
    singleLine: 'Usa una sola línea sin caracteres de control.',
    emailFormat: "Escribe un correo válido, por ejemplo nombre{'@'}ejemplo.com.",
  },
};
const en = {
  eyebrow: 'Contact and support',
  title: 'We are here to help.',
  subtitle:
    'Describe your question without passwords, OTP codes or sensitive financial information.',
  formTitle: 'Prepare a question',
  name: 'Contact name (optional)',
  nameHint: 'Optional, up to 80 characters.',
  email: 'Reply email',
  subject: 'Subject / reason',
  description: 'Problem description',
  emailHint: 'Up to 254 characters. A UPC email is not required to ask for help.',
  subjectHint: '1–120 characters on a single line.',
  ticketTitle: 'Send a question',
  ticketSubject: 'Subject',
  ticketBody: 'Message',
  ticketSubjectHint: '1–100 characters on a single line.',
  ticketSend: 'Send question',
  ticketSending: 'Sending…',
  ticketReceived: 'Question received',
  ticketReceivedText: 'Your receipt number is {id}. The current status is {status}.',
  ticketStatus: { open: 'open', reviewing: 'in review', closed: 'closed' },
  ticketError: 'The question could not be registered. Try again.',
  descriptionHint: '1–2000 characters. Include the context or listing reference if you have it.',
  privacy: 'Read the informational privacy draft',
  noStorage:
    'These details are only used to prepare email in this view and are discarded when you leave or reload. No request is registered in UPC-X.',
  prepare: 'Prepare email',
  back: 'Back to Help',
  validationTitle: 'Some fields need attention',
  validationText: 'Check the indicated fields. Your text is kept while you stay in this view.',
  adviceTitle: 'A clear question helps us understand.',
  adviceText:
    'Include the context and reference of your question, if available. The project email is subject to confirmation by the team.',
  safetyTitle: 'Protect your information',
  safetyText:
    'Do not include passwords, PINs, OTP codes, sensitive financial details or identity documents.',
  faq: 'Frequently asked questions',
  preparedTitle: 'Email prepared. Send it from your email app.',
  preparedText:
    'Review the recipient, subject and message. Opening the app does not confirm sending or receipt; you must review and send it there. UPC-X does not create tickets or guarantee service or response times.',
  open: 'Open email app',
  edit: 'Edit question',
  copy: 'Copy message',
  copying: 'Copying…',
  copied: 'Message copied. Paste it and send it from your email app.',
  manual:
    'Automatic copying failed. Select the message and use your device’s Copy option or Ctrl+C / Cmd+C.',
  select: 'Select message',
  preview: 'Prepared email for review',
  to: 'To',
  mailSubject: 'Subject',
  mailName: 'Contact name',
  replyEmail: 'Reply email',
  mailDescription: 'Description',
  alternative:
    'If no email app opens or the message appears incomplete, copy the review text. The web page cannot check how an external app works.',
  errors: {
    required: 'Complete this field.',
    nameLength: 'Use up to 80 characters.',
    emailLength: 'Use up to 254 characters.',
    subjectLength: 'Use up to 120 characters.',
    ticketSubjectLength: 'Use up to 100 characters.',
    descriptionLength: 'Use up to 2000 characters.',
    singleLine: 'Use a single line without control characters.',
    emailFormat: "Enter a valid email, such as name{'@'}example.com.",
  },
};
export function installSupportMessages() {
  i18n.global.mergeLocaleMessage('es_419', { support: es });
  i18n.global.mergeLocaleMessage('en_US', { support: en });
}
