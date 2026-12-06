'use client';

import { useCallback, useEffect, useState } from 'react';
import type { WhatsAppStoreData } from '@/lib/whatsapp/store';
import { ApiService } from '@/lib/api-service';
import { io } from 'socket.io-client';
import { toast } from 'sonner';

export function useWhatsAppCrm(autoRefreshMs = 0) {
  const [data, setData] = useState<WhatsAppStoreData | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const json = await ApiService.get('/admin/whatsapp/all');
      if (json?.success && json.data) {
        setData(json.data);
      }
    } catch (e: any) {
      if (!silent) toast.error(e?.message || 'Failed to load WhatsApp CRM');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  // Real-time Socket.IO subscription from VPS backend
  useEffect(() => {
    const socket = io({ path: '/socket.io', transports: ['websocket', 'polling'] });
    const onRealtimeUpdate = () => {
      reload(true);
    };
    socket.on('wa:message:new', onRealtimeUpdate);
    socket.on('wa:conversation:updated', onRealtimeUpdate);
    socket.on('wa:campaign:progress', onRealtimeUpdate);
    return () => {
      socket.off('wa:message:new', onRealtimeUpdate);
      socket.off('wa:conversation:updated', onRealtimeUpdate);
      socket.off('wa:campaign:progress', onRealtimeUpdate);
      socket.disconnect();
    };
  }, [reload]);

  useEffect(() => {
    if (!autoRefreshMs) return;
    const id = setInterval(() => reload(true), autoRefreshMs);
    return () => clearInterval(id);
  }, [autoRefreshMs, reload]);

  const mutate = useCallback(
    async (payload: Record<string, any>, successMsg?: string) => {
      const json = await ApiService.post('/admin/whatsapp/action', payload);
      if (!json?.success) {
        toast.error(json?.error || json?.message || 'Action failed');
        return null;
      }
      if (successMsg) toast.success(successMsg);
      await reload(true);
      return json;
    },
    [reload]
  );

  return { data, loading, reload, mutate };
}
