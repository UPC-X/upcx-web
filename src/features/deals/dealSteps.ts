import type { Conversation } from '@/types/chat';
import type { Deal } from '@/types/deal';
type Translate = (key: string, named?: Record<string, unknown>) => string;
/** Who took a step: "you" for the student, otherwise the participant's name. */
export function dealActor(conversation: Conversation, studentId: string, id: string, t: Translate) {
  if (id === studentId) return t('deal.you');
  if (id === conversation.buyerId) return conversation.buyerName;
  if (id === conversation.sellerId) return conversation.sellerName;
  return t('deal.unknown', { id });
}
/** The step that closed a deal without a delivery, if it was recorded. */
export function closingStep(deal: Deal | null) {
  return (
    [...(deal?.events ?? [])]
      .reverse()
      .find((event) => event.type === 'cancelled' || event.type === 'no_show_reported') ?? null
  );
}
