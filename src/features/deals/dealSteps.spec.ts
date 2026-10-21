import { describe, expect, it } from 'vitest';
import { closingStep, dealActor } from './dealSteps';
import type { Conversation } from '@/types/chat';
import type { Deal, DealEvent } from '@/types/deal';
const conversation = {
  buyerId: 'buyer',
  sellerId: 'seller',
  buyerName: 'Bruno',
  sellerName: 'Ana',
} as Conversation;
const t = (key: string, named?: Record<string, unknown>) =>
  named ? key + ':' + JSON.stringify(named) : key;
const event = (id: string, type: DealEvent['type'], reason: string | null = null): DealEvent => ({
  id,
  dealId: 'deal',
  actorId: 'buyer',
  type,
  reason,
  createdAt: '2026-10-08T10:00:00Z',
});
describe('agreement steps', () => {
  it('names the student as "you" and the other participant by name', () => {
    expect(dealActor(conversation, 'buyer', 'buyer', t)).toBe('deal.you');
    expect(dealActor(conversation, 'buyer', 'seller', t)).toBe('Ana');
    expect(dealActor(conversation, 'seller', 'buyer', t)).toBe('Bruno');
    expect(dealActor(conversation, 'buyer', 'gone', t)).toBe('deal.unknown:{"id":"gone"}');
  });
  it('names UPC-X for the step the system takes', () => {
    expect(dealActor(conversation, 'buyer', null, t)).toBe('deal.system');
  });
  it('finds the step that closed a deal without a delivery', () => {
    const deal = (events: DealEvent[]) => ({ events }) as Deal;
    expect(closingStep(null)).toBeNull();
    expect(closingStep(deal([event('a', 'proposed'), event('b', 'accepted')]))).toBeNull();
    const steps = [event('a', 'proposed'), event('b', 'cancelled', 'No podré ir')];
    expect(closingStep(deal(steps))?.reason).toBe('No podré ir');
    expect(closingStep(deal([...steps, event('c', 'no_show_reported')]))?.id).toBe('c');
    const expired = { ...event('d', 'expired'), actorId: null };
    expect(closingStep(deal([event('a', 'accepted'), expired]))).toEqual(expired);
    expect(steps.map((step) => step.id)).toEqual(['a', 'b']);
  });
});
