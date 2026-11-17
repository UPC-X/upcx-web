import { describe, expect, it } from 'vitest';
import { mentionsPhone } from './phoneMention';

describe('mentionsPhone', () => {
  it('finds a mobile number written whole or in groups', () => {
    for (const text of [
      '987654321',
      'Escríbeme al 987 654 321 y lo vemos.',
      'Mi número: 987-654-321.',
      '+51 987.654.321',
    ])
      expect(mentionsPhone(text), text).toBe(true);
  });

  it('leaves prices, hours, codes and longer figures alone', () => {
    for (const text of [
      'Te doy S/ 20 por el libro.',
      'Nos vemos a las 9',
      '912345',
      '9876543210',
      'Pedido 19876543210',
      '',
    ])
      expect(mentionsPhone(text), text).toBe(false);
  });
});
