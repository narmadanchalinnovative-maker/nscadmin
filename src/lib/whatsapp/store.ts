import type {
  ApiKeyItem,
  AuditLogEntry,
  AutomationFlow,
  AutoReplyRule,
  CatalogProduct,
  CommerceOrder,
  ContactSegment,
  CustomAttributeDef,
  IntegrationConnector,
  KnowledgeBaseSource,
  OutboundWebhook,
  PaymentLinkItem,
  QuickReply,
  SalesDeal,
  SalesLead,
  SalesPipeline,
  SalesTask,
  TeamAgent,
  WalletTransaction,
  WhatsAppCampaign,
  WhatsAppContact,
  WhatsAppConversation,
  WhatsAppMessage,
  WhatsAppNumber,
  WhatsAppTag,
  WhatsAppTemplate,
} from '@/types/whatsapp';

export interface WhatsAppWorkspaceSettings {
  workspaceName: string;
  timezone: string;
  language: string;
  currency: string;
  assignmentMode: 'manual' | 'round_robin' | 'least_busy' | 'skill' | 'team' | 'sticky';
  agentCapacity: number;
  autoResolveDays: number;
  csatEnabled: boolean;
  csatQuestion: string;
  mandatoryTransferNote: boolean;
  slaFirstResponseMin: number;
  slaResolutionHours: number;
  walletBalanceInr: number;
  autoTopupThresholdInr: number;
  autoTopupAmountInr: number;
  businessHours: {
    day: string;
    enabled: boolean;
    start: string;
    end: string;
  }[];
  holidays: { date: string; name: string }[];
  optOutKeywords: string[];
  doubleOptIn: boolean;
  privacyPolicyUrl: string;
  termsUrl: string;
  dataRetentionDays: number;
  aiAgent: {
    enabled: boolean;
    name: string;
    persona: string;
    tone: 'friendly' | 'formal' | 'short';
    language: 'auto' | 'en' | 'hi';
    emojiEnabled: boolean;
    confidenceThreshold: number;
    maxReplyLength: number;
    workingHoursOnly: boolean;
    blockedTopics: string[];
    monthlyTokenCap: number;
    tokensUsed: number;
  };
  cloudApi: {
    verifyToken: string;
    appSecret: string;
    accessTokenMasked: string;
    webhookUrl: string;
    connected: boolean;
  };
  whiteLabel: {
    customDomain: string;
    brandColor: string;
    removePoweredBy: boolean;
  };
}

export interface WhatsAppStoreData {
  numbers: WhatsAppNumber[];
  contacts: WhatsAppContact[];
  conversations: WhatsAppConversation[];
  messages: WhatsAppMessage[];
  tags: WhatsAppTag[];
  attributes: CustomAttributeDef[];
  segments: ContactSegment[];
  leads: SalesLead[];
  pipelines: SalesPipeline[];
  tasks: SalesTask[];
  deals: SalesDeal[];
  templates: WhatsAppTemplate[];
  campaigns: WhatsAppCampaign[];
  flows: AutomationFlow[];
  autoReplies: AutoReplyRule[];
  knowledgeBase: KnowledgeBaseSource[];
  products: CatalogProduct[];
  orders: CommerceOrder[];
  paymentLinks: PaymentLinkItem[];
  integrations: IntegrationConnector[];
  webhooks: OutboundWebhook[];
  apiKeys: ApiKeyItem[];
  quickReplies: QuickReply[];
  team: TeamAgent[];
  auditLogs: AuditLogEntry[];
  walletTransactions: WalletTransaction[];
  settings: WhatsAppWorkspaceSettings;
}
