import { describe, expect, it } from 'vitest';
import { validateDeal, dealInput, meetingDate, validateCancellation } from './validation';
const valid = () => ({
  price: '12.50',
  campus: 'Villa',
  withMeeting: true,
  meetingPoint: ' Biblioteca ',
  date: '2099-12-01',
  time: '15:30',
});
describe('meeting proposal validation', () => {
  it('closes a deal on its price alone and leaves place and time out of it', () => {
    const draft = { ...valid(), withMeeting: false, meetingPoint: '', date: '', time: '' };
    expect(validateDeal(draft, 'Villa')).toEqual({});
    expect(dealInput(draft)).toEqual({ price: 12.5, campus: 'Villa' });
    // A past time kept in the form does not matter once the meeting is off.
    expect(
      validateDeal({ ...valid(), withMeeting: false }, 'Villa', Date.parse('2100-01-01')),
    ).toEqual({});
  });
  it('serializes only OpenAPI fields and converts local time to an offset-aware instant', () => {
    expect(validateDeal(valid(), 'Villa')).toEqual({});
    expect(dealInput(valid())).toEqual({
      price: 12.5,
      campus: 'Villa',
      meetingPoint: 'Biblioteca',
      meetingAt: new Date('2099-12-01T15:30').toISOString(),
    });
  });
  it.each(['', '-1', '100000000', '12.001', 'NaN', '1e2', '0x10', '.5'])(
    'rejects invalid price %s',
    (price) => {
      expect(validateDeal({ ...valid(), price }, 'Villa').price).toBe('priceError');
    },
  );
  it('supports decimal comma, a free item and both price boundaries', () => {
    for (const price of ['0', '0.00', '0.01', '99999999.99', '12,50'])
      expect(validateDeal({ ...valid(), price }, 'Villa').price).toBeUndefined();
    expect(dealInput({ ...valid(), price: '0' }).price).toBe(0);
  });
  it('takes an optional cancellation reason of up to 300 characters', () => {
    for (const reason of ['', '   ', 'x'.repeat(300), ' ' + 'x'.repeat(300) + ' '])
      expect(validateCancellation(reason)).toEqual({});
    expect(validateCancellation('x'.repeat(301))).toEqual({ reason: 'reasonError' });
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
