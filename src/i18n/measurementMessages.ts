import { i18n } from '@/i18n';

// Kept under src/i18n so the build precompiles it; the production runtime cannot compile messages.
const es = {
  title: 'Mejorar UPC-X con tu uso',
  explain:
    'Si participas, UPC-X registra acciones como buscar, ver un aviso, guardarlo, escribir, acordar o cerrar una entrega, para saber qué partes del producto funcionan. Nunca registra el texto de tus búsquedas o mensajes, tus fotos, tu correo, tu nombre ni tu teléfono. Los datos se guardan con una clave seudónima, no anónima, y se borran 30 días después de cerrar el análisis.',
  status: 'Estado: {state}',
  on: 'participas',
  off: 'no participas',
  join: 'Participar',
  leave: 'Dejar de participar',
  leaveHelp:
    'Al dejar de participar no se registra nada más y se olvida tu clave; tu cuenta y tus conversaciones siguen igual.',
  error: 'No se pudo guardar tu decisión. Intenta nuevamente.',
};
const en = {
  title: 'Help improve UPC-X with your use',
  explain:
    'If you take part, UPC-X records actions such as searching, viewing a listing, saving it, writing, agreeing or closing a handover, to learn which parts of the product work. It never records the text of your searches or messages, your photos, your email, your name or your phone. Data is stored under a pseudonymous key, not an anonymous one, and deleted 30 days after the analysis closes.',
  status: 'Status: {state}',
  on: 'taking part',
  off: 'not taking part',
  join: 'Take part',
  leave: 'Stop taking part',
  leaveHelp:
    'When you stop, nothing else is recorded and your key is forgotten; your account and conversations stay the same.',
  error: 'Your decision could not be saved. Try again.',
};
export function installMeasurementMessages() {
  i18n.global.mergeLocaleMessage('es_419', { measurement: es });
  i18n.global.mergeLocaleMessage('en_US', { measurement: en });
}
