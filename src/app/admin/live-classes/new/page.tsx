'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { liveClassService } from '@/lib/services/liveClasses';
import { courseService } from '@/lib/services/courses';
import { batchService } from '@/lib/services/batches';
import { Course, Batch } from '@/types';
import { LiveClassCustomizerForm } from '@/components/admin/LiveClassCustomizerForm';
import { toast } from 'sonner';

export default function CreateLiveClassPage() {
  const router = useRouter();
  const { adminUser } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);

  useEffect(() => {
    async function fetchData() {
      try {
        const [coursesRes, batchesRes] = await Promise.allSettled([
          courseService.list(1, 150),
          batchService.list(1, 150),
        ]);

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
        console.error('Unexpected error fetching courses/batches:', error);
      }
    }
    fetchData();
  }, []);

  const handleSubmit = async (formData: any) => {
    if (!adminUser?.uid) {
      toast.error('User not authenticated');
      return;
    }

    try {
      await liveClassService.create(formData, adminUser.uid);
      toast.success('Live class and theme created successfully!');
      router.push('/admin/live-classes');
    } catch (error: any) {
      console.error('Error creating live class:', error);
      toast.error(error.message || 'Failed to create live class');
      throw error;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <LiveClassCustomizerForm
        courses={courses}
        batches={batches}
        onSubmit={handleSubmit}
        isEdit={false}
      />
    </div>
  );
}
