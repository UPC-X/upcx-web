import type { ApiReviewRecord, Review } from './review';
import type { ApiDeal, Deal } from './deal';
import type { Campus } from '@/features/catalog/types';
import type { ApiConversation, ListingStatus } from './marketplace';
export interface ApiConversationSummary extends ApiConversation {
  title: string;
  seller_name: string;
  buyer_name: string;
  unread_count?: number;
}
export interface ApiMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
}
export interface ApiConversationDetail extends ApiConversationSummary {
  seller_id: string;
  campus: Campus;
  price: number;
  listing_status: ListingStatus;
  messages: ApiMessage[];
  deal: ApiDeal | null;
  reviews: ApiReviewRecord[];
}
export interface ConversationSummary {
  id: string;
  listingId: string;
  buyerId: string;
  title: string;
  sellerName: string;
  buyerName: string;
  createdAt: string;
  lastActivityAt: string;
  unreadCount: number;
}
export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  createdAt: string;
}
export interface Conversation extends ConversationSummary {
  sellerId: string;
  campus: Campus;
  price: number;
  listingStatus: ListingStatus;
  messages: Message[];
  deal: Deal | null;
  reviews: Review[];
}
export function participantName(row: ConversationSummary, studentId: string) {
  return row.buyerId === studentId ? row.sellerName : row.buyerName;
}
