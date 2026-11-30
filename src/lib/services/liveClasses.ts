import { LiveClass } from '@/types';
import { ApiService } from '../api-service';
import {
  createDocument,
  getDocument,
  updateDocument,
  deleteDocument,
  toggleStatus,
  listDocuments,
  searchDocuments,
} from '../firestore-service';

const COLLECTION_NAME = 'live_classes';

export interface LiveClassMessageItem {
  id: string;
  liveClassId: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  avatarUrl?: string;
  text: string;
  isTeacher: boolean;
  isPinned?: boolean;
  sentAt?: string | null;
  createdAt?: string | null;
  timestamp?: number | null;
}

export const liveClassService = {
  async create(data: Omit<LiveClass, 'id'>, userId: string) {
    return createDocument<LiveClass>(COLLECTION_NAME, data, userId);
  },

  async get(id: string) {
    return getDocument<LiveClass>(COLLECTION_NAME, id);
  },

  async update(id: string, data: Partial<LiveClass>, userId: string) {
    return updateDocument<LiveClass>(COLLECTION_NAME, id, data, userId);
  },

  async delete(id: string) {
    return deleteDocument(COLLECTION_NAME, id);
  },

  async toggleStatus(id: string, currentStatus: 'active' | 'inactive', userId: string) {
    return toggleStatus(COLLECTION_NAME, id, currentStatus, userId);
  },

  async list(page = 1, limit = 10, filters?: any) {
    return listDocuments<LiveClass>(
      COLLECTION_NAME,
      page,
      limit,
      filters as any,
      'createdAt',
      'desc'
    );
  },

  async search(searchTerm: string, page = 1, limit = 10) {
    return searchDocuments<LiveClass>(COLLECTION_NAME, 'title', searchTerm, page, limit);
  },

  async start(id: string, userId: string, meetingUrl?: string) {
    const isInHouse = meetingUrl === 'in-house-stream';
    const streamUrl = isInHouse
      ? `http://201.18.192.154:8888/live_${id}/index.m3u8`
      : '';
    return updateDocument<LiveClass>(COLLECTION_NAME, id, {
      status: 'live',
      sessionType: isInHouse ? 'in-house-stream' : 'zoom',
      isLive: true,
      meetingUrl: isInHouse ? '' : (meetingUrl || ''),
      streamUrl: streamUrl,
      startTime: new Date(),
    }, userId);
  },

  async stop(id: string, userId: string, recordingUrl?: string) {
    return updateDocument<LiveClass>(COLLECTION_NAME, id, {
      status: 'completed',
      isLive: false,
      recordingUrl: recordingUrl || '',
    }, userId);
  },

  async getMessages(id: string, limit = 300): Promise<{ messages: LiveClassMessageItem[]; viewerCount: number }> {
    const res = await ApiService.get(`/admin/data/live_classes/${id}/messages?limit=${limit}`);
    if (res?.success && Array.isArray(res.data)) {
      return {
        messages: res.data,
        viewerCount: typeof res.viewerCount === 'number' ? res.viewerCount : 0,
      };
    }
    return { messages: [], viewerCount: 0 };
  },

  async sendMessage(
    id: string,
    payload: {
      text: string;
      senderName?: string;
      senderRole?: string;
      isTeacher?: boolean;
      isPinned?: boolean;
    }
  ): Promise<LiveClassMessageItem> {
    const res = await ApiService.post(`/admin/data/live_classes/${id}/messages`, {
      text: payload.text,
      senderName: payload.senderName,
      senderRole: payload.senderRole || 'Faculty',
      isTeacher: payload.isTeacher !== false,
      isPinned: payload.isPinned === true,
    });
    if (!res?.success || !res?.data) {
      throw new Error(res?.message || res?.error || 'Failed to send message');
    }
    return res.data;
  },

  async pinMessage(id: string, messageId: string, isPinned: boolean): Promise<LiveClassMessageItem | null> {
    const res = await ApiService.put(`/admin/data/live_classes/${id}/messages/${messageId}`, { isPinned });
    if (!res?.success) {
      throw new Error(res?.message || 'Failed to update pin state');
    }
    return res.data || null;
  },

  async deleteMessage(id: string, messageId: string): Promise<void> {
    const res = await ApiService.delete(`/admin/data/live_classes/${id}/messages/${messageId}`);
    if (!res?.success) {
      throw new Error(res?.message || 'Failed to delete message');
    }
  },

  async clearChat(id: string): Promise<void> {
    const res = await ApiService.delete(`/admin/data/live_classes/${id}/messages/all`);
    if (!res?.success) {
      throw new Error(res?.message || 'Failed to clear chat');
    }
  },
};

export default liveClassService;
