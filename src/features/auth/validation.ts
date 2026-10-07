export function institutionalEmailError(email: string): string {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return 'auth.errors.emailRequired';
  return normalized.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@upc\.edu\.pe$/.test(normalized)
    ? ''
    : 'auth.errors.institutionalEmail';
}

export function passwordError(password: string, creating = false): string {
  if (!password) return 'auth.errors.passwordRequired';
  if (creating && password.length < 12) return 'auth.errors.passwordLength';
  if (new TextEncoder().encode(password).length > 72) return 'auth.errors.passwordBytes';
  return '';
}
