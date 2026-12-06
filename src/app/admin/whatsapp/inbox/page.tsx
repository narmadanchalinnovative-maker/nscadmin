'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import WhatsAppSubNav from '@/components/admin/whatsapp/WhatsAppSubNav';
import { useWhatsAppCrm } from '@/lib/whatsapp/useWhatsAppCrm';
import { ApiService } from '@/lib/api-service';
import type { ConversationStatus, PriorityLevel, WhatsAppConversation, WhatsAppMessage } from '@/types/whatsapp';
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  Bell,
  Bot,
  Check,
  CheckCheck,
  Clock,
  Download,
  FileText,
  Filter,
  Image as ImageIcon,
  Mic,
  MoreVertical,
  Paperclip,
  Phone,
  Pin,
  Plus,
  Reply,
  Search,
  Send,
  ShieldAlert,
  Smile,
  Sparkles,
  Star,
  Tag,
  Trash2,
  UserPlus,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';

type InboxTab = 'mine' | 'unassigned' | 'team' | 'all' | 'mentions' | 'starred' | 'snoozed' | 'resolved' | 'spam';

export default function WhatsAppInboxPage() {
  const { data, reload, mutate } = useWhatsAppCrm(5000);

  const [tab, setTab] = useState<InboxTab>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'latest' | 'oldest' | 'unread' | 'waiting' | 'sla'>('latest');
  const [showFilters, setShowFilters] = useState(false);
  const [channelFilter, setChannelFilter] = useState('all');
  const [slaFilter, setSlaFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [activeConvId, setActiveConvId] = useState<string>('');
  const [mobilePanel, setMobilePanel] = useState<'list' | 'chat' | 'context'>('list');
  const [rightTab, setRightTab] = useState<'profile' | 'timeline' | 'deals' | 'notes' | 'files' | 'campaigns' | 'ai'>('profile');

  // Chat window state
  const [composerTab, setComposerTab] = useState<'reply' | 'note'>('reply');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [replyTo, setReplyTo] = useState<WhatsAppMessage | null>(null);
  const [chatSearch, setChatSearch] = useState('');
  const [showChatSearch, setShowChatSearch] = useState(false);
  const [maskPhone, setMaskPhone] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [newChatPhone, setNewChatPhone] = useState('');
  const [newChatName, setNewChatName] = useState('');
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const [showInteractiveModal, setShowInteractiveModal] = useState(false);
  const [interactiveButtons, setInteractiveButtons] = useState('Yes, Interested|Know Fees|Talk to Agent');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [recordingVoice, setRecordingVoice] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState('tpl_1');
  const [tplVars, setTplVars] = useState<string[]>(['Student', '30', 'Arjuna JEE 2027']);
  const [transferModal, setTransferModal] = useState(false);
  const [transferAgentId, setTransferAgentId] = useState('');
  const [transferNote, setTransferNote] = useState('');

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Set default active conversation
  useEffect(() => {
    if (!activeConvId && data?.conversations.length) {
      setActiveConvId(data.conversations[0].id);
    }
  }, [data, activeConvId]);

  // Tab title unread counter
  useEffect(() => {
    const totalUnread = data?.conversations.reduce((s, c) => s + (c.unreadCount || 0), 0) || 0;
    document.title = totalUnread > 0 ? `(${totalUnread}) WhatsApp Inbox | Admin` : 'WhatsApp Inbox | Admin';
    return () => {
      document.title = 'Admin Panel';
    };
  }, [data]);

  const filteredConversations = useMemo(() => {
    if (!data) return [];
    let list = [...data.conversations];

    if (tab === 'mine') list = list.filter((c) => c.assigneeId === 'agt_1' || c.assigneeId === 'agt_3');
    else if (tab === 'unassigned') list = list.filter((c) => !c.assigneeId && c.status !== 'resolved');
    else if (tab === 'team') list = list.filter((c) => Boolean(c.teamName));
    else if (tab === 'starred') list = list.filter((c) => c.starred);
    else if (tab === 'snoozed') list = list.filter((c) => c.status === 'snoozed');
    else if (tab === 'resolved') list = list.filter((c) => c.status === 'resolved');
    else if (tab === 'spam') list = list.filter((c) => c.status === 'spam');
    else if (tab === 'mentions') {
      const mentionedConvIds = new Set(data.messages.filter((m) => m.mentions && m.mentions.length > 0).map((m) => m.conversationId));
      list = list.filter((c) => mentionedConvIds.has(c.id));
    }

    if (channelFilter !== 'all') list = list.filter((c) => c.channel === channelFilter);
    if (slaFilter !== 'all') list = list.filter((c) => c.slaState === slaFilter);

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (c) =>
          c.contactName.toLowerCase().includes(q) ||
          c.contactPhone.toLowerCase().includes(q) ||
          c.lastMessageText.toLowerCase().includes(q) ||
          c.labels.some((l) => l.toLowerCase().includes(q))
      );
    }

    list.sort((a, b) => {
      if (sortBy === 'oldest') return new Date(a.lastMessageAt).getTime() - new Date(b.lastMessageAt).getTime();
      if (sortBy === 'unread') return (b.unreadCount || 0) - (a.unreadCount || 0);
      if (sortBy === 'sla') {
        const rank = { breached: 0, at_risk: 1, ok: 2 };
        return rank[a.slaState] - rank[b.slaState];
      }
      if (sortBy === 'waiting') {
        return (a.waitingSince ? new Date(a.waitingSince).getTime() : Infinity) - (b.waitingSince ? new Date(b.waitingSince).getTime() : Infinity);
      }
      return new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime();
    });

    return list;
  }, [data, tab, channelFilter, slaFilter, search, sortBy]);

  const activeConv = useMemo(
    () => data?.conversations.find((c) => c.id === activeConvId) || null,
    [data, activeConvId]
  );

  const activeContact = useMemo(
    () => data?.contacts.find((c) => c.id === activeConv?.contactId) || null,
    [data, activeConv]
  );

  const convMessages = useMemo(() => {
    if (!data || !activeConv) return [];
    let msgs = data.messages.filter((m) => m.conversationId === activeConv.id);
    if (chatSearch.trim()) {
      const q = chatSearch.toLowerCase();
      msgs = msgs.filter((m) => m.text.toLowerCase().includes(q));
    }
    return msgs;
  }, [data, activeConv, chatSearch]);

  // Keyboard shortcuts (J/K next/prev, E resolve, Ctrl+K search)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
      const idx = filteredConversations.findIndex((c) => c.id === activeConvId);
      if (e.key.toLowerCase() === 'j' && idx < filteredConversations.length - 1) {
        setActiveConvId(filteredConversations[idx + 1].id);
      } else if (e.key.toLowerCase() === 'k' && idx > 0) {
        setActiveConvId(filteredConversations[idx - 1].id);
      } else if (e.key.toLowerCase() === 'e' && activeConv) {
        mutate({ action: 'update', resource: 'conversations', id: activeConv.id, patch: { status: 'resolved' } }, 'Conversation resolved');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [filteredConversations, activeConvId, activeConv, mutate]);

  const draft = drafts[activeConvId] || '';
  const setDraft = (val: string) => {
    setDrafts((prev) => ({ ...prev, [activeConvId]: val }));
    if (val.startsWith('/')) setShowQuickReplies(true);
    else if (showQuickReplies && !val.startsWith('/')) setShowQuickReplies(false);
  };

  const isWindowOpen = activeConv ? new Date(activeConv.windowExpiresAt).getTime() > Date.now() : true;
  const windowRemainingHours = activeConv
    ? Math.max(0, Math.round((new Date(activeConv.windowExpiresAt).getTime() - Date.now()) / 3600_000))
    : 0;

  const sendMessage = async (opts?: { type?: WhatsAppMessage['type']; text?: string; badge?: WhatsAppMessage['badge']; interactiveData?: WhatsAppMessage['interactiveData'] }) => {
    if (!activeConv) return;
    const textToSend = (opts?.text ?? draft).trim();
    if (!textToSend) return;

    const json = await ApiService.post('/admin/whatsapp/send', {
      conversationId: activeConv.id,
      text: textToSend,
      type: opts?.type || 'text',
      direction: composerTab === 'note' ? 'note' : 'outbound',
      badge: opts?.badge,
      interactiveData: opts?.interactiveData,
      replyToId: replyTo?.id,
      replyToText: replyTo?.text,
      mentions: composerTab === 'note' && textToSend.includes('@') ? ['Teammate'] : undefined,
    });
    if (!json.success) {
      toast.error(json.error || 'Failed to send message');
      await reload(true);
      return;
    }
    if (!opts?.text) setDraft('');
    setReplyTo(null);
    await reload(true);
  };

  const handleBulkAction = async (actionType: 'resolve' | 'spam' | 'assign') => {
    for (const id of selectedIds) {
      if (actionType === 'resolve') {
        await mutate({ action: 'update', resource: 'conversations', id, patch: { status: 'resolved' } });
      } else if (actionType === 'spam') {
        await mutate({ action: 'update', resource: 'conversations', id, patch: { status: 'spam' } });
      } else if (actionType === 'assign') {
        await mutate({ action: 'update', resource: 'conversations', id, patch: { assigneeId: 'agt_1', assigneeName: 'Priya Verma' } });
      }
    }
    toast.success(`Bulk ${actionType} applied to ${selectedIds.length} chats`);
    setSelectedIds([]);
  };

  const handleCreateNewChat = async () => {
    if (!newChatPhone.trim()) return toast.error('Phone number is required');
    const contactRes = await mutate({
      action: 'create',
      resource: 'contacts',
      item: {
        name: newChatName.trim() || newChatPhone.trim(),
        phone: newChatPhone.trim(),
        source: 'manual',
        lifecycle: 'Lead',
        leadScore: 30,
        tags: [],
        lists: [],
        attributes: {},
        optInStatus: 'opted_in',
        language: 'English',
        firstSeenAt: new Date().toISOString(),
        lastSeenAt: new Date().toISOString(),
      },
    });
    if (contactRes?.data) {
      const convRes = await mutate({
        action: 'create',
        resource: 'conversations',
        item: {
          contactId: contactRes.data.id,
          contactName: contactRes.data.name,
          contactPhone: contactRes.data.phone,
          channel: 'whatsapp',
          whatsappNumberId: data?.numbers[0]?.id || 'num_1',
          status: 'open',
          labels: [],
          priority: 'normal',
          unreadCount: 0,
          lastMessageText: 'New conversation started — send an approved template',
          lastMessageType: 'template',
          lastMessageAt: new Date().toISOString(),
          lastCustomerMessageAt: new Date(0).toISOString(),
          windowExpiresAt: new Date(0).toISOString(), // force template!
          slaState: 'ok',
          botActive: false,
          source: 'Manual',
          language: 'English',
        },
      });
      if (convRes?.data) {
        setActiveConvId(convRes.data.id);
        setShowNewChatModal(false);
        setNewChatPhone('');
        setNewChatName('');
        setShowTemplateModal(true);
      }
    }
  };

  const formatPhone = (phone: string) => {
    if (!maskPhone) return phone;
    return phone.slice(0, 5) + '****' + phone.slice(-3);
  };

  const handleAiAssist = (mode: 'suggest' | 'formal' | 'friendly' | 'translate' | 'summarize') => {
    if (!activeConv) return;
    if (mode === 'suggest') {
      setDraft(`Hi ${activeConv.contactName}, here is your personalized scholarship link: https://edupulse.in/scholarship. Let me know if you need EMI options!`);
    } else if (mode === 'formal') {
      setDraft(`Dear ${activeConv.contactName}, thank you for contacting EduPulse Admissions. Please let us know how we may assist you.`);
    } else if (mode === 'friendly') {
      setDraft(`Hey ${activeConv.contactName}! 😊 Happy to help! Let me share the details right away.`);
    } else if (mode === 'translate') {
      setDraft(`नमस्ते ${activeConv.contactName}! EduPulse में आपका स्वागत है। कृपया बताएं हम आपकी क्या सहायता कर सकते हैं?`);
    } else if (mode === 'summarize') {
      toast.info(activeConv.aiSummary || 'Customer inquired about course batch and scholarship options.');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold text-gray-900">Shared Team Inbox</h1>
          <p className="text-xs text-gray-500">Omnichannel WhatsApp &amp; Instagram · Keyboard: J/K navigate, E resolve, Ctrl+K search</p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewChatModal(true)}
          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Chat</span>
        </button>
      </div>

      <WhatsAppSubNav />

      {/* 3-Panel Inbox Container */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 h-[calc(100vh-230px)] min-h-[600px]">
        {/* LEFT PANEL: Conversation List */}
        <div className={`lg:col-span-3 border-r border-gray-200 flex flex-col h-full ${mobilePanel === 'list' ? 'flex' : 'hidden lg:flex'}`}>
          <div className="p-2.5 border-b border-gray-200 space-y-2">
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2" />
                <input
                  ref={searchInputRef}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, phone, msg, tag..."
                  className="w-full pl-8 pr-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-emerald-500"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                className={`p-1.5 rounded-lg border cursor-pointer ${showFilters ? 'bg-emerald-50 border-emerald-300 text-emerald-700' : 'border-gray-200 text-gray-600'}`}
                title="Filters"
              >
                <Filter className="w-3.5 h-3.5" />
              </button>
            </div>

            {showFilters && (
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="border rounded px-1.5 py-1 text-[11px]">
                  <option value="latest">Latest</option>
                  <option value="oldest">Oldest</option>
                  <option value="unread">Unread first</option>
                  <option value="waiting">Longest waiting</option>
                  <option value="sla">SLA breach</option>
                </select>
                <select value={channelFilter} onChange={(e) => setChannelFilter(e.target.value)} className="border rounded px-1.5 py-1 text-[11px]">
                  <option value="all">All Channels</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="instagram">Instagram</option>
                </select>
                <select value={slaFilter} onChange={(e) => setSlaFilter(e.target.value)} className="border rounded px-1.5 py-1 text-[11px]">
                  <option value="all">All SLA</option>
                  <option value="ok">OK</option>
                  <option value="at_risk">At Risk</option>
                  <option value="breached">Breached</option>
                </select>
              </div>
            )}

            {/* Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {(['all', 'mine', 'unassigned', 'team', 'mentions', 'starred', 'snoozed', 'resolved', 'spam'] as InboxTab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold capitalize whitespace-nowrap cursor-pointer ${
                    tab === t ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {/* Bulk Actions */}
            {selectedIds.length > 0 && (
              <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-1 text-[11px]">
                <span className="font-bold text-emerald-800">{selectedIds.length} selected</span>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => handleBulkAction('assign')} className="px-1.5 py-0.5 bg-white border rounded font-semibold cursor-pointer">Assign</button>
                  <button type="button" onClick={() => handleBulkAction('resolve')} className="px-1.5 py-0.5 bg-white border rounded font-semibold cursor-pointer">Resolve</button>
                  <button type="button" onClick={() => handleBulkAction('spam')} className="px-1.5 py-0.5 bg-white border rounded text-red-600 font-semibold cursor-pointer">Spam</button>
                </div>
              </div>
            )}
          </div>

          {/* Conversation Cards */}
          <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
            {filteredConversations.map((c) => {
              const active = c.id === activeConvId;
              const winOpen = new Date(c.windowExpiresAt).getTime() > Date.now();
              return (
                <div
                  key={c.id}
                  onClick={() => {
                    setActiveConvId(c.id);
                    setMobilePanel('chat');
                  }}
                  className={`p-3 cursor-pointer transition-colors ${active ? 'bg-emerald-50/70 border-l-4 border-l-emerald-600' : 'hover:bg-gray-50'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(c.id)}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          setSelectedIds((prev) => (e.target.checked ? [...prev, c.id] : prev.filter((x) => x !== c.id)))
                        }
                        className="rounded"
                      />
                      <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 font-bold text-xs flex items-center justify-center shrink-0">
                        {c.contactName.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-bold text-gray-900 truncate">{c.contactName}</span>
                          {c.pinned && <Pin className="w-3 h-3 text-emerald-600 shrink-0" />}
                          {c.starred && <Star className="w-3 h-3 text-amber-500 fill-amber-400 shrink-0" />}
                          {c.botActive && <Bot className="w-3 h-3 text-purple-600 shrink-0" />}
                        </div>
                        <div className="text-[10px] text-gray-400">{c.channel === 'instagram' ? 'Instagram DM' : 'WhatsApp'}</div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[10px] text-gray-400">{new Date(c.lastMessageAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</div>
                      {c.unreadCount > 0 && (
                        <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                          {c.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-[11px] text-gray-600 line-clamp-1 mt-1.5">{c.lastMessageText}</p>
                  <div className="flex flex-wrap items-center gap-1 mt-1.5">
                    {c.labels.slice(0, 2).map((l) => (
                      <span key={l} className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-700 text-[10px] font-semibold">{l}</span>
                    ))}
                    {c.labels.length > 2 && <span className="text-[10px] text-gray-400">+{c.labels.length - 2}</span>}
                    {c.slaState !== 'ok' && (
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${c.slaState === 'breached' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                        SLA {c.slaState === 'breached' ? 'Breached' : 'At Risk'}
                      </span>
                    )}
                    <span className={`ml-auto px-1.5 py-0.5 rounded text-[10px] font-semibold ${winOpen ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
                      {winOpen ? '24h Open' : 'Template Only'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* CENTER PANEL: Chat Window */}
        <div className={`lg:col-span-6 flex flex-col h-full bg-[#f8fafc] ${mobilePanel === 'chat' ? 'flex' : 'hidden lg:flex'}`}>
          {!activeConv ? (
            <div className="flex-1 flex items-center justify-center text-xs text-gray-400">Select a conversation to start messaging</div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="bg-white border-b border-gray-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setMobilePanel('list')} className="lg:hidden p-1 rounded hover:bg-gray-100">
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-gray-900">{activeConv.contactName}</span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px] font-bold uppercase">{activeConv.channel}</span>
                      {activeConv.isAdFreeEntry72h && (
                        <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 text-[10px] font-bold">72h Ad Free</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-gray-500">
                      <span>{formatPhone(activeConv.contactPhone)}</span>
                      <button type="button" onClick={() => setMaskPhone((v) => !v)} className="underline text-[10px] cursor-pointer">
                        {maskPhone ? 'Unmask' : 'Mask'}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 relative">
                  <select
                    value={activeConv.status}
                    onChange={(e) =>
                      mutate({ action: 'update', resource: 'conversations', id: activeConv.id, patch: { status: e.target.value as ConversationStatus } }, 'Status updated')
                    }
                    className="border border-gray-200 rounded-lg px-2 py-1 text-xs bg-white font-semibold"
                  >
                    <option value="open">Open</option>
                    <option value="pending">Pending</option>
                    <option value="snoozed">Snoozed</option>
                    <option value="resolved">Resolved</option>
                  </select>

                  <select
                    value={activeConv.assigneeId || ''}
                    onChange={(e) => {
                      const agt = data?.team.find((a) => a.id === e.target.value);
                      mutate({
                        action: 'update',
                        resource: 'conversations',
                        id: activeConv.id,
                        patch: { assigneeId: agt?.id || '', assigneeName: agt?.name || '' },
                      }, `Assigned to ${agt?.name || 'Unassigned'}`);
                    }}
                    className="border border-gray-200 rounded-lg px-2 py-1 text-xs bg-white"
                  >
                    <option value="">Unassigned</option>
                    {data?.team.map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>

                  <select
                    value={activeConv.priority}
                    onChange={(e) =>
                      mutate({ action: 'update', resource: 'conversations', id: activeConv.id, patch: { priority: e.target.value as PriorityLevel } })
                    }
                    className="border border-gray-200 rounded-lg px-2 py-1 text-xs bg-white"
                  >
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => mutate({ action: 'update', resource: 'conversations', id: activeConv.id, patch: { status: 'resolved' } }, 'Resolved + CSAT triggered')}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Resolve
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowChatSearch((v) => !v)}
                    className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 cursor-pointer"
                    title="Search inside chat"
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setMobilePanel('context')}
                    className="lg:hidden px-2 py-1 rounded border text-xs font-semibold"
                  >
                    Context
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowMoreMenu((v) => !v)}
                    className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 cursor-pointer"
                  >
                    <MoreVertical className="w-3.5 h-3.5" />
                  </button>

                  {showMoreMenu && (
                    <div className="absolute right-0 top-9 z-30 w-52 bg-white border border-gray-200 rounded-xl shadow-lg p-1.5 text-xs space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setShowMoreMenu(false);
                          setTransferModal(true);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded hover:bg-gray-100 flex items-center gap-2 cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" /> Transfer (with Handoff Note)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowMoreMenu(false);
                          mutate({ action: 'update', resource: 'conversations', id: activeConv.id, patch: { botActive: !activeConv.botActive } }, activeConv.botActive ? 'Bot paused' : 'Bot resumed');
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded hover:bg-gray-100 flex items-center gap-2 cursor-pointer"
                      >
                        <Bot className="w-3.5 h-3.5" /> {activeConv.botActive ? 'Pause Bot' : 'Resume Bot'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowMoreMenu(false);
                          const txt = convMessages.map((m) => `[${m.timestamp}] ${m.senderName}: ${m.text}`).join('\n');
                          const blob = new Blob([txt], { type: 'text/plain' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `chat-${activeConv.contactPhone}.txt`;
                          a.click();
                          toast.success('Chat exported (.txt)');
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded hover:bg-gray-100 flex items-center gap-2 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" /> Export Chat (TXT)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowMoreMenu(false);
                          mutate({ action: 'update', resource: 'conversations', id: activeConv.id, patch: { status: 'spam' } }, 'Marked as Spam');
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded hover:bg-red-50 text-red-600 flex items-center gap-2 cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" /> Mark Spam / Block
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowMoreMenu(false);
                          mutate({ action: 'delete', resource: 'conversations', id: activeConv.id }, 'Conversation deleted');
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded hover:bg-red-50 text-red-600 flex items-center gap-2 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete (Admin)
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {showChatSearch && (
                <div className="bg-amber-50 border-b border-amber-200 px-3 py-1.5 flex items-center gap-2">
                  <Search className="w-3.5 h-3.5 text-amber-700" />
                  <input
                    value={chatSearch}
                    onChange={(e) => setChatSearch(e.target.value)}
                    placeholder="Search messages in this conversation..."
                    className="flex-1 bg-transparent text-xs focus:outline-none"
                  />
                  <button type="button" onClick={() => { setChatSearch(''); setShowChatSearch(false); }} className="text-xs font-semibold text-amber-800 cursor-pointer">
                    Close
                  </button>
                </div>
              )}

              {/* 24h Window Status Banner */}
              <div className={`px-3 py-1 text-[11px] font-semibold flex items-center justify-between ${isWindowOpen ? 'bg-emerald-50 text-emerald-800 border-b border-emerald-100' : 'bg-amber-50 text-amber-900 border-b border-amber-200'}`}>
                {isWindowOpen ? (
                  <span>24h Customer Service Window Open — Closes in {windowRemainingHours}h</span>
                ) : (
                  <>
                    <span>24 ghante se zyada ho gaye — sirf approved template bhej sakte ho</span>
                    <button
                      type="button"
                      onClick={() => setShowTemplateModal(true)}
                      className="px-2 py-0.5 rounded bg-amber-600 text-white text-[10px] font-bold cursor-pointer"
                    >
                      Send Template
                    </button>
                  </>
                )}
              </div>

              {/* Message Area */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {convMessages.map((m) => {
                  if (m.direction === 'system') {
                    return (
                      <div key={m.id} className="text-center">
                        <span className="inline-block px-3 py-1 rounded-full bg-gray-200/80 text-gray-600 text-[11px] font-medium">
                          {m.text}
                        </span>
                      </div>
                    );
                  }
                  const isOut = m.direction === 'outbound';
                  const isNote = m.direction === 'note';
                  return (
                    <div key={m.id} className={`flex ${isOut ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[78%] rounded-xl p-2.5 shadow-xs text-xs space-y-1 ${
                          isNote
                            ? 'bg-amber-100 border border-amber-300 text-amber-950'
                            : isOut
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white border border-gray-200 text-gray-900'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] opacity-80">
                          <span className="font-bold">{isNote ? `Internal Note · ${m.senderName}` : m.senderName}</span>
                          {m.badge && (
                            <span className="px-1.5 py-0.2 rounded bg-black/10 font-semibold">
                              {m.badge} {m.adReferral ? `(${m.adReferral.adName})` : ''}
                            </span>
                          )}
                        </div>
                        {m.replyToText && (
                          <div className="p-1.5 rounded bg-black/10 text-[10px] border-l-2 border-white/60 line-clamp-1">
                            Replying to: {m.replyToText}
                          </div>
                        )}
                        {m.mediaName && (
                          <div
                            onClick={() => m.mediaUrl && setLightboxUrl(m.mediaUrl)}
                            className="flex items-center gap-2 p-2 rounded bg-black/10 cursor-pointer"
                          >
                            <FileText className="w-4 h-4 shrink-0" />
                            <div>
                              <div className="font-semibold">{m.mediaName}</div>
                              <div className="text-[10px] opacity-75">{m.mediaSize || 'Document'} · Click to preview</div>
                            </div>
                          </div>
                        )}
                        <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
                        {m.interactiveData?.buttons && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {m.interactiveData.buttons.map((b) => (
                              <span key={b.id} className="px-2 py-1 rounded bg-white/90 text-emerald-800 font-semibold text-[11px]">
                                {b.title}
                              </span>
                            ))}
                          </div>
                        )}
                        {m.status === 'failed' && (
                          <div className="p-1.5 rounded bg-red-100 text-red-800 text-[10px] flex items-center justify-between gap-2">
                            <span>❗ {m.errorCode}: {m.errorReason}</span>
                            <button type="button" onClick={() => setShowTemplateModal(true)} className="underline font-bold cursor-pointer">
                              Send Template
                            </button>
                          </div>
                        )}
                        <div className="flex items-center justify-end gap-1.5 text-[10px] opacity-75">
                          <button type="button" onClick={() => setReplyTo(m)} className="hover:underline cursor-pointer" title="Reply">
                            <Reply className="w-3 h-3" />
                          </button>
                          <span>{new Date(m.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                          {isOut && (
                            m.status === 'read' ? <CheckCheck className="w-3.5 h-3.5 text-sky-200" /> :
                            m.status === 'delivered' ? <CheckCheck className="w-3.5 h-3.5" /> :
                            m.status === 'failed' ? <AlertCircle className="w-3.5 h-3.5 text-red-300" /> :
                            <Check className="w-3.5 h-3.5" />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Composer */}
              <div className={`border-t border-gray-200 p-2.5 space-y-2 relative ${composerTab === 'note' ? 'bg-amber-50' : 'bg-white'}`}>
                {replyTo && (
                  <div className="flex items-center justify-between bg-gray-100 px-2.5 py-1 rounded text-[11px]">
                    <span className="truncate">Replying to: <strong>{replyTo.text}</strong></span>
                    <button type="button" onClick={() => setReplyTo(null)} className="text-gray-500 font-bold cursor-pointer">×</button>
                  </div>
                )}

                {showQuickReplies && data?.quickReplies && (
                  <div className="absolute bottom-28 left-3 right-3 bg-white border border-gray-200 rounded-xl shadow-lg p-2 z-20 max-h-40 overflow-y-auto space-y-1">
                    <div className="text-[10px] font-bold text-gray-400 uppercase px-1">Quick Replies</div>
                    {data.quickReplies.map((qr) => (
                      <button
                        key={qr.id}
                        type="button"
                        onClick={() => {
                          setDraft(qr.body.replace('{{name}}', activeConv.contactName).replace('{{agent_name}}', 'Adarsh'));
                          setShowQuickReplies(false);
                        }}
                        className="w-full text-left px-2 py-1.5 rounded hover:bg-emerald-50 text-xs flex items-center justify-between cursor-pointer"
                      >
                        <span><strong className="text-emerald-700">{qr.shortcut}</strong> — {qr.title}</span>
                        <span className="text-[10px] text-gray-400">{qr.scope}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setComposerTab('reply')}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer ${composerTab === 'reply' ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-600'}`}
                    >
                      Reply
                    </button>
                    <button
                      type="button"
                      onClick={() => setComposerTab('note')}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer ${composerTab === 'note' ? 'bg-amber-500 text-white' : 'bg-gray-100 text-gray-600'}`}
                    >
                      Internal Note
                    </button>
                  </div>

                  {/* AI Copilot Actions */}
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => handleAiAssist('suggest')} className="px-2 py-1 rounded bg-purple-50 text-purple-700 text-[11px] font-semibold flex items-center gap-1 cursor-pointer">
                      <Sparkles className="w-3 h-3" /> Suggest
                    </button>
                    <button type="button" onClick={() => handleAiAssist('formal')} className="px-2 py-1 rounded bg-gray-100 text-gray-700 text-[11px] font-semibold cursor-pointer">Formal</button>
                    <button type="button" onClick={() => handleAiAssist('translate')} className="px-2 py-1 rounded bg-gray-100 text-gray-700 text-[11px] font-semibold cursor-pointer">Hindi</button>
                  </div>
                </div>

                <textarea
                  rows={2}
                  disabled={composerTab === 'reply' && !isWindowOpen}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                  placeholder={
                    composerTab === 'note'
                      ? 'Write an internal note (@mention teammates)... never sent to customer'
                      : isWindowOpen
                      ? 'Type a message, or / for quick replies... (Shift+Enter for newline)'
                      : '24h window closed — use Send Template button below'
                  }
                  className="w-full border border-gray-200 rounded-lg p-2 text-xs focus:outline-none focus:border-emerald-500 disabled:bg-gray-100"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-gray-500">
                    <button type="button" onClick={() => setDraft(draft + ' *bold* ')} className="px-1.5 py-0.5 rounded hover:bg-gray-100 text-xs font-bold cursor-pointer">B</button>
                    <button type="button" onClick={() => setDraft(draft + ' _italic_ ')} className="px-1.5 py-0.5 rounded hover:bg-gray-100 text-xs italic cursor-pointer">I</button>
                    <button type="button" onClick={() => setDraft(draft + ' 😊 ')} className="p-1 rounded hover:bg-gray-100 cursor-pointer"><Smile className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => setShowQuickReplies((v) => !v)} className="p-1 rounded hover:bg-gray-100 cursor-pointer" title="Quick Replies"><Zap className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => setShowTemplateModal(true)} className="px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-[11px] font-semibold text-gray-700 cursor-pointer">
                      Templates
                    </button>
                    <button type="button" onClick={() => setShowInteractiveModal(true)} className="px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-[11px] font-semibold text-gray-700 cursor-pointer">
                      Buttons
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRecordingVoice((v) => !v);
                        toast.info(recordingVoice ? 'Voice note attached' : 'Recording voice note...');
                      }}
                      className={`p-1 rounded cursor-pointer ${recordingVoice ? 'bg-red-100 text-red-600' : 'hover:bg-gray-100'}`}
                    >
                      <Mic className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => toast.info('Max attachment size: 16 MB (Image/Video/Audio), 100 MB (Doc)')} className="p-1 rounded hover:bg-gray-100 cursor-pointer">
                      <Paperclip className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => sendMessage()}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      composerTab === 'note' ? 'bg-amber-500 hover:bg-amber-600 text-white' : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{composerTab === 'note' ? 'Add Note' : 'Send'}</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* RIGHT PANEL: Contact Context (7 Tabs) */}
        <div className={`lg:col-span-3 border-l border-gray-200 bg-white flex flex-col h-full ${mobilePanel === 'context' ? 'flex' : 'hidden lg:flex'}`}>
          <div className="p-2 border-b border-gray-200 flex items-center justify-between">
            <div className="flex items-center gap-1 overflow-x-auto">
              {(['profile', 'timeline', 'deals', 'notes', 'files', 'campaigns', 'ai'] as const).map((rt) => (
                <button
                  key={rt}
                  type="button"
                  onClick={() => setRightTab(rt)}
                  className={`px-2 py-1 rounded text-[11px] font-semibold capitalize cursor-pointer ${rightTab === rt ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                >
                  {rt}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setMobilePanel('chat')} className="lg:hidden text-xs font-semibold text-emerald-600">Back</button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 text-xs space-y-3">
            {!activeContact ? (
              <div className="text-gray-400 text-center py-8">No contact selected</div>
            ) : rightTab === 'profile' ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center">
                    {activeContact.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="font-bold text-gray-900 text-sm">{activeContact.name}</div>
                    <div className="text-gray-500">{formatPhone(activeContact.phone)}</div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 bg-gray-50 p-2.5 rounded-lg">
                  <div><span className="text-gray-400 block text-[10px]">Lifecycle</span><strong>{activeContact.lifecycle}</strong></div>
                  <div><span className="text-gray-400 block text-[10px]">Lead Score</span><strong>{activeContact.leadScore}/100</strong></div>
                  <div><span className="text-gray-400 block text-[10px]">Opt-In</span><strong className={activeContact.optInStatus === 'opted_in' ? 'text-emerald-600' : 'text-red-600'}>{activeContact.optInStatus}</strong></div>
                  <div><span className="text-gray-400 block text-[10px]">City</span><strong>{activeContact.city || '—'}</strong></div>
                  <div><span className="text-gray-400 block text-[10px]">Source</span><strong>{activeContact.source}</strong></div>
                  <div><span className="text-gray-400 block text-[10px]">Language</span><strong>{activeContact.language}</strong></div>
                </div>
                <div>
                  <div className="font-bold text-gray-700 mb-1 flex items-center gap-1"><Tag className="w-3 h-3" /> Tags</div>
                  <div className="flex flex-wrap gap-1">
                    {activeContact.tags.map((t) => (
                      <span key={t} className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold text-[11px]">{t}</span>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="font-bold text-gray-700 mb-1">Custom Attributes</div>
                  <div className="space-y-1.5">
                    {Object.entries(activeContact.attributes).map(([k, v]) => (
                      <div key={k} className="flex justify-between p-1.5 rounded bg-gray-50">
                        <span className="text-gray-500">{k}</span>
                        <span className="font-semibold text-gray-900">{String(v)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : rightTab === 'timeline' ? (
              <div className="space-y-2">
                <div className="font-bold text-gray-700">Unified Activity Timeline</div>
                {convMessages.map((m) => (
                  <div key={m.id} className="p-2 rounded border border-gray-100 bg-gray-50">
                    <div className="text-[10px] text-gray-400">{new Date(m.timestamp).toLocaleString('en-IN')} · {m.direction}</div>
                    <div className="text-gray-800 mt-0.5">{m.text}</div>
                  </div>
                ))}
              </div>
            ) : rightTab === 'deals' ? (
              <div className="space-y-2">
                <div className="font-bold text-gray-700">Linked Deals &amp; Orders</div>
                {data?.orders
                  .filter((o) => o.customerPhone === activeContact.phone)
                  .map((o) => (
                    <div key={o.id} className="p-2.5 rounded-lg border border-gray-200 space-y-1">
                      <div className="flex justify-between font-bold">
                        <span>{o.orderNumber}</span>
                        <span className="text-emerald-600">₹{o.amount.toLocaleString()}</span>
                      </div>
                      <div className="text-[11px] text-gray-500">Payment: {o.paymentStatus} · {o.fulfillmentStatus}</div>
                    </div>
                  ))}
              </div>
            ) : rightTab === 'notes' ? (
              <div className="space-y-2">
                <div className="font-bold text-gray-700">Internal Team Notes</div>
                {convMessages.filter((m) => m.direction === 'note').map((n) => (
                  <div key={n.id} className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-950">
                    <div className="text-[10px] font-bold">{n.senderName}</div>
                    <div className="mt-0.5">{n.text}</div>
                  </div>
                ))}
              </div>
            ) : rightTab === 'files' ? (
              <div className="space-y-2">
                <div className="font-bold text-gray-700">Shared Media &amp; Docs</div>
                {convMessages.filter((m) => m.mediaName).map((f) => (
                  <div key={f.id} className="p-2 rounded border border-gray-200 flex items-center justify-between">
                    <span className="truncate font-medium">{f.mediaName}</span>
                    <span className="text-[10px] text-gray-400">{f.mediaSize}</span>
                  </div>
                ))}
              </div>
            ) : rightTab === 'campaigns' ? (
              <div className="space-y-2">
                <div className="font-bold text-gray-700">Campaigns Received</div>
                {data?.campaigns.slice(0, 2).map((cmp) => (
                  <div key={cmp.id} className="p-2 rounded border border-gray-200">
                    <div className="font-semibold">{cmp.name}</div>
                    <div className="text-[10px] text-emerald-600">Status: Delivered &amp; Read</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-2.5 rounded-lg bg-purple-50 border border-purple-200 space-y-1.5">
                  <div className="font-bold text-purple-900 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" /> AI Conversation Summary
                  </div>
                  <p className="text-purple-900/90">{activeConv?.aiSummary || 'Student inquiring about batch details and scholarship.'}</p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2 rounded bg-gray-50"><span className="text-[10px] text-gray-400 block">Sentiment</span><strong className="capitalize">{activeConv?.aiSentiment || 'positive'}</strong></div>
                  <div className="p-2 rounded bg-gray-50"><span className="text-[10px] text-gray-400 block">Intent</span><strong>{activeConv?.aiIntent || 'inquiry'}</strong></div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Template Picker Modal */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-4 space-y-3">
            <h3 className="text-sm font-bold text-gray-900">Send Approved WhatsApp Template</h3>
            <select value={selectedTemplateId} onChange={(e) => setSelectedTemplateId(e.target.value)} className="w-full border rounded-lg p-2 text-xs">
              {data?.templates.filter((t) => t.status === 'APPROVED').map((t) => (
                <option key={t.id} value={t.id}>{t.name} ({t.category} · {t.language})</option>
              ))}
            </select>
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-gray-600">Variables (comma-separated for preview):</div>
              <input
                value={tplVars.join(', ')}
                onChange={(e) => setTplVars(e.target.value.split(',').map((s) => s.trim()))}
                className="w-full border rounded-lg p-2 text-xs"
              />
            </div>
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-gray-800">
              {(() => {
                const tpl = data?.templates.find((t) => t.id === selectedTemplateId);
                if (!tpl) return '';
                return tpl.body.replace(/\{\{(\d+)\}\}/g, (_, n) => tplVars[Number(n) - 1] || `{{${n}}}`);
              })()}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowTemplateModal(false)} className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  const tpl = data?.templates.find((t) => t.id === selectedTemplateId);
                  if (!tpl) return;
                  const rendered = tpl.body.replace(/\{\{(\d+)\}\}/g, (_, n) => tplVars[Number(n) - 1] || `{{${n}}}`);
                  await sendMessage({ type: 'template', text: rendered, badge: 'Template' });
                  setShowTemplateModal(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
              >
                Send Template
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Buttons Modal */}
      {showInteractiveModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-4 space-y-3">
            <h3 className="text-sm font-bold text-gray-900">Interactive Reply Buttons (Max 3)</h3>
            <input
              value={interactiveButtons}
              onChange={(e) => setInteractiveButtons(e.target.value)}
              placeholder="Option 1|Option 2|Option 3"
              className="w-full border rounded-lg p-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowInteractiveModal(false)} className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  const btns = interactiveButtons.split('|').slice(0, 3).map((t, i) => ({ id: `btn_${i}`, title: t.trim() }));
                  await sendMessage({
                    type: 'interactive',
                    text: draft || 'Please choose an option below:',
                    interactiveData: { kind: 'buttons', buttons: btns },
                  });
                  setShowInteractiveModal(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
              >
                Send Interactive
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Chat Modal */}
      {showNewChatModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-4 space-y-3">
            <h3 className="text-sm font-bold text-gray-900">Start New WhatsApp Chat</h3>
            <p className="text-[11px] text-gray-500">New contacts require sending an approved WhatsApp template first.</p>
            <input value={newChatName} onChange={(e) => setNewChatName(e.target.value)} placeholder="Contact Name" className="w-full border rounded-lg p-2 text-xs" />
            <input value={newChatPhone} onChange={(e) => setNewChatPhone(e.target.value)} placeholder="+91 98765 43210" className="w-full border rounded-lg p-2 text-xs" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowNewChatModal(false)} className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer">Cancel</button>
              <button type="button" onClick={handleCreateNewChat} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer">Create &amp; Pick Template</button>
            </div>
          </div>
        </div>
      )}

      {/* Transfer with Mandatory Handoff Note Modal */}
      {transferModal && activeConv && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-4 space-y-3">
            <h3 className="text-sm font-bold text-gray-900">Transfer Conversation</h3>
            <select value={transferAgentId} onChange={(e) => setTransferAgentId(e.target.value)} className="w-full border rounded-lg p-2 text-xs">
              <option value="">Select target agent...</option>
              {data?.team.map((a) => (
                <option key={a.id} value={a.id}>{a.name} ({a.team})</option>
              ))}
            </select>
            <textarea
              rows={3}
              value={transferNote}
              onChange={(e) => setTransferNote(e.target.value)}
              placeholder="Mandatory handoff note for the next agent..."
              className="w-full border rounded-lg p-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setTransferModal(false)} className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  if (!transferAgentId || !transferNote.trim()) return toast.error('Select agent & enter handoff note');
                  const agt = data?.team.find((a) => a.id === transferAgentId);
                  await mutate({ action: 'update', resource: 'conversations', id: activeConv.id, patch: { assigneeId: agt?.id, assigneeName: agt?.name } });
                  await ApiService.post('/admin/whatsapp/send', {
                    conversationId: activeConv.id,
                    direction: 'note',
                    text: `Handoff to ${agt?.name}: ${transferNote}`,
                  });
                  toast.success(`Transferred to ${agt?.name}`);
                  setTransferModal(false);
                  setTransferNote('');
                  reload(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Transfer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Media Lightbox */}
      {lightboxUrl && (
        <div onClick={() => setLightboxUrl(null)} className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-6">
          <div className="bg-white rounded-xl p-4 max-w-2xl w-full space-y-2" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center text-xs font-bold">
              <span>Media Preview</span>
              <button type="button" onClick={() => setLightboxUrl(null)} className="cursor-pointer">Close</button>
            </div>
            <iframe src={lightboxUrl} className="w-full h-96 rounded border" title="Media preview" />
          </div>
        </div>
      )}
    </div>
  );
}
