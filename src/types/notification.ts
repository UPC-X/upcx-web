export type NotificationKind =
  | 'deal_proposed'
  | 'deal_revised'
  | 'deal_agreed'
  | 'deal_cancelled'
  | 'deal_no_show'
  | 'payment_evidence_sent'
  | 'payment_evidence_received'
  | 'payment_evidence_disputed'
  | 'deal_completed'
  | 'review_received'
  | 'deal_expired';
export interface ApiNotification {
  id: string;
  kind: NotificationKind;
  deal_id: string | null;
  conversation_id: string | null;
  actor_id: string | null;
  actor_name: string | null;
  listing_title: string | null;
  read_at: string | null;
  created_at: string;
}
export interface Notification {
  id: string;
  kind: NotificationKind;
  dealId: string | null;
  conversationId: string | null;
  actorName: string | null;
  listingTitle: string | null;
  readAt: string | null;
  createdAt: string;
}
export interface ActivitySummary {
  unread_notifications: number;
  unread_conversations: number;
  unread_messages: number;
}
export function notificationTarget(row: Notification) {
  if (!row.conversationId) return null;
  // Earlier payment-evidence notices open the closeout: receipts now travel as chat photos.
  const name =
    row.kind.startsWith('payment_evidence_') ||
    ['deal_completed', 'review_received'].includes(row.kind)
      ? 'conversation-closeout'
      : 'conversation-deal';
  return {
    name,
    params: { id: row.conversationId },
    ...(row.dealId ? { query: { acuerdo: row.dealId } } : {}),
  };
}
