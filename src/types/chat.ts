import type { ApiReviewRecord, Review } from './review';
import type { ApiDeal, Deal } from './deal';
import type { Campus } from '@/features/catalog/types';
import type { ApiConversation, ListingStatus } from './marketplace';
export interface ApiConversationSummary extends ApiConversation {
  title: string;
  seller_name: string;
  buyer_name: string;
  unread_count?: number;
  contact_closed?: boolean;
  blocked_by_me?: boolean;
}
export interface ApiMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  client_id?: string | null;
  image_id?: string | null;
  reply_to_id?: string | null;
  voice_note_id?: string | null;
  voice_duration_ms?: number | null;
}
export interface ApiConversationDetail extends ApiConversationSummary {
  seller_id: string;
  campus: Campus;
  price: number;
  listing_status: ListingStatus;
  continuous: boolean;
  messages: ApiMessage[];
  deal: ApiDeal | null;
  deal_history: ApiDeal[];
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
  /** A block or a deleted account ended the contact, without saying who blocked. */
  contactClosed: boolean;
  /** Whether the signed-in student is the one who blocked, the only side it may reveal. */
  blockedByMe: boolean;
}
export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  createdAt: string;
  clientId?: string;
  pending?: boolean;
  /** The message carries a private photo, read through /messages/{id}/photo. */
  hasPhoto?: boolean;
  /** The earlier message of the conversation this one answers. */
  replyToId?: string;
  /** The message is a private voice note, heard through /messages/{id}/voice. */
  hasVoice?: boolean;
  voiceDurationMs?: number;
}
export interface Conversation extends ConversationSummary {
  sellerId: string;
  campus: Campus;
  price: number;
  listingStatus: ListingStatus;
  /** A continuous offer never reserves the listing, and its buyers may coordinate again after a purchase. */
  continuous: boolean;
  messages: Message[];
  /** The latest deal, open or closed. */
  deal: Deal | null;
  /** Every deal of the conversation, newest first; the first one is deal. */
  dealHistory: Deal[];
  reviews: Review[];
}
export function participantName(row: ConversationSummary, studentId: string) {
  return row.buyerId === studentId ? row.sellerName : row.buyerName;
}
export function participantId(row: Conversation, studentId: string) {
  return row.buyerId === studentId ? row.sellerId : row.buyerId;
}
/** A deal of the conversation by id, from its history or the latest one. */
export function findDeal(row: Conversation | null | undefined, id: string) {
  if (!row) return null;
  return row.dealHistory.find((deal) => deal.id === id) ?? (row.deal?.id === id ? row.deal : null);
}
