import type { Campus } from '@/features/catalog/types';
export type DealStatus = 'proposed' | 'agreed' | 'cancelled' | 'completed';
export interface DealInput {
  price: number;
  campus: Campus;
  meetingPoint: string;
  meetingAt: string;
}
export interface ApiDeal {
  id: string;
  conversation_id: string;
  price: number;
  campus: Campus;
  meeting_point: string;
  meeting_at: string;
  buyer_accepted: boolean;
  seller_accepted: boolean;
  buyer_confirmed: boolean;
  seller_confirmed: boolean;
  status: DealStatus;
}
export interface Deal {
  id: string;
  conversationId: string;
  price: number;
  campus: Campus;
  meetingPoint: string;
  meetingAt: string;
  buyerConfirmed: boolean;
  sellerConfirmed: boolean;
  buyerAccepted: boolean;
  sellerAccepted: boolean;
  status: DealStatus;
}
export interface DealDraft {
  price: string;
  campus: string;
  meetingPoint: string;
  date: string;
  time: string;
}
export type DealErrors = Partial<Record<'price' | 'campus' | 'meetingPoint' | 'meetingAt', string>>;
