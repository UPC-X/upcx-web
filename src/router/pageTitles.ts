const titles: Record<string, [string, string]> = {
  catalog: ['Inicio', 'Home'],
  saved: ['Guardados', 'Saved'],
  chats: ['Chats', 'Chats'],
  notifications: ['Notificaciones', 'Notifications'],
  publication: ['Publicar', 'Publish'],
  'publication-review': ['Revisar publicación', 'Review listing'],
  listing: ['Detalle del aviso', 'Listing details'],
  'own-listing': ['Mi aviso', 'My listing'],
  'my-listings': ['Mis avisos', 'My listings'],
  profile: ['Perfil', 'Profile'],
  conversation: ['Conversación', 'Conversation'],
  'conversation-deal': ['Acuerdo', 'Agreement'],
  'conversation-evidences': ['Comprobantes', 'Payment evidence'],
  'conversation-closeout': ['Cierre', 'Closeout'],
  login: ['Iniciar sesión', 'Sign in'],
  register: ['Crear cuenta', 'Create account'],
  forgot: ['Recuperar acceso', 'Recover access'],
  reset: ['Restablecer contraseña', 'Reset password'],
  'verification-pending': ['Verificación', 'Verification'],
  help: ['Ayuda', 'Help'],
  terms: ['Términos', 'Terms'],
  support: ['Soporte', 'Support'],
  'account-deletion': ['Eliminar cuenta', 'Delete account'],
  'not-found': ['Página no encontrada', 'Page not found'],
  'session-error': ['Reintentar sesión', 'Retry session'],
};
export function pageTitle(name: string, locale: string, previewTitle?: unknown) {
  const title =
    typeof previewTitle === 'string' ? previewTitle : titles[name]?.[locale === 'en_US' ? 1 : 0];
  return title ? `${title} · UPC-X` : 'UPC-X';
}
