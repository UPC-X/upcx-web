import { i18n } from '@/i18n';

export const SUPPORT_EMAIL = 'u201821684@upc.edu.pe';
export const PROJECT_TERMS_URL = 'https://upc-x.github.io/Landing-Page/terminos.html';

const es = {
  navigation: 'Información pública de UPC-X',
  resources: 'Ayuda y recursos',
  help: 'Ayuda',
  helpName: 'Centro de ayuda',
  terms: 'Términos y privacidad',
  support: 'Contactar soporte',
  accountDeletion: 'Eliminar cuenta',
  helpTitle: '¿En qué podemos ayudarte?',
  helpSubtitle: 'Respuestas claras para comprar y vender dentro de tu comunidad.',
  faqTitle: 'Preguntas frecuentes',
  faq: {
    payments: {
      question: '¿UPC-X procesa los pagos?',
      answer:
        'No. El pago se realiza fuera de UPC-X mediante el canal que acuerden. La plataforma no procesa, verifica ni garantiza pagos. Una evidencia compartida no acredita por sí sola una transferencia.',
    },
    meetings: {
      question: '¿Dónde coordinamos la entrega?',
      answer:
        'En un punto concurrido del campus del aviso, como la biblioteca, cafetería o rotonda. Confirmen sede, lugar, fecha y hora en la conversación. Una persona propone el encuentro y la otra lo acepta; al quedar acordado, el aviso se reserva. Solo confirmen la entrega cuando la hayan realizado o recibido.',
    },
    identity: {
      question: '¿Quién puede usar UPC-X y qué significa correo UPC verificado?',
      answer:
        "La plataforma está destinada exclusivamente a estudiantes UPC. Para acceder al marketplace debes registrar y verificar tu correo {'@'}upc.edu.pe mediante un código. La verificación comprueba acceso a ese correo; no certifica la identidad civil ni garantiza la conducta de otra persona. La ayuda y este resumen de términos se pueden consultar sin sesión.",
    },
    reviews: {
      question: '¿Cuándo puedo dejar una reseña y cómo me ayuda la reputación?',
      answer:
        'Después de que ambos participantes confirmen la entrega y el acuerdo quede completado, cada uno puede dejar una reseña de 1 a 5 estrellas con comentario. El perfil muestra el promedio y las reseñas recibidas. Son experiencias compartidas por estudiantes, no una garantía de seguridad; revisa el aviso y conversa antes de coordinar.',
    },
    problems: {
      question: '¿Cómo consulto un problema o pido ayuda?',
      answer:
        'Contactar soporte registra una consulta privada y muestra su número de recepción, también sin cuenta. Con sesión puedes consultar el estado de tus propias solicitudes. Puedes reportar avisos, señalar discrepancias en comprobantes o declarar inasistencias según el estado del acuerdo. Recibir un ticket no garantiza resolución ni tiempo de respuesta.',
    },
    publishing: {
      question: '¿Cómo publico y administro mis avisos?',
      answer:
        'Inicia sesión, elige Publicar aviso y completa título, descripción, precio, campus, categoría, condición y foto. Revisa la previsualización antes de publicar. Desde Perfil → Mis publicaciones puedes abrir tus avisos disponibles, reservados, vendidos o retirados. Los avisos reservados o vendidos no pueden editarse ni retirarse; cancela acuerdos activos cuando corresponda antes de cambiar un aviso disponible.',
    },
    searching: {
      question: '¿Cómo busco un aviso y contacto a quien lo publica?',
      answer:
        'En Inicio busca por texto y filtra por campus o categoría. Abre el detalle para revisar precio, estado y descripción. Puedes guardar un aviso y consultarlo en Guardados. Contactar abre o recupera la conversación con quien publica cuando el aviso está disponible y no es tuyo.',
    },
    safety: {
      question: '¿Cómo bloqueo o reporto a una persona?',
      answer:
        'En una conversación elige Reportar o bloquear, o marca un mensaje recibido. También puedes hacerlo desde el perfil de quien publica un aviso. Un bloqueo cierra el contacto en ambos sentidos y no se avisa a la otra persona; lo levantas desde Perfil → Personas bloqueadas. Un reporte queda registrado para su revisión y no aplica una sanción automática.',
    },
    deletion: {
      question: '¿Cómo elimino mi cuenta?',
      answer:
        'Desde Perfil → Datos y preferencias → Eliminar mi cuenta, con un código enviado a tu correo. Antes debes cancelar o completar tus acuerdos abiertos. La página Eliminar cuenta explica qué se borra y qué se conserva, y qué hacer si ya no tienes acceso a tu correo.',
    },
    evidence: {
      question: '¿Cómo comparto una evidencia de pago y quién puede verla?',
      answer:
        'Desde una conversación con un acuerdo aceptado y el aviso reservado para ese acuerdo, abre Evidencias. Puedes adjuntar JPEG o PNG de hasta 5 MB y 20 megapíxeles, revisar la imagen y confirmar. Ambos participantes pueden consultarla, incluso después de cancelar o completar el acuerdo. Adjuntar una imagen no confirma un pago. No compartas contraseñas, PIN ni documentos de identidad.',
    },
  },
  supportTitle: '¿Necesitas más ayuda?',
  supportText:
    'El proyecto publica este correo de contacto en su landing. Puedes preparar tu consulta en tu aplicación de correo.',
  openEmail: 'Abrir correo',
  emailHelp:
    'Este enlace abre una aplicación externa. Debes enviar el correo allí; esta página no envía solicitudes, genera referencias ni confirma recepción o tiempos de respuesta.',
  termsTitle: 'Las reglas de nuestra comunidad.',
  termsSubtitle:
    'Consulta pública del funcionamiento de UPC-X y del contenido pendiente de aprobación.',
  draftTitle: 'Borrador informativo pendiente de aprobación',
  draftText:
    'Este resumen describe funciones comprobadas de la versión actual y recomendaciones del diseño. No se ha confirmado una política legal definitiva aprobada para esta aplicación. No es una nueva aceptación de términos ni registra consentimiento en el servidor.',
  contents: 'Contenido del resumen',
  communityTitle: 'Un espacio para estudiantes UPC',
  communityText:
    "UPC-X es un proyecto académico de RichStudent, destinado a estudiantes UPC; no es un servicio oficial de la universidad. El acceso al marketplace requiere verificar un correo {'@'}upc.edu.pe. La ayuda y este resumen son públicos.",
  responsibilityText:
    'Describe con honestidad lo que publicas, su estado, precio y fotos. Comprador y vendedor coordinan directamente lo que intercambian y el pago. Trata a la otra persona con respeto y basa las reseñas en la experiencia real.',
  paymentsTitle: 'Pagos y encuentros',
  paymentsText:
    'UPC-X facilita el contacto y conserva las evidencias que los participantes comparten. No procesa, certifica ni garantiza transferencias. Verifica por tu cuenta el producto y el destinatario del pago; una imagen adjunta no significa “Pago confirmado”.',
  meetingsText:
    'Coordinen un punto concurrido del campus del aviso y acuerden precio, fecha y hora en la conversación. El aviso se reserva al aceptarse el acuerdo y pasa a vendido cuando ambos confirman la entrega. Un acuerdo cancelado o completado no permite nuevas evidencias; las ya compartidas siguen disponibles para sus participantes.',
  privacyTitle: 'Privacidad y datos compartidos',
  privacyText:
    'La versión actual usa nombre, correo institucional y credenciales para registro y autenticación; guarda avisos y fotografías, favoritos, mensajes, acuerdos, evidencias de pago, reseñas, reportes y solicitudes privadas de soporte. Las consultas sin cuenta guardan el correo de respuesta, asunto y mensaje. La sesión web se mantiene mediante una cookie HttpOnly; el idioma se recuerda localmente en este navegador.',
  visibilityText:
    'Los avisos, el nombre de quien publica y la reputación se consultan desde el marketplace con sesión. El API limita las conversaciones, sus acuerdos y las imágenes de evidencia a sus participantes. Las fotografías de avisos tienen un endpoint público: evita incluir información sensible. No envíes claves, PIN ni documentos de identidad en mensajes o imágenes.',
  pendingTitle: 'Contenido legal pendiente de validación',
  pendingText:
    'Faltan aprobación y definición de la política definitiva: responsable del tratamiento, bases y alcance del uso de datos, conservación y eliminación, destinatarios y canales para ejercer derechos. No se establecen aquí plazos de conservación, garantías ni compromisos adicionales. Puedes editar tu perfil, configurar un número de cobro privado y eliminar tu cuenta con un código enviado a tu correo.',
  consultationTitle: 'Consulta y soporte',
  consultationText:
    'Contactar soporte registra consultas con un número de recepción. La cuenta permite consultar únicamente sus propias solicitudes y estados; las consultas sin cuenta no aparecen en ese historial. Los reportes y tickets se revisan por el equipo autorizado. Registrar una consulta no garantiza resolución ni un plazo de respuesta. El correo externo sigue disponible como alternativa.',
  referenceText:
    'El reporte enlaza un documento publicado en la landing. Se incluye como referencia del proyecto: contiene funciones y afirmaciones que deben revisarse frente a esta versión antes de adoptar una política definitiva.',
  referenceLink: 'Consultar el documento de referencia de la landing',
  backHelp: 'Ir al centro de ayuda',
};

const en = {
  navigation: 'UPC-X public information',
  resources: 'Help and resources',
  help: 'Help',
  helpName: 'Help center',
  terms: 'Terms and privacy',
  support: 'Contact support',
  accountDeletion: 'Delete account',
  helpTitle: 'How can we help you?',
  helpSubtitle: 'Clear answers for buying and selling within your community.',
  faqTitle: 'Frequently asked questions',
  faq: {
    payments: {
      question: 'Does UPC-X process payments?',
      answer:
        'No. Payment takes place outside UPC-X through the channel you agree on. The platform does not process, verify or guarantee payments. A shared image does not prove a transfer on its own.',
    },
    meetings: {
      question: 'Where do we arrange the hand-off?',
      answer:
        'In a busy area of the campus on the listing, such as the library, cafeteria or courtyard. Confirm the campus, meeting point, date and time in the conversation. One person proposes the meeting and the other accepts it; once agreed, the listing is reserved. Only confirm delivery after you have handed over or received the item.',
    },
    identity: {
      question: 'Who can use UPC-X and what does verified UPC email mean?',
      answer:
        "The platform is exclusively for UPC students. To access the marketplace, register and verify your {'@'}upc.edu.pe email with a code. Verification confirms access to that email; it does not certify civil identity or guarantee anyone’s conduct. Help and this terms summary are available without signing in.",
    },
    reviews: {
      question: 'When can I leave a review and how does reputation help?',
      answer:
        'After both participants confirm delivery and the agreement is completed, each can leave a 1–5 star review with a comment. Profiles display the average rating and received reviews. These are experiences shared by students, not a safety guarantee; check the listing and talk before arranging a meeting.',
    },
    problems: {
      question: 'How can I ask about a problem or request help?',
      answer:
        'Contact support records a private question and shows its receipt number, including without an account. Signed-in students can track their own requests. You can report listings, flag receipt discrepancies or declare a missed meeting depending on the agreement state. A ticket does not guarantee resolution or a response time.',
    },
    publishing: {
      question: 'How do I publish and manage listings?',
      answer:
        'Sign in, choose Post listing, and provide a title, description, price, campus, category, condition and photo. Check the preview before publishing. From Profile → My listings, open your available, reserved, sold or withdrawn listings. Reserved or sold listings cannot be edited or withdrawn; cancel active agreements where appropriate before changing an available listing.',
    },
    searching: {
      question: 'How do I find a listing and contact its author?',
      answer:
        'On Home, search by text and filter by campus or category. Open the details to check the price, status and description. You can save a listing and find it in Saved. Contact opens or retrieves the conversation with the author when the listing is available and does not belong to you.',
    },
    safety: {
      question: 'How do I block or report someone?',
      answer:
        'In a conversation choose Report or block, or flag a message you received. You can also do it from the profile of the person who published a listing. A block ends the contact both ways and the other person is not told; you lift it from Profile → Blocked people. A report is recorded for review and applies no automatic penalty.',
    },
    deletion: {
      question: 'How do I delete my account?',
      answer:
        'From Profile → Details and preferences → Delete my account, with a code sent to your email. First cancel or complete your open agreements. The Delete account page explains what is deleted and what is kept, and what to do if you no longer have access to your email.',
    },
    evidence: {
      question: 'How do I share payment evidence and who can see it?',
      answer:
        'From a conversation with an accepted agreement and the listing reserved for that agreement, open Evidence. Attach a JPEG or PNG of up to 5 MB and 20 megapixels, preview it and confirm. Both participants can view it, including after the agreement is cancelled or completed. Attaching an image does not confirm payment. Do not share passwords, PINs or identity documents.',
    },
  },
  supportTitle: 'Need more help?',
  supportText:
    'The project publishes this contact email on its landing page. You can prepare your question in your email app.',
  openEmail: 'Open email app',
  emailHelp:
    'This link opens an external app. You must send the email there; this page does not send requests, create reference numbers or confirm receipt or response times.',
  termsTitle: 'The rules of our community.',
  termsSubtitle: 'Public information about UPC-X and content awaiting approval.',
  draftTitle: 'Informational draft awaiting approval',
  draftText:
    'This summary describes verified features of the current version and recommendations from the design. A final approved legal policy for this application has not been confirmed. This is not a new acceptance of terms and does not record consent on the server.',
  contents: 'Summary contents',
  communityTitle: 'A space for UPC students',
  communityText:
    "UPC-X is an academic project by RichStudent for UPC students; it is not an official university service. Marketplace access requires verifying an {'@'}upc.edu.pe email. Help and this summary are public.",
  responsibilityText:
    'Describe what you offer, its condition, price and photos honestly. Buyer and seller directly arrange what they exchange and the payment. Treat the other person respectfully and base reviews on the real experience.',
  paymentsTitle: 'Payments and meetings',
  paymentsText:
    'UPC-X enables contact and stores the evidence participants share. It does not process, certify or guarantee transfers. Check the item and payment recipient yourself; an attached image does not mean “Payment confirmed”.',
  meetingsText:
    'Arrange a busy meeting point on the campus of the listing and agree on the price, date and time in the conversation. The listing is reserved when the agreement is accepted and becomes sold when both confirm delivery. Cancelled or completed agreements do not allow new evidence; previously shared evidence remains available to the participants.',
  privacyTitle: 'Privacy and shared data',
  privacyText:
    'The current version uses name, university email and credentials for registration and authentication; it stores listings and photos, favorites, messages, agreements, payment evidence, reviews, reports and private support requests. Guest requests store a reply email, subject and message. The web session uses an HttpOnly cookie; language is remembered locally in this browser.',
  visibilityText:
    'Listings, author names and reputation are available from the marketplace after signing in. The API restricts conversations, their agreements and payment evidence images to participants. Listing photos have a public endpoint: avoid sensitive information. Do not send passwords, PINs or identity documents in messages or images.',
  pendingTitle: 'Legal content pending validation',
  pendingText:
    'The final policy still needs approval and definition: the data controller, grounds and scope of data use, retention and deletion, recipients, and channels for exercising rights. This summary does not set retention periods, guarantees or additional commitments. You can edit your profile, set a private payment phone number and delete your account with a code sent to your email.',
  consultationTitle: 'Questions and support',
  consultationText:
    'Contact support records questions with a receipt number. An account can view only its own requests and statuses; guest requests are not added to that history. The authorised team reviews reports and tickets. Registering a question does not guarantee resolution or a response time. External email remains available as an alternative.',
  referenceText:
    'The report links to a document published on the landing page. It is included as a project reference: its features and statements must be checked against this version before adopting a final policy.',
  referenceLink: 'Read the reference document on the landing page',
  backHelp: 'Go to the help center',
};

export function installHelpTermsMessages() {
  i18n.global.mergeLocaleMessage('es_419', { information: es });
  i18n.global.mergeLocaleMessage('en_US', { information: en });
}
