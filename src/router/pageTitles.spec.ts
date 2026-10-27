import { describe, expect, it } from 'vitest';
import { pageTitle } from './pageTitles';
describe('page titles', () => {
  it('uses the current language and covers deep conversation routes', () => {
    expect(pageTitle('support', 'en_US')).toBe('Support · UPC-X');
    expect(pageTitle('conversation-deal', 'es_419')).toBe('Acuerdo · UPC-X');
    expect(pageTitle('unknown', 'en_US')).toBe('UPC-X');
  });
});
