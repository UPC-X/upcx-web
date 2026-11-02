import { describe, expect, it } from 'vitest';
import { i18n } from '@/i18n';
import { apiErrorKey, installApiErrorMessages } from './apiErrorMessages';
import { installCloseoutMessages } from './closeoutMessages';
import { installDealMessages } from './dealMessages';
import { installPaymentEvidenceMessages } from './paymentEvidenceMessages';
import { installSafetyMessages } from './safetyMessages';
installApiErrorMessages();
installSafetyMessages();
installDealMessages();
installCloseoutMessages();
installPaymentEvidenceMessages();
/** Every leaf key of a message tree, as dotted paths. */
function keys(tree: unknown, prefix = ''): string[] {
  if (typeof tree !== 'object' || tree === null) return [prefix];
  return Object.entries(tree).flatMap(([key, value]) =>
    keys(value, prefix ? prefix + '.' + key : key),
  );
}
const messages = (locale: 'es_419' | 'en_US') =>
  i18n.global.getLocaleMessage(locale) as Record<string, unknown>;
describe('transaction messages', () => {
  it.each(['api', 'deal', 'closeout', 'evidence', 'safety', 'deletion', 'termsGate'])(
    'has the same %s texts in Spanish and English',
    (namespace) => {
      const es = keys(messages('es_419')[namespace]).sort();
      expect(es.length).toBeGreaterThan(0);
      expect(keys(messages('en_US')[namespace]).sort()).toEqual(es);
    },
  );
  it('uses the text of a known API code and the fallback for anything else', () => {
    expect(apiErrorKey('deal.terms_changed', 'deal.error')).toBe('api.deal.terms_changed');
    expect(apiErrorKey('evidence.reservation_lost', 'evidence.error')).toBe(
      'api.evidence.reservation_lost',
    );
    for (const code of ['deal.unheard_of', 'deal', '', null, undefined])
      expect(apiErrorKey(code, 'deal.error')).toBe('deal.error');
  });
});
