import { describe, expect, it } from 'vitest';
import {
  buildSupportMail,
  SUPPORT_LIMITS,
  validateSupportDraft,
  type SupportDraft,
} from './supportContact';

const valid: SupportDraft = {
  name: '',
  email: 'persona@example.com',
  subject: 'Consulta',
  description: 'Contexto ficticio.',
};
const labels = {
  to: 'Para',
  subject: 'Asunto',
  name: 'Nombre',
  replyEmail: 'Correo',
  description: 'Descripción',
};

describe('external support mail', () => {
  it('requires reply email, subject and description, but permits an optional name and a non-UPC email', () => {
    expect(validateSupportDraft(valid)).toEqual({});
    expect(validateSupportDraft({ name: '', email: ' ', subject: '', description: '\n' })).toEqual({
      email: 'support.errors.required',
      subject: 'support.errors.required',
      description: 'support.errors.required',
    });
  });
  it.each(['not-an-email', 'a@', 'a b@example.com', 'a..b@example.com', 'a@example..com'])(
    'rejects malformed reply email %s',
    (email) => {
      expect(validateSupportDraft({ ...valid, email }).email).toBe('support.errors.emailFormat');
    },
  );
  it.each(['name', 'email', 'subject', 'description'] as const)(
    'enforces the %s size boundary without silently truncating',
    (field) => {
      const atLimit =
        field === 'email' ? 'a'.repeat(242) + '@example.com' : 'a'.repeat(SUPPORT_LIMITS[field]);
      expect(validateSupportDraft({ ...valid, [field]: atLimit })).toEqual({});
      expect(validateSupportDraft({ ...valid, [field]: atLimit + ' ' })[field]).toBe(
        'support.errors.' + field + 'Length',
      );
    },
  );
  it('rejects header control characters but accepts description line breaks', () => {
    expect(
      validateSupportDraft({
        ...valid,
        name: 'Name\nBcc: bad@example.com',
        email: 'persona@example.com\r',
        subject: 'Hello\u0000',
      }),
    ).toEqual({
      name: 'support.errors.singleLine',
      email: 'support.errors.singleLine',
      subject: 'support.errors.singleLine',
    });
    expect(validateSupportDraft({ ...valid, description: 'First line\nSecond line' })).toEqual({});
  });
  it('encodes Unicode and URL separators as data without adding mail headers', () => {
    const mail = buildSupportMail(
      {
        ...valid,
        name: ' Lucía ',
        subject: ' ¿Consulta & #? ',
        description: 'Primera línea\n&bcc=otra@example.com\nÚltima línea',
      },
      labels,
    );
    const url = new URL(mail.url);
    expect(url.protocol).toBe('mailto:');
    expect(url.pathname).toBe('u201821684@upc.edu.pe');
    expect([...url.searchParams.keys()]).toEqual(['subject', 'body']);
    expect(url.searchParams.get('subject')).toBe('[UPC-X] ¿Consulta & #?');
    expect(url.searchParams.get('body')).toBe(mail.body);
    expect(mail.body).toContain('Nombre: Lucía\r\nCorreo: persona@example.com');
    expect(mail.text).toContain('Para: u201821684@upc.edu.pe\r\nAsunto: [UPC-X]');
  });
  it('omits an empty optional name and trims surrounding whitespace in the prepared message', () => {
    const mail = buildSupportMail(
      { ...valid, name: ' ', email: ' persona@example.com ', description: ' Contexto. ' },
      labels,
    );
    expect(mail.body).toBe('Correo: persona@example.com\r\n\r\nDescripción:\r\nContexto.');
  });
});
