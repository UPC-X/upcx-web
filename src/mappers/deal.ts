import type { ApiDeal, Deal } from '@/types/deal';
export function mapDeal(row: ApiDeal): Deal {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    price: row.price,
    campus: row.campus,
    meetingPoint: row.meeting_point,
    meetingAt: row.meeting_at,
    buyerConfirmed: row.buyer_confirmed,
    sellerConfirmed: row.seller_confirmed,
    buyerAccepted: row.buyer_accepted,
    sellerAccepted: row.seller_accepted,
    status: row.status,
  };
}
