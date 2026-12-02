'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Camera, Users, BarChart3, Radio } from 'lucide-react';
import { toast } from 'sonner';
import { liveClassService } from '@/lib/services/liveClasses';
import { LiveClass } from '@/types';
import { useAuth } from '@/lib/auth-context';
import LiveClassChatPanel from '@/components/admin/LiveClassChatPanel';
import ObsStudioPanel from '@/components/admin/ObsStudioPanel';
import ProBrowserStudio from '@/components/admin/studio/ProBrowserStudio';
import { toPortalHref } from '@/lib/rbac';

export default function LiveStudioPage() {
  const { adminUser } = useAuth();
  const params = useParams();
  const id = params.id as string;

  const [session, setSession] = useState<LiveClass | null>(null);
  const [studioMode, setStudioMode] = useState<'browser' | 'obs'>('browser');
  const [isStreaming, setIsStreaming] = useState(false);
  const [obsIsLive, setObsIsLive] = useState(false);
  const [viewerCount, setViewerCount] = useState(0);

  useEffect(() => {
    async function fetchSession() {
      try {
        const data = await liveClassService.get(id);
        if (data) {
          setSession(data);
          if (data.meetingUrl === 'obs-studio') {
            setStudioMode('obs');
          }
        }
      } catch {
        toast.error('Failed to load live class details');
      }
    }
    fetchSession();
  }, [id]);

  if (!session) {
    return <div className="flex h-screen items-center justify-center">Loading Studio...</div>;
  }

  return (
    <div className="flex flex-col lg:flex-row h-[calc(100vh-100px)] gap-4 p-4 bg-gray-50 rounded-xl">
      {/* LEFT SIDE: PRO STUDIO / OBS STUDIO */}
      <div className="flex-1 flex flex-col gap-3 min-w-0 min-h-0">
        <div className="flex justify-between items-center bg-white p-3.5 rounded-xl border border-gray-200 shadow-sm flex-wrap gap-3">
          <div>
            <h1 className="text-lg font-bold text-gray-900">{session.title}</h1>
            <p className="text-xs text-gray-500">Pro Broadcast Studio Environment</p>
          </div>
          <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setStudioMode('browser')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                studioMode === 'browser' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Camera size={14} />
              <span>Pro Browser Studio</span>
            </button>
            <button
              type="button"
              onClick={() => setStudioMode('obs')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                studioMode === 'obs' ? 'bg-indigo-600 text-white shadow-xs' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Radio size={14} />
              <span>OBS Studio</span>
            </button>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              href={toPortalHref(`/admin/live-classes/${id}/analytics`, adminUser)}
              className="flex items-center gap-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 px-3 py-1.5 rounded-lg border border-blue-200 text-xs font-bold transition shadow-sm"
            >
              <BarChart3 size={15} />
              <span>Analytics</span>
            </Link>
            <div className="flex items-center gap-1 text-gray-600 bg-gray-100 px-3 py-1.5 rounded-lg">
              <Users size={15} />
              <span className="text-xs font-medium">{viewerCount}</span>
            </div>
            {isStreaming || obsIsLive ? (
              <div className="flex items-center gap-1.5 bg-red-50 text-red-600 px-3 py-1.5 rounded-lg border border-red-200 text-xs font-bold animate-pulse">
                <span className="w-2 h-2 rounded-full bg-red-600" />
                LIVE
              </div>
            ) : (
              <div className="flex items-center gap-1.5 bg-gray-100 text-gray-500 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-bold">
                OFFLINE
              </div>
            )}
          </div>
        </div>

        {studioMode === 'obs' ? (
          <ObsStudioPanel liveClassId={id} onLiveStateChange={setObsIsLive} />
        ) : (
          <ProBrowserStudio
            liveClassId={id}
            session={session}
            onLiveStateChange={setIsStreaming}
            onViewerCountChange={setViewerCount}
          />
        )}
      </div>

      {/* RIGHT SIDE: LIVE CHAT */}
      <div className="w-full lg:w-80 flex flex-col min-h-[320px] lg:min-h-0">
        <LiveClassChatPanel
          liveClassId={id}
          instructorName={session.instructor}
          onViewerCountChange={setViewerCount}
          className="flex-1 min-h-0"
        />
      </div>
    </div>
  );
}
