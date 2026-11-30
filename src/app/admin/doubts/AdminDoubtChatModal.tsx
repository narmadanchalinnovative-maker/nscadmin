import { useState, useEffect, useRef, useCallback } from 'react';
import { ApiService } from '@/lib/api-service';
import { sendDoubtMessage, uploadChatMedia, updateDoubtPresence } from '@/lib/firestore-service';
import { useAuth } from '@/lib/auth-context';
import { X, Send, Image as ImageIcon, Video, Loader2, PlayCircle, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { normalizeMediaUrl } from '@/lib/media';

interface Message {
  id: string;
  text: string;
  mediaUrl?: string | null;
  mediaType?: 'image' | 'video' | null;
  senderId: string;
  senderName: string;
  createdAt: any;
}

export default function AdminDoubtChatModal({ doubt, onClose }: { doubt: any, onClose: () => void }) {
  const { adminUser } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState('');
  const [isStudentLive, setIsStudentLive] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewMediaUrl, setPreviewMediaUrl] = useState<string | null>(null);

  // 1. Fetch messages from VPS REST API (initial & fallback)
  const fetchMessages = useCallback(async () => {
    if (!doubt?.id) return;
    try {
      const res = await ApiService.get(`/admin/data/doubts/${doubt.id}/messages`);
      const list = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      setMessages(list);
      setTimeout(() => {
        if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      }, 100);
    } catch (e) {
      console.warn('Error fetching doubt messages:', e);
    }
  }, [doubt?.id]);

  // 1b. Fetch Student Live Presence from VPS Backend
  const fetchPresence = useCallback(async () => {
    if (!doubt?.id) return;
    try {
      const res = await ApiService.get(`/app-data/doubts/${doubt.id}/presence`);
      if (res && res.success !== false) {
        const live = res.isStudentLive ?? res.data?.isStudentLive ?? res.studentInChat ?? false;
        setIsStudentLive(Boolean(live));
      }
    } catch (e) {
      console.warn('Error fetching doubt presence:', e);
    }
  }, [doubt?.id]);

  // 2. Real-time sync with Firestore & periodic fallback
  useEffect(() => {
    fetchMessages();
    fetchPresence();

    let unsubscribeMessages: (() => void) | undefined;
    let unsubscribeDoubtDoc: (() => void) | undefined;

    // Attach real-time Firestore listeners for 0ms delivery
    (async () => {
      try {
        const { db } = await import('@/lib/firebase');
        const { collection, query, orderBy, onSnapshot, doc } = await import('firebase/firestore');

        if (db && doubt?.id) {
          // Real-time messages stream
          const q = query(
            collection(db, 'doubts', doubt.id, 'messages'),
            orderBy('createdAt', 'asc')
          );
          unsubscribeMessages = onSnapshot(q, (snapshot) => {
            const list: Message[] = snapshot.docs.map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                text: d.text || '',
                mediaUrl: d.mediaUrl || d.imageUrl || null,
                mediaType: d.mediaType || (d.mediaUrl?.match(/\.(mp4|mov|avi|webm)$/i) ? 'video' : (d.mediaUrl ? 'image' : null)),
                senderId: d.senderId || '',
                senderName: d.senderName || 'Student',
                createdAt: d.createdAt,
              };
            });
            if (list.length > 0) {
              setMessages(list);
              setTimeout(() => {
                if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
              }, 100);
            }
          });

          // Real-time student live presence listener
          const doubtRef = doc(db, 'doubts', doubt.id);
          unsubscribeDoubtDoc = onSnapshot(doubtRef, (docSnap) => {
            if (docSnap.exists()) {
              const data = docSnap.data();
              const inChat = data.studentInChat === true;
              const lastSeen = data.studentLastSeen?.toDate ? data.studentLastSeen.toDate() : null;
              // Check if updated within last 60 seconds
              const isRecent = lastSeen ? (Date.now() - lastSeen.getTime()) < 60000 : false;
              if (inChat && isRecent) {
                setIsStudentLive(true);
              }
            }
          });
        }
      } catch (err) {
        console.warn('Firestore live listener note:', err);
      }
    })();

    // Fallback polling every 2.5s for messages and presence
    const interval = setInterval(() => {
      fetchMessages();
      fetchPresence();
    }, 2500);

    return () => {
      clearInterval(interval);
      if (unsubscribeMessages) unsubscribeMessages();
      if (unsubscribeDoubtDoc) unsubscribeDoubtDoc();
    };
  }, [doubt?.id, fetchMessages, fetchPresence]);

  // 3. Admin Presence Management (Heartbeat & Join/Leave)
  useEffect(() => {
    if (!doubt?.id) return;

    // Notify backend and Firestore that Admin is in chat
    updateDoubtPresence(doubt.id, 'admin', true);
    fetchPresence();

    const heartbeat = setInterval(() => {
      updateDoubtPresence(doubt.id, 'admin', true);
      fetchPresence();
    }, 5000);

    return () => {
      clearInterval(heartbeat);
      updateDoubtPresence(doubt.id, 'admin', false);
    };
  }, [doubt?.id, fetchPresence]);

  // 4. Send Text Message
  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!text.trim()) return;
    const msg = text;
    setText('');
    try {
      await sendDoubtMessage(
        doubt.id,
        msg,
        undefined,
        undefined,
        adminUser?.displayName || adminUser?.email?.split('@')[0] || 'Admin Faculty'
      );
      await fetchMessages();
    } catch (err) {
      toast.error('Failed to send message');
      setText(msg);
    }
  };

  // 5. Send Media (Image or Video)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (fileInputRef.current) fileInputRef.current.value = '';

    const isVid = file.type.startsWith('video/');
    setUploading(true);
    setUploadProgressText(isVid ? 'Uploading video clip...' : 'Uploading image...');

    try {
      const mediaType: 'video' | 'image' = isVid ? 'video' : 'image';
      const url = await uploadChatMedia(doubt.id, file);

      await sendDoubtMessage(
        doubt.id,
        '',
        url,
        mediaType,
        adminUser?.displayName || adminUser?.email?.split('@')[0] || 'Admin Faculty'
      );
      toast.success(isVid ? 'Video sent successfully' : 'Image sent successfully');
      await fetchMessages();
    } catch (err: any) {
      console.error('Chat media upload failed:', err);
      toast.error(err?.message || 'Failed to upload media file');
    } finally {
      setUploading(false);
      setUploadProgressText('');
    }
  };

  const triggerFilePick = (video: boolean) => {
    if (fileInputRef.current) {
      fileInputRef.current.accept = video ? 'video/*' : 'image/*';
      fileInputRef.current.click();
    }
  };

  if (!doubt) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-2xl h-[85vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden m-4 border border-gray-100">
        
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100 bg-slate-50/80 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="font-bold text-gray-900 text-base">
                  {doubt.userName || 'Student'}
                </h3>
                {/* Real-time Live Status Badge */}
                {isStudentLive ? (
                  <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-xs">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    <span>Live in Chat</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-50 text-red-600 border border-red-200">
                    <span className="w-2 h-2 rounded-full bg-red-500"></span>
                    <span>Offline</span>
                  </div>
                )}
              </div>
              <p className="text-xs text-gray-500 font-medium mt-0.5">
                {[doubt.courseName, doubt.subjectName, doubt.chapterName, doubt.lectureName]
                  .filter(Boolean)
                  .join(' • ') || 'General Doubt'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-700 rounded-full hover:bg-gray-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Original Doubt Banner */}
        <div className="px-5 py-3 bg-amber-50/70 border-b border-amber-100/80">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
            Original Student Doubt:
          </p>
          <p className="text-sm text-amber-950 mt-1 font-medium leading-relaxed">
            {doubt.doubtText}
          </p>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/50" ref={scrollRef}>
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-400 space-y-2">
              <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-lg">
                💬
              </div>
              <p className="text-sm font-medium text-gray-600">No messages exchanged yet</p>
              <p className="text-xs text-gray-400">Send an explanation, photo or video clip to assist the student.</p>
            </div>
          ) : (
            messages.map((msg) => {
              const isAdmin = msg.senderId === 'admin' || msg.senderId === adminUser?.uid;
              const formattedTime = msg.createdAt?.toDate
                ? new Date(msg.createdAt.toDate()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : (msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '');

              return (
                <div key={msg.id} className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'}`}>
                  {/* Sender Header */}
                  <div className={`text-xs text-gray-500 mb-1 px-1 flex items-center gap-1.5 ${isAdmin ? 'flex-row-reverse' : ''}`}>
                    <span className="font-semibold text-gray-700">{isAdmin ? 'Faculty (You)' : (msg.senderName || 'Student')}</span>
                    {isAdmin && (
                      <span className="bg-blue-100 text-blue-700 text-[10px] px-1.5 py-0.2 rounded font-bold">
                        FACULTY
                      </span>
                    )}
                  </div>

                  {/* Bubble Container */}
                  <div
                    className={`max-w-[78%] rounded-2xl p-3 shadow-xs ${
                      isAdmin
                        ? 'bg-blue-600 text-white rounded-tr-xs'
                        : 'bg-white text-gray-900 rounded-tl-xs border border-gray-200'
                    }`}
                  >
                    {/* Image Attachment */}
                    {msg.mediaUrl && msg.mediaType === 'image' && (
                      <div className="mb-2">
                        <img
                          src={normalizeMediaUrl(msg.mediaUrl)}
                          alt="attachment"
                          onClick={() => setPreviewMediaUrl(normalizeMediaUrl(msg.mediaUrl))}
                          className="rounded-xl max-h-60 max-w-full object-cover cursor-pointer hover:opacity-95 transition-opacity"
                        />
                      </div>
                    )}

                    {/* Video Attachment */}
                    {msg.mediaUrl && msg.mediaType === 'video' && (
                      <div className="mb-2 rounded-xl overflow-hidden bg-black max-w-full">
                        <video
                          src={normalizeMediaUrl(msg.mediaUrl)}
                          controls
                          playsInline
                          preload="metadata"
                          className="max-h-56 w-full rounded-xl bg-black"
                        />
                      </div>
                    )}

                    {/* Text content */}
                    {msg.text && (
                      <p className="text-sm whitespace-pre-wrap leading-relaxed">
                        {msg.text}
                      </p>
                    )}
                  </div>

                  {/* Timestamp */}
                  <div className="text-[10px] text-gray-400 mt-1 px-1">
                    {formattedTime}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Uploading Notification Bar */}
        {uploading && (
          <div className="px-4 py-2 bg-blue-50 border-t border-blue-100 flex items-center gap-2 text-xs font-semibold text-blue-700 animate-pulse">
            <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            <span>{uploadProgressText || 'Uploading media...'}</span>
          </div>
        )}

        {/* Input Area */}
        <form onSubmit={handleSend} className="p-3 bg-white border-t border-gray-100 flex items-end gap-2">
          <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileUpload} />

          {/* Attachment Controls (Image & Video) */}
          <div className="flex gap-1 pb-1">
            <button
              type="button"
              title="Attach Image"
              onClick={() => triggerFilePick(false)}
              disabled={uploading}
              className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-full transition-colors disabled:opacity-50"
            >
              <ImageIcon className="w-5 h-5" />
            </button>
            <button
              type="button"
              title="Attach Video Clip"
              onClick={() => triggerFilePick(true)}
              disabled={uploading}
              className="p-2 text-gray-500 hover:text-purple-600 hover:bg-purple-50 rounded-full transition-colors disabled:opacity-50"
            >
              <Video className="w-5 h-5" />
            </button>
          </div>

          {/* Text Input */}
          <div className="flex-1 bg-gray-50 rounded-xl border border-gray-200 overflow-hidden focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500 transition-all">
            <textarea
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Type your explanation or response... (Press Enter to send)"
              className="w-full bg-transparent border-none focus:ring-0 text-sm px-4 py-3 text-gray-900 resize-none max-h-24"
            />
          </div>

          {/* Send Button */}
          {uploading ? (
            <div className="p-3 text-blue-600">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
          ) : (
            <button
              type="submit"
              disabled={!text.trim()}
              className="p-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:hover:bg-blue-600 shadow-xs"
            >
              <Send className="w-5 h-5" />
            </button>
          )}
        </form>
      </div>

      {/* Full-Screen Image Lightbox Preview */}
      {previewMediaUrl && (
        <div
          className="fixed inset-0 z-60 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 cursor-pointer"
          onClick={() => setPreviewMediaUrl(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh]">
            <img src={previewMediaUrl} alt="Preview" className="max-h-[85vh] rounded-xl object-contain shadow-2xl" />
            <button
              onClick={() => setPreviewMediaUrl(null)}
              className="absolute top-2 right-2 p-2 bg-black/60 text-white rounded-full hover:bg-black/90 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
