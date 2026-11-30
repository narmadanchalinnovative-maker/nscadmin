'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { liveClassService } from '@/lib/services/liveClasses';
import { courseService } from '@/lib/services/courses';
import { batchService } from '@/lib/services/batches';
import { LiveClass, Course, Batch } from '@/types';
import { LiveClassCustomizerForm } from '@/components/admin/LiveClassCustomizerForm';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export default function EditLiveClassPage() {
  const router = useRouter();
  const params = useParams();
  const { adminUser } = useAuth();

  const [liveClass, setLiveClass] = useState<(LiveClass & { id: string }) | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);

  const liveClassId = params.id as string;

  useEffect(() => {
    async function fetchData() {
      try {
        const [liveClassRes, coursesRes, batchesRes] = await Promise.allSettled([
          liveClassService.get(liveClassId),
          courseService.list(1, 150),
          batchService.list(1, 150),
        ]);

        if (liveClassRes.status === 'fulfilled') {
          if (!liveClassRes.value) {
            toast.error('Live class not found');
            router.push('/admin/live-classes');
            return;
          }
          setLiveClass(liveClassRes.value);
        } else {
          console.error('Failed to fetch live class:', liveClassRes.reason);
          toast.error('Failed to load live class');
        }

        if (coursesRes.status === 'fulfilled') {
          setCourses(coursesRes.value.data || []);
        } else {
          console.error('Failed to fetch courses:', coursesRes.reason);
          toast.error('Failed to load courses');
        }

        if (batchesRes.status === 'fulfilled') {
          setBatches(batchesRes.value.data || []);
        } else {
          console.error('Failed to fetch batches:', batchesRes.reason);
          toast.error('Failed to load batches');
        }
      } catch (error) {
        console.error('Unexpected error fetching data:', error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [liveClassId, router]);

  const handleSubmit = async (formData: any) => {
    if (!adminUser?.uid || !liveClass) {
      toast.error('User not authenticated');
      return;
    }

    try {
      await liveClassService.update(liveClass.id, formData, adminUser.uid);
      toast.success('Live class customizations updated successfully!');
      router.refresh();
      router.push('/admin/live-classes');
    } catch (error: any) {
      console.error('Error updating live class:', error);
      toast.error(error.message || 'Failed to update live class');
      throw error;
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-12 h-12 text-orange-600 animate-spin" />
          <p className="text-gray-600 font-medium">Loading live class customizer...</p>
        </div>
      </div>
    );
  }

  if (!liveClass) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <LiveClassCustomizerForm
        initialData={liveClass}
        courses={courses}
        batches={batches}
        onSubmit={handleSubmit}
        isEdit={true}
      />
    </div>
  );
}
