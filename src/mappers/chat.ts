import { mapReview } from './review';
import { mapDeal } from './deal';
import type {
  ApiConversationSummary,
  ApiConversationDetail,
  ConversationSummary,
  Conversation,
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
    messages: row.messages.map((message) => ({
      id: message.id,
      conversationId: message.conversation_id,
      senderId: message.sender_id,
      content: message.content,
      createdAt: message.created_at,
    })),
  };
}
