'use client';

import { useState, useEffect } from 'react';
import { listDocuments, updateDocument } from '@/lib/firestore-service';
import { useAuth } from '@/lib/auth-context';
import { Loader2, MessageCircleQuestion, CheckCircle2, Circle, MessageSquare } from 'lucide-react';
import { toast } from 'sonner';
import AdminDoubtChatModal from './AdminDoubtChatModal';

interface Doubt {
  id: string;
  userId: string;
  userName: string;
  batchId?: string;
  courseId?: string;
  courseName?: string;
  subjectId?: string;
  subjectName?: string;
  chapterId?: string;
  chapterName?: string;
  lectureId?: string;
  lectureName?: string;
  doubtText: string;
  status: string;
  hasUnreadAdmin?: boolean;
  createdAt: any;
  createdDate?: string;
  timeStr?: string;
}

export default function DoubtsPage() {
  const { adminUser } = useAuth();
  const [doubts, setDoubts] = useState<Doubt[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDoubt, setSelectedDoubt] = useState<Doubt | null>(null);

  useEffect(() => {
    fetchDoubts();
  }, []);

  const fetchDoubts = async () => {
    try {
      const response = await listDocuments<Doubt>('doubts', 1, 100, undefined, 'createdAt', 'desc');
      const sorted = (response.data || []).sort((a, b) => {
        const timeA = new Date(a.createdAt?.toDate ? a.createdAt.toDate() : (a.createdAt || a.createdDate || a.timeStr || 0)).getTime();
        const timeB = new Date(b.createdAt?.toDate ? b.createdAt.toDate() : (b.createdAt || b.createdDate || b.timeStr || 0)).getTime();
        return timeB - timeA;
      });
      setDoubts(sorted);
    } catch (error) {
      console.error('Error fetching doubts:', error);
      toast.error('Failed to load doubts');
    } finally {
      setLoading(false);
    }
  };

  const toggleStatus = async (doubtId: string, currentStatus: string) => {
    if (!adminUser?.uid) return;
    
    const newStatus = currentStatus === 'open' ? 'resolved' : 'open';
    const originalDoubts = [...doubts];
    
    // Optimistic update
    setDoubts(doubts.map(d => d.id === doubtId ? { ...d, status: newStatus } : d));
    
    try {
      await updateDocument('doubts', doubtId, { status: newStatus }, adminUser.uid);
      toast.success('Doubt status updated');
    } catch (error) {
      // Revert on error
      setDoubts(originalDoubts);
      toast.error('Failed to update status');
    }
  };

  if (loading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
            <MessageCircleQuestion className="w-8 h-8 text-blue-600" />
            Student Doubts
          </h1>
          <p className="mt-2 text-gray-600">
            View and manage doubts asked by students.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-600">
            <thead className="bg-slate-50 text-slate-600 font-medium">
              <tr>
                <th className="px-6 py-4">Student</th>
                <th className="px-6 py-4">Course / Subject</th>
                <th className="px-6 py-4">Chapter / Lecture</th>
                <th className="px-6 py-4 w-1/3">Doubt</th>
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {doubts.map((doubt) => (
                <tr key={doubt.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap font-medium text-gray-900 cursor-pointer" onClick={() => setSelectedDoubt(doubt)}>
                    <div className="font-semibold text-slate-900">{doubt.userName || 'Unknown'}</div>
                    {doubt.batchId && (
                      <div className="text-[11px] text-slate-400">Batch: {doubt.batchId}</div>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {doubt.courseName ? (
                      <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full inline-block mb-1">
                        {doubt.courseName}
                      </span>
                    ) : null}
                    <div className="text-sm text-blue-600 font-medium">
                      {doubt.subjectName || (!doubt.courseName ? 'General Doubt' : '—')}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {doubt.chapterName ? (
                      <div className="text-xs text-slate-600 font-medium mb-0.5">
                        📂 {doubt.chapterName}
                      </div>
                    ) : null}
                    {doubt.lectureName ? (
                      <div className="text-xs text-purple-700 font-medium">
                        ▶ {doubt.lectureName}
                      </div>
                    ) : (
                      !doubt.chapterName && <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-gray-700 whitespace-pre-wrap">{doubt.doubtText}</p>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-500 cursor-pointer" onClick={() => setSelectedDoubt(doubt)}>
                    {(() => {
                      const raw = doubt.createdAt?.toDate
                        ? doubt.createdAt.toDate()
                        : (doubt.createdAt || doubt.createdDate || doubt.timeStr);
                      return raw ? new Date(raw).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A';
                    })()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => setSelectedDoubt(doubt)}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-full transition-colors relative"
                        title="Open Chat"
                      >
                        <MessageSquare className="w-4 h-4" />
                        {doubt.hasUnreadAdmin && (
                          <span className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full border border-white" />
                        )}
                      </button>
                      <button
                      onClick={() => toggleStatus(doubt.id, doubt.status)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                        doubt.status === 'resolved'
                          ? 'bg-green-100 text-green-700 hover:bg-green-200'
                          : 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                      }`}
                    >
                      {doubt.status === 'resolved' ? (
                        <><CheckCircle2 className="w-3.5 h-3.5" /> Resolved</>
                      ) : (
                        <><Circle className="w-3.5 h-3.5" /> Open</>
                      )}
                    </button>
                    </div>
                  </td>
                </tr>
              ))}
              {doubts.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                    No doubts found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      
      {selectedDoubt && (
        <AdminDoubtChatModal doubt={selectedDoubt} onClose={() => setSelectedDoubt(null)} />
      )}
    </div>
  );
}
