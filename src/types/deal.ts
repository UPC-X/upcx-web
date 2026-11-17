import type { Campus } from '@/features/catalog/types';
import type { ApiReviewRecord, Review } from './review';
export type DealStatus = 'proposed' | 'agreed' | 'cancelled' | 'completed' | 'no_show';
export type DealEventType =
  'proposed' | 'revised' | 'accepted' | 'confirmed' | 'cancelled' | 'no_show_reported' | 'expired';
export interface DealInput {
  price: number;
  campus: Campus;
  /** Where and when are optional: without them the deal closes on the price alone. */
  meetingPoint?: string;
  meetingAt?: string;
}
export interface ApiDealEvent {
  id: string;
  deal_id: string;
  /** Null when the system took the step: it cancels an agreed deal nobody confirmed a week after the meeting. */
  actor_id: string | null;
  type: DealEventType;
  reason: string | null;
  created_at: string;
}
export interface ApiDeal {
  id: string;
  conversation_id: string;
  price: number;
  campus: Campus;
  meeting_point: string | null;
  meeting_at: string | null;
  /** When both accepted; a deal without a time expires a week after it. */
  agreed_at?: string | null;
  buyer_accepted: boolean;
  seller_accepted: boolean;
  buyer_confirmed: boolean;
  seller_confirmed: boolean;
  status: DealStatus;
  revision: number;
  created_at: string;
  updated_at: string;
  holds_reservation: boolean;
  events: ApiDealEvent[];
  reviews: ApiReviewRecord[];
}
export interface DealEvent {
  id: string;
  dealId: string;
  actorId: string | null;
  type: DealEventType;
  reason: string | null;
  createdAt: string;
}
export interface Deal {
  id: string;
  conversationId: string;
  price: number;
  campus: Campus;
  meetingPoint: string | null;
  meetingAt: string | null;
  buyerConfirmed: boolean;
  sellerConfirmed: boolean;
  buyerAccepted: boolean;
  sellerAccepted: boolean;
  status: DealStatus;
  revision: number;
  /** When both accepted; null while proposed or if nobody ever accepted it. */
  agreedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  holdsReservation: boolean;
  events: DealEvent[];
  reviews: Review[];
}
/** Proposed and agreed deals are open; the rest are history and nobody acts on them anymore. */
export function isOpenDeal(deal: Pick<Deal, 'status'> | null | undefined) {
  return deal?.status === 'proposed' || deal?.status === 'agreed';
}
export interface DealDraft {
  price: string;
  campus: string;
  /** Whether the proposal fixes a place and a time; only then can a no-show be reported. */
  withMeeting: boolean;
  meetingPoint: string;
  date: string;
  time: string;
}
export type DealErrors = Partial<
  Record<'price' | 'campus' | 'meetingPoint' | 'meetingAt' | 'reason', string>
>;
