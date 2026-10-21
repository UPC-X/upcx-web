import type { ApiPaymentEvidence, PaymentEvidence } from '@/types/paymentEvidence';
export function mapPaymentEvidence(row: ApiPaymentEvidence): PaymentEvidence {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    dealId: row.deal_id,
    authorId: row.author_id,
    createdAt: row.created_at,
    method: row.method,
    amount: row.amount == null ? null : Number(row.amount),
    reference: row.reference,
    status: row.status,
    reviewedBy: row.reviewed_by,
    reviewedAt: row.reviewed_at,
    note: row.note,
    replacesId: row.replaces_id,
    replacedBy: row.replaced_by,
  };
}
