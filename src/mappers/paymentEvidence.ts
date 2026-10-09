import type { ApiPaymentEvidence, PaymentEvidence } from '@/types/paymentEvidence';
export function mapPaymentEvidence(row: ApiPaymentEvidence): PaymentEvidence {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    dealId: row.deal_id,
    authorId: row.author_id,
    createdAt: row.created_at,
  };
}
