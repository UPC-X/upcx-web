import type { Conversation } from '@/types/chat';
import type { Deal } from '@/types/deal';
type Translate = (key: string, named?: Record<string, unknown>) => string;
/** Who took a step: "you" for the student, the participant's name, or UPC-X for a step the system took. */
export function dealActor(
  conversation: Conversation,
  studentId: string,
  id: string | null,
  t: Translate,
) {
  if (id === null) return t('deal.system');
  if (id === studentId) return t('deal.you');
  if (id === conversation.buyerId) return conversation.buyerName;
  if (id === conversation.sellerId) return conversation.sellerName;
  return t('deal.unknown', { id });
}
const closingTypes = ['cancelled', 'no_show_reported', 'expired'];
/** The step that closed a deal without a delivery, if it was recorded. */
export function closingStep(deal: Deal | null) {
  return (
    [...(deal?.events ?? [])].reverse().find((event) => closingTypes.includes(event.type)) ?? null
  );
}
