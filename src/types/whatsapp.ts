export type WhatsAppChannel = 'whatsapp' | 'instagram';
export type ConversationStatus = 'open' | 'pending' | 'resolved' | 'snoozed' | 'spam';
export type PriorityLevel = 'low' | 'normal' | 'high' | 'urgent';
export type MessageStatus = 'queued' | 'sent' | 'delivered' | 'read' | 'failed';
export type MessageDirection = 'inbound' | 'outbound' | 'system' | 'note';
export type MessageType =
  | 'text'
  | 'image'
  | 'video'
  | 'document'
  | 'audio'
  | 'location'
  | 'contact'
  | 'sticker'
  | 'template'
  | 'interactive'
  | 'order'
  | 'product';

export type LifecycleStage =
  | 'Subscriber'
  | 'Lead'
  | 'Qualified'
  | 'Customer'
  | 'Repeat'
  | 'Churned';

export interface WhatsAppNumber {
  id: string;
  displayName: string;
  phoneNumber: string;
  phoneNumberId: string;
  wabaId: string;
  status: 'connected' | 'pending' | 'flagged';
  qualityRating: 'Green' | 'Yellow' | 'Red';
  messagingTier: '1K' | '10K' | '100K' | 'Unlimited';
  dailyUsed: number;
  dailyLimit: number;
  throughputPerSec: number;
  verifiedBusiness: boolean;
  greenTickStatus: 'approved' | 'pending' | 'not_applied';
  about: string;
  description: string;
  address: string;
  email: string;
  website: string;
  category: string;
  twoStepPinSet: boolean;
  tokenExpiresAt?: string;
}

export interface WhatsAppContact {
  id: string;
  name: string;
  phone: string; // E.164 canonical
  email?: string;
  city?: string;
  avatar?: string;
  ownerId?: string;
  ownerName?: string;
  source: 'whatsapp' | 'ctwa_ad' | 'meta_lead_ad' | 'website' | 'qr' | 'api' | 'import' | 'manual';
  lifecycle: LifecycleStage;
  leadScore: number;
  tags: string[];
  lists: string[];
  attributes: Record<string, string | number | boolean>;
  optInStatus: 'opted_in' | 'opted_out' | 'pending';
  optInSource?: string;
  optInTimestamp?: string;
  optInProof?: string;
  optOutReason?: string;
  notOnWhatsApp?: boolean;
  blocked?: boolean;
  language: string;
  companyId?: string;
  companyName?: string;
  firstSeenAt: string;
  lastSeenAt: string;
  createdAt: string;
  deletedAt?: string;
}

export interface WhatsAppMessage {
  id: string;
  waMessageId?: string;
  conversationId: string;
  direction: MessageDirection;
  type: MessageType;
  text: string;
  senderName: string;
  senderId?: string;
  timestamp: string;
  status: MessageStatus;
  errorCode?: string;
  errorReason?: string;
  mediaUrl?: string;
  mediaName?: string;
  mediaSize?: string;
  replyToId?: string;
  replyToText?: string;
  reactions?: string[];
  forwarded?: boolean;
  edited?: boolean;
  deleted?: boolean;
  badge?: 'Template' | 'Bot' | 'Broadcast' | 'Auto-reply' | 'Ad-referral';
  adReferral?: { adId: string; adName: string };
  interactiveData?: {
    kind: 'buttons' | 'list' | 'cta_url' | 'product' | 'order' | 'flow';
    title?: string;
    buttons?: { id: string; title: string }[];
    rows?: { id: string; title: string; description?: string }[];
    url?: string;
    productId?: string;
    orderAmount?: number;
  };
  mentions?: string[];
}

export interface WhatsAppConversation {
  id: string;
  contactId: string;
  contactName: string;
  contactPhone: string;
  contactAvatar?: string;
  channel: WhatsAppChannel;
  whatsappNumberId: string;
  status: ConversationStatus;
  assigneeId?: string;
  assigneeName?: string;
  teamId?: string;
  teamName?: string;
  labels: string[];
  priority: PriorityLevel;
  unreadCount: number;
  lastMessageText: string;
  lastMessageType: MessageType;
  lastMessageAt: string;
  lastCustomerMessageAt: string;
  waitingSince?: string;
  windowExpiresAt: string;
  isAdFreeEntry72h?: boolean;
  slaState: 'ok' | 'at_risk' | 'breached';
  slaDueAt?: string;
  botActive: boolean;
  pinned?: boolean;
  starred?: boolean;
  snoozedUntil?: string;
  source: string;
  language: string;
  csatScore?: number;
  csatComment?: string;
  aiSummary?: string;
  aiSentiment?: 'positive' | 'neutral' | 'negative' | 'angry';
  aiIntent?: string;
  hasAttachment?: boolean;
}

export interface WhatsAppTag {
  id: string;
  name: string;
  color: string;
  description: string;
  count: number;
}

export interface CustomAttributeDef {
  id: string;
  key: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'datetime' | 'dropdown' | 'multi_select' | 'boolean' | 'url' | 'phone' | 'currency';
  group: 'Personal' | 'Business' | 'Address';
  system?: boolean;
  required?: boolean;
  unique?: boolean;
  defaultValue?: string;
  options?: string[];
}

export interface ContactSegment {
  id: string;
  name: string;
  type: 'dynamic' | 'static';
  logic: 'AND' | 'OR';
  conditions: { field: string; operator: string; value: string }[];
  contactCount: number;
  usedInCampaigns: number;
  createdAt: string;
}

export interface SalesLead {
  id: string;
  name: string;
  phone: string;
  email?: string;
  source: string;
  pipelineId: string;
  stageId: string;
  ownerId: string;
  ownerName: string;
  value: number;
  score: number;
  tags: string[];
  lastContactedAt: string;
  nextTaskDue?: string;
  lastMessageSnippet?: string;
  unread?: boolean;
  daysInStage: number;
  lostReason?: string;
  createdAt: string;
}

export interface PipelineStage {
  id: string;
  name: string;
  color: string;
  winProbability: number;
  rottingDays: number;
  requiredFields: string[];
  autoAction?: string;
}

export interface SalesPipeline {
  id: string;
  name: string;
  stages: PipelineStage[];
}

export interface SalesTask {
  id: string;
  title: string;
  type: 'whatsapp_followup' | 'call' | 'meeting' | 'email' | 'demo' | 'custom';
  dueAt: string;
  assigneeId: string;
  assigneeName: string;
  linkedLeadId?: string;
  linkedName?: string;
  priority: PriorityLevel;
  reminder: '15m' | '1h' | '1d';
  recurring?: 'none' | 'daily' | 'weekly';
  completed: boolean;
}

export interface SalesDeal {
  id: string;
  quoteNumber: string;
  title: string;
  value: number;
  discount: number;
  gstPercent: number;
  currency: string;
  stage: string;
  probability: number;
  expectedCloseDate: string;
  ownerName: string;
  contactName: string;
  contactPhone: string;
  companyName?: string;
  paymentStatus: 'unpaid' | 'link_sent' | 'paid' | 'refunded';
  paymentLink?: string;
  items: { sku: string; name: string; qty: number; price: number }[];
  createdAt: string;
}

export interface WhatsAppTemplate {
  id: string;
  name: string;
  category: 'MARKETING' | 'UTILITY' | 'AUTHENTICATION';
  language: string;
  status: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAUSED' | 'DISABLED';
  qualityRating: 'HIGH' | 'MEDIUM' | 'LOW' | 'PENDING';
  rejectionReason?: string;
  headerType: 'NONE' | 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'LOCATION';
  headerText?: string;
  body: string;
  sampleValues: string[];
  footer?: string;
  buttons: {
    type: 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER' | 'COPY_CODE' | 'OTP' | 'FLOW';
    text: string;
    value?: string;
  }[];
  sentCount: number;
  readRate: number;
  replyRate: number;
  blockRate: number;
  editsUsedThisMonth: number;
  lastUsedAt?: string;
  createdAt: string;
}

export interface WhatsAppCampaign {
  id: string;
  name: string;
  objective: 'Promotion' | 'Reminder' | 'Update' | 'Re-engagement';
  type: 'One-time' | 'Scheduled' | 'Recurring' | 'API-triggered' | 'Drip' | 'A/B Test' | 'CTWA';
  folder?: string;
  whatsappNumberId: string;
  templateId: string;
  templateName: string;
  segmentName: string;
  audienceSize: number;
  status: 'Draft' | 'Scheduled' | 'Running' | 'Paused' | 'Completed' | 'Partially failed' | 'Cancelled';
  sent: number;
  delivered: number;
  read: number;
  replied: number;
  clicked: number;
  converted: number;
  failed: number;
  costInr: number;
  quietHoursEnabled: boolean;
  throttlePerSec: number;
  scheduledAt?: string;
  createdBy: string;
  createdAt: string;
}

export interface AutomationFlow {
  id: string;
  name: string;
  kind: 'chatbot' | 'workflow' | 'sequence';
  status: 'active' | 'draft';
  triggerType: string;
  triggerValue: string;
  runsCount: number;
  successRate: number;
  owner: string;
  lastEditedAt: string;
  version: number;
  nodes: {
    id: string;
    type: 'trigger' | 'message' | 'question' | 'condition' | 'action' | 'integration' | 'ai' | 'delay';
    label: string;
    config: Record<string, any>;
    x: number;
    y: number;
    nextIds: string[];
  }[];
}

export interface AutoReplyRule {
  id: string;
  name: string;
  type: 'welcome' | 'away' | 'delay' | 'keyword' | 'fallback';
  enabled: boolean;
  priority: number;
  matchMode?: 'exact' | 'contains' | 'starts_with' | 'regex';
  keywords?: string[];
  replyText: string;
  delayMinutes?: number;
}

export interface KnowledgeBaseSource {
  id: string;
  title: string;
  type: 'faq' | 'pdf' | 'url' | 'text' | 'catalog';
  status: 'ready' | 'processing' | 'failed';
  chunkCount: number;
  enabled: boolean;
  lastSyncedAt: string;
  contentPreview: string;
}

export interface CatalogProduct {
  id: string;
  retailerId: string;
  title: string;
  description: string;
  price: number;
  salePrice?: number;
  currency: string;
  category: string;
  brand: string;
  sku: string;
  gstRate: number;
  availability: 'in_stock' | 'out_of_stock';
  visibleOnWhatsApp: boolean;
  syncSource: 'manual' | 'shopify' | 'woocommerce' | 'sheets';
  imageUrl?: string;
}

export interface CommerceOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  items: { title: string; qty: number; price: number }[];
  amount: number;
  paymentMethod: 'Prepaid' | 'COD';
  paymentStatus: 'paid' | 'pending' | 'failed' | 'refunded';
  fulfillmentStatus: 'placed' | 'paid' | 'packed' | 'shipped' | 'delivered' | 'cancelled';
  source: 'WhatsApp' | 'Website';
  trackingNumber?: string;
  courier?: string;
  address: string;
  createdAt: string;
}

export interface PaymentLinkItem {
  id: string;
  provider: 'Razorpay' | 'Cashfree' | 'PayU' | 'Stripe' | 'UPI';
  customerName: string;
  customerPhone: string;
  amount: number;
  purpose: string;
  status: 'created' | 'paid' | 'expired' | 'failed';
  shortUrl: string;
  createdAt: string;
}

export interface IntegrationConnector {
  id: string;
  name: string;
  category: 'Ecommerce' | 'Payments' | 'Shipping' | 'CRM' | 'Lead sources' | 'Productivity' | 'Automation';
  connected: boolean;
  description: string;
  lastSyncAt?: string;
  errorBadge?: string;
}

export interface OutboundWebhook {
  id: string;
  name: string;
  url: string;
  events: string[];
  secret: string;
  active: boolean;
  failureCount: number;
  lastStatus?: number;
  lastDeliveredAt?: string;
}

export interface ApiKeyItem {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  createdAt: string;
  lastUsedAt?: string;
  revoked?: boolean;
}

export interface QuickReply {
  id: string;
  shortcut: string;
  title: string;
  body: string;
  scope: 'personal' | 'team' | 'shared';
  teamName?: string;
}

export interface TeamAgent {
  id: string;
  name: string;
  displayName: string;
  email: string;
  role: 'Super Admin' | 'Admin' | 'Manager' | 'Agent' | 'Marketer' | 'Developer' | 'Viewer';
  team: string;
  status: 'Active' | 'Invited' | 'Suspended';
  presence: 'Online' | 'Busy' | 'Away' | 'Offline';
  openChats: number;
  maxChats: number;
  languages: string[];
  skills: string[];
  twoFaEnabled: boolean;
  lastLoginAt: string;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  entity: string;
  details: string;
  ip: string;
  timestamp: string;
}

export interface WalletTransaction {
  id: string;
  date: string;
  type: 'topup' | 'debit';
  category: 'marketing' | 'utility' | 'authentication' | 'service' | 'wallet_topup';
  description: string;
  amountInr: number;
  balanceAfterInr: number;
}
