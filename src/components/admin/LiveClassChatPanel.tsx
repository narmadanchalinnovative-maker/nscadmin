'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { MessageSquare, Pin, PinOff, Send, Trash2, Wifi, WifiOff, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { liveClassService, LiveClassMessageItem } from '@/lib/services/liveClasses';
import { useAuth } from '@/lib/auth-context';

interface LiveClassChatPanelProps {
  liveClassId: string;
  instructorName?: string;
  className?: string;
  onViewerCountChange?: (count: number) => void;
}

function getSocketBaseUrl(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const envUrl = process.env.NEXT_PUBLIC_API_URL;
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl.replace(/\/api\/?$/, '').replace(/\/$/, '');
  }
  if (window.location.protocol === 'http:') {
    return 'http://201.18.192.154:3001';
  }
  return undefined;
}

function formatMessageTime(msg: LiveClassMessageItem): string {
  const raw = msg.sentAt || msg.createdAt || msg.timestamp;
  if (!raw) return '';
  const d = new Date(raw as any);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function LiveClassChatPanel({
  liveClassId,
  instructorName,
  className = '',
  onViewerCountChange,
}: LiveClassChatPanelProps) {
  const { adminUser } = useAuth();
  const [messages, setMessages] = useState<LiveClassMessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [socketConnected, setSocketConnected] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<Socket | null>(null);
  const onViewerCountRef = useRef(onViewerCountChange);

  useEffect(() => {
    onViewerCountRef.current = onViewerCountChange;
  }, [onViewerCountChange]);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      const el = scrollContainerRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    });
  }, []);

  const isNearBottom = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  }, []);

  const fetchHistory = useCallback(async (isInitial = false) => {
    if (!liveClassId) return;
    try {
      const wasBottom = isInitial || isNearBottom();
      const { messages: list, viewerCount } = await liveClassService.getMessages(liveClassId);
      setMessages(list);
      onViewerCountRef.current?.(viewerCount);
      if (wasBottom) {
        scrollToBottom();
      }
    } catch (e) {
      console.warn('Failed to fetch live class chat:', e);
    } finally {
      if (isInitial) setLoading(false);
    }
  }, [liveClassId, isNearBottom, scrollToBottom]);

  useEffect(() => {
    if (!liveClassId) return;
    setLoading(true);
    fetchHistory(true);

    const target = getSocketBaseUrl();
    const socket = target
      ? io(target, {
          path: '/socket.io',
          transports: ['websocket', 'polling'],
          reconnectionAttempts: 15,
          reconnectionDelay: 1500,
        })
      : io({
          path: '/socket.io',
          transports: ['websocket', 'polling'],
          reconnectionAttempts: 15,
          reconnectionDelay: 1500,
        });

    socketRef.current = socket;

    const joinRoom = () => {
      setSocketConnected(true);
      socket.emit('join_live_class', {
        liveClassId,
        role: 'admin',
        userId: adminUser?.uid || 'admin',
      });
    };

    socket.on('connect', joinRoom);
    socket.on('disconnect', () => setSocketConnected(false));

    const handleIncomingMessage = (incoming: LiveClassMessageItem) => {
      const msgClassId = incoming?.liveClassId || (incoming as any)?.classId;
      if (msgClassId !== liveClassId || !incoming?.id) return;
      const shouldScroll = isNearBottom();
      setMessages((prev) => {
        if (prev.some((m) => m.id === incoming.id)) return prev;
        return [...prev, incoming];
      });
      if (shouldScroll) scrollToBottom();
    };

    const handleMessageUpdated = (updated: LiveClassMessageItem) => {
      const msgClassId = updated?.liveClassId || (updated as any)?.classId;
      if (msgClassId !== liveClassId || !updated?.id) return;
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id === updated.id) return updated;
          if (updated.isPinned && m.isPinned) return { ...m, isPinned: false };
          return m;
        })
      );
    };

    const handleMessageDeleted = (payload: { liveClassId?: string; messageId?: string; id?: string }) => {
      if (payload?.liveClassId !== liveClassId) return;
      const targetId = payload.messageId || payload.id;
      if (!targetId) return;
      setMessages((prev) => prev.filter((m) => m.id !== targetId));
    };

    const handleChatCleared = (payload: { liveClassId?: string }) => {
      if (payload?.liveClassId !== liveClassId) return;
      setMessages([]);
    };

    const handleViewers = (payload: { liveClassId?: string; count?: number }) => {
      if (payload?.liveClassId !== liveClassId) return;
      if (typeof payload.count === 'number') {
        onViewerCountRef.current?.(payload.count);
      }
    };

    socket.on('live_class_message', handleIncomingMessage);
    socket.on(`live_class_message_${liveClassId}`, handleIncomingMessage);
    socket.on('live_class_message_updated', handleMessageUpdated);
    socket.on('live_class_message_deleted', handleMessageDeleted);
    socket.on('live_class_chat_cleared', handleChatCleared);
    socket.on('live_class_viewers', handleViewers);

    // Lightweight background sync fallback (in case socket is reconnecting)
    const fallbackPoll = setInterval(() => {
      if (!socket.connected) {
        fetchHistory(false);
      }
    }, 3500);

    return () => {
      clearInterval(fallbackPoll);
      socket.emit('leave_live_class', { liveClassId });
      socket.off('connect', joinRoom);
      socket.off('live_class_message', handleIncomingMessage);
      socket.off(`live_class_message_${liveClassId}`, handleIncomingMessage);
      socket.off('live_class_message_updated', handleMessageUpdated);
      socket.off('live_class_message_deleted', handleMessageDeleted);
      socket.off('live_class_chat_cleared', handleChatCleared);
      socket.off('live_class_viewers', handleViewers);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [liveClassId, adminUser?.uid, fetchHistory, isNearBottom, scrollToBottom]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || sending) return;

    const senderName =
      (adminUser?.role === 'faculty' ? adminUser?.name?.trim() : '') ||
      instructorName?.trim() ||
      'Faculty';

    setSending(true);
    setChatInput('');
    try {
      const created = await liveClassService.sendMessage(liveClassId, {
        text: trimmed,
        senderName,
        senderRole: 'Faculty',
        isTeacher: true,
      });
      setMessages((prev) => {
        if (prev.some((m) => m.id === created.id)) return prev;
        return [...prev, created];
      });
      scrollToBottom();
    } catch (err: any) {
      setChatInput(trimmed);
      toast.error(err?.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleTogglePin = async (msg: LiveClassMessageItem) => {
    try {
      await liveClassService.pinMessage(liveClassId, msg.id, !msg.isPinned);
      toast.success(msg.isPinned ? 'Message unpinned' : 'Message pinned for students');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update pin');
    }
  };

  const handleDelete = async (msgId: string) => {
    try {
      await liveClassService.deleteMessage(liveClassId, msgId);
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
      toast.success('Message deleted');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete message');
    }
  };

  const handleClearAll = async () => {
    if (messages.length === 0) return;
    if (!window.confirm('Clear all chat messages for this live class?')) return;
    try {
      await liveClassService.clearChat(liveClassId);
      setMessages([]);
      toast.success('Live chat cleared');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to clear chat');
    }
  };

  const pinnedMessage = messages.find((m) => m.isPinned);

  return (
    <div className={`bg-white rounded-xl border border-gray-200 shadow-sm flex flex-col overflow-hidden ${className}`}>
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between gap-2 bg-white">
        <div className="flex items-center gap-2">
          <MessageSquare size={18} className="text-blue-600" />
          <h2 className="font-semibold text-gray-800 text-sm">Live Chat</h2>
          <span className="text-xs font-medium bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
            {messages.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span
            title={socketConnected ? 'Real-time Socket Connected' : 'Syncing via API fallback'}
            className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${
              socketConnected
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-amber-50 text-amber-700 border border-amber-200'
            }`}
          >
            {socketConnected ? <Wifi size={11} /> : <WifiOff size={11} />}
            {socketConnected ? 'Live' : 'Sync'}
          </span>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              title="Clear all messages"
              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Pinned Banner */}
      {pinnedMessage && (
        <div className="px-3 py-2 bg-amber-50 border-b border-amber-200 flex items-start justify-between gap-2">
          <div className="flex items-start gap-1.5 min-w-0">
            <Pin size={13} className="text-amber-600 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-900 truncate">
              <span className="font-semibold">{pinnedMessage.senderName}: </span>
              {pinnedMessage.text}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleTogglePin(pinnedMessage)}
            className="text-amber-700 hover:text-amber-900 shrink-0"
            title="Unpin"
          >
            <PinOff size={13} />
          </button>
        </div>
      )}

      {/* Messages List */}
      <div
        ref={scrollContainerRef}
        className="flex-1 p-3.5 overflow-y-auto flex flex-col gap-2.5 bg-slate-50/40"
      >
        {loading ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400 gap-2">
            <Loader2 size={20} className="animate-spin text-blue-500" />
            <span className="text-xs">Loading live chat...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center text-gray-400 text-xs my-auto px-4">
            No messages yet.<br />Student questions and your replies will appear here live!
          </div>
        ) : (
          messages.map((msg) => {
            const isFaculty = msg.isTeacher;
            return (
              <div key={msg.id} className="group flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`text-xs font-bold truncate ${
                        isFaculty ? 'text-blue-700' : 'text-gray-800'
                      }`}
                    >
                      {isFaculty && msg.senderName?.trim().toLowerCase() === 'admin'
                        ? 'Faculty'
                        : msg.senderName}
                    </span>
                    {isFaculty && (
                      <span className="text-[10px] font-bold bg-blue-600 text-white px-1.5 py-0.5 rounded">
                        Faculty
                      </span>
                    )}
                    <span className="text-[10px] text-gray-400 shrink-0">
                      {formatMessageTime(msg)}
                    </span>
                  </div>

                  {/* Moderation controls on hover */}
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleTogglePin(msg)}
                      title={msg.isPinned ? 'Unpin message' : 'Pin message'}
                      className={`p-1 rounded hover:bg-amber-100 ${
                        msg.isPinned ? 'text-amber-600' : 'text-gray-400 hover:text-amber-600'
                      }`}
                    >
                      <Pin size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(msg.id)}
                      title="Delete message"
                      className="p-1 rounded text-gray-400 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
                <p
                  className={`text-sm p-2.5 rounded-lg mt-1 border break-words ${
                    isFaculty
                      ? 'bg-blue-50/90 text-slate-900 border-blue-200'
                      : 'bg-white text-gray-800 border-gray-200'
                  }`}
                >
                  {msg.text}
                </p>
              </div>
            );
          })
        )}
      </div>

      {/* Input Form */}
      <form onSubmit={handleSend} className="p-3 border-t border-gray-100 bg-white flex gap-2">
        <input
          type="text"
          placeholder="Reply as Faculty to all students..."
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          disabled={sending}
          className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={sending || !chatInput.trim()}
          className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center justify-center"
        >
          {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
        </button>
      </form>
    </div>
  );
}
