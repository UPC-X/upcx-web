import { mapReview } from './review';
import { mapDeal } from './deal';
import type {
  ApiConversationSummary,
  ApiConversationDetail,
  ConversationSummary,
  Conversation,
  ApiMessage,
  Message,
} from '@/types/chat';
export function mapConversationSummary(row: ApiConversationSummary): ConversationSummary {
  return {
    id: row.id,
    listingId: row.listing_id,
    buyerId: row.buyer_id,
    title: row.title,
    sellerName: row.seller_name,
    buyerName: row.buyer_name,
    createdAt: row.created_at,
    lastActivityAt: row.last_activity_at,
    unreadCount: row.unread_count ?? 0,
    contactClosed: Boolean(row.contact_closed),
    blockedByMe: Boolean(row.blocked_by_me),
  };
}
export function mapConversation(row: ApiConversationDetail): Conversation {
  return {
    ...mapConversationSummary(row),
    sellerId: row.seller_id,
    campus: row.campus,
    price: row.price,
    listingStatus: row.listing_status,
    continuous: Boolean(row.continuous),
    deal: row.deal ? mapDeal(row.deal) : null,
    dealHistory: (row.deal_history ?? []).map(mapDeal),
    reviews: (row.reviews ?? []).map(mapReview),
    messages: (row.messages ?? []).map(mapMessage),
  };
}

export function mapMessage(row: ApiMessage): Message {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    content: row.content,
    createdAt: row.created_at,
    ...(row.client_id ? { clientId: row.client_id } : {}),
    ...(row.image_id ? { hasPhoto: true } : {}),
    ...(row.reply_to_id ? { replyToId: row.reply_to_id } : {}),
    ...(row.voice_note_id ? { hasVoice: true, voiceDurationMs: row.voice_duration_ms ?? 0 } : {}),
  };
}
