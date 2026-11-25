import { mapReview } from './review';
import type { ApiDeal, ApiDealEvent, Deal, DealEvent } from '@/types/deal';
function mapDealEvent(row: ApiDealEvent): DealEvent {
  return {
    id: row.id,
    dealId: row.deal_id,
    actorId: row.actor_id,
    type: row.type,
    reason: row.reason,
    createdAt: row.created_at,
  };
}
export function mapDeal(row: ApiDeal): Deal {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    price: row.price,
    campus: row.campus,
    meetingPoint: row.meeting_point ?? null,
    meetingAt: row.meeting_at ?? null,
    buyerConfirmed: row.buyer_confirmed,
    sellerConfirmed: row.seller_confirmed,
    buyerAccepted: row.buyer_accepted,
    sellerAccepted: row.seller_accepted,
    status: row.status,
    revision: row.revision,
    agreedAt: row.agreed_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    holdsReservation: row.holds_reservation,
    events: (row.events ?? []).map(mapDealEvent),
    reviews: (row.reviews ?? []).map(mapReview),
  };
}
