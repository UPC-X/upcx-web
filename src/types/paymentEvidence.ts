export interface ApiPaymentEvidence {
  id: string;
  conversation_id: string;
  deal_id: string;
  author_id: string;
  image_id: string;
  image_url: string;
  created_at: string;
}
export interface PaymentEvidence {
  id: string;
  conversationId: string;
  dealId: string;
  authorId: string;
  createdAt: string;
}
export interface EvidenceReservation {
  status: string;
  reservedDealId: string | null;
}
