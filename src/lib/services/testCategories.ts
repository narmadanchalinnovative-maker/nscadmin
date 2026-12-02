import { TestCategory } from '@/types';
import { ApiService } from '../api-service';
import {
  createDocument,
  updateDocument,
  deleteDocument,
  listDocuments,
} from '../firestore-service';

export const testCategoryService = {
  async list(): Promise<TestCategory[]> {
    try {
      const res: any = await ApiService.get('/test-categories');
      if (res && res.data && Array.isArray(res.data) && res.data.length > 0) {
        return res.data;
      }
    } catch (e) {
      console.warn('[testCategoryService.list] API fallback to Firestore:', e);
    }

    try {
      const fsRes = await listDocuments<TestCategory>('test_categories', 1, 100);
      if (fsRes.data && fsRes.data.length > 0) {
        return fsRes.data;
      }
    } catch (_) {}

    // Default fallback seed categories
    return [
      { id: 'cat_1', name: 'Full Length Mocks', order: 1, status: 'active' },
      { id: 'cat_2', name: 'Subject-wise', order: 2, status: 'active' },
      { id: 'cat_3', name: 'PYQ Series', order: 3, status: 'active' },
      { id: 'cat_4', name: 'Speed Tests', order: 4, status: 'active' },
    ];
  },

  async get(id: string): Promise<TestCategory | null> {
    try {
      const res: any = await ApiService.get(`/test-categories/${id}`);
      return res?.data || null;
    } catch (_) {
      return null;
    }
  },

  async create(data: Omit<TestCategory, 'id'>, userId = 'admin'): Promise<TestCategory> {
    // 1. VPS backend API call
    let created: any = null;
    try {
      const res: any = await ApiService.post('/test-categories', data);
      created = res?.data;
    } catch (e) {
      console.error('[testCategoryService.create] VPS Error:', e);
    }

    // 2. Dual write to Firestore so Flutter app has real-time listeners & offline cache
    try {
      const fsPayload = {
        name: data.name,
        description: data.description || null,
        order: data.order || 0,
        status: data.status || 'active',
      };
      await createDocument('test_categories', fsPayload, userId);
    } catch (fsErr) {
      console.warn('[testCategoryService.create] Firestore sync error:', fsErr);
    }

    return created || { ...data, id: Date.now().toString() };
  },

  async update(id: string, data: Partial<TestCategory>, userId = 'admin'): Promise<void> {
    try {
      await ApiService.put(`/test-categories/${id}`, data);
    } catch (e) {
      console.error('[testCategoryService.update] VPS Error:', e);
    }

    try {
      await updateDocument('test_categories', id, data as any, userId);
    } catch (fsErr) {
      console.warn('[testCategoryService.update] Firestore sync error:', fsErr);
    }
  },

  async delete(id: string): Promise<void> {
    try {
      await ApiService.delete(`/test-categories/${id}`);
    } catch (e) {
      console.error('[testCategoryService.delete] VPS Error:', e);
    }

    try {
      await deleteDocument('test_categories', id);
    } catch (fsErr) {
      console.warn('[testCategoryService.delete] Firestore sync error:', fsErr);
    }
  },
};
