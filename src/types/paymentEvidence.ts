export type PaymentMethod = 'yape' | 'plin' | 'other';
export type EvidenceStatus = 'sent' | 'received' | 'disputed';
export interface ApiPaymentEvidence {
  id: string;
  conversation_id: string;
  deal_id: string;
  author_id: string;
  image_id: string;
  image_url: string;
  created_at: string;
  method: PaymentMethod | null;
  amount: number | null;
  reference: string | null;
  status: EvidenceStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  note: string | null;
  replaces_id: string | null;
  replaced_by: string | null;
}
export interface PaymentEvidence {
  id: string;
  conversationId: string;
  dealId: string;
  authorId: string;
  createdAt: string;
  method: PaymentMethod | null;
  amount: number | null;
  reference: string | null;
  status: EvidenceStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  note: string | null;
  replacesId: string | null;
  replacedBy: string | null;
}
/** What the payer declares about the transfer; every field is optional. */
export interface EvidenceDetailsDraft {
  method: PaymentMethod | '';
  amount: string;
  reference: string;
}
export type EvidenceDetailErrors = Partial<Record<'amount' | 'reference' | 'note', string>>;
export interface EvidenceUpload {
  dealId: string;
  replacesId?: string;
  method?: PaymentMethod;
  amount?: string;
  reference?: string;
}
