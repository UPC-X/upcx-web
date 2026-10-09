import { describe, expect, it } from 'vitest';
import { validateDeal, dealInput, meetingDate } from './validation';
const valid = () => ({
  price: '12.50',
  campus: 'Villa',
  meetingPoint: ' Biblioteca ',
  date: '2099-12-01',
  time: '15:30',
});
describe('meeting proposal validation', () => {
  it('serializes only OpenAPI fields and converts local time to an offset-aware instant', () => {
    expect(validateDeal(valid(), 'Villa')).toEqual({});
    expect(dealInput(valid())).toEqual({
      price: 12.5,
      campus: 'Villa',
      meetingPoint: 'Biblioteca',
      meetingAt: new Date('2099-12-01T15:30').toISOString(),
    });
  });
  it.each(['', '0', '-1', '100000000', '12.001', 'NaN', '1e2'])(
    'rejects invalid price %s',
    (price) => {
      expect(validateDeal({ ...valid(), price }, 'Villa').price).toBe('priceError');
    },
  );
  it('supports decimal comma and both price boundaries', () => {
    for (const price of ['0.01', '99999999.99', '12,50'])
      expect(validateDeal({ ...valid(), price }, 'Villa').price).toBeUndefined();
  });
  it('requires a supported campus matching the listing', () => {
    expect(validateDeal({ ...valid(), campus: 'Unknown' }, 'Villa').campus).toBe('campusError');
    expect(validateDeal({ ...valid(), campus: 'Monterrico' }, 'Villa').campus).toBe(
      'campusMismatch',
    );
  });
  it.each(['   ', 'x'.repeat(201)])('rejects empty or overlong meeting points', (meetingPoint) => {
    expect(validateDeal({ ...valid(), meetingPoint }, 'Villa').meetingPoint).toBe('pointError');
  });
  it('rejects past, exact-now and missing date/time values', () => {
    const draft = valid(),
      at = meetingDate(draft)!.getTime();
    expect(validateDeal(draft, 'Villa', at).meetingAt).toBe('futureError');
    expect(validateDeal(draft, 'Villa', at + 1).meetingAt).toBe('futureError');
    expect(validateDeal({ ...draft, time: '' }, 'Villa').meetingAt).toBe('futureError');
  });
  it('rejects normalized invalid calendar dates and hours', () => {
    expect(meetingDate({ ...valid(), date: '2099-02-30' })).toBeNull();
    expect(meetingDate({ ...valid(), time: '24:00' })).toBeNull();
  });
});
