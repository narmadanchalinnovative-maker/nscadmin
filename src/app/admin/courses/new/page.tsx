'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { courseService } from '@/lib/services/courses';
import { batchService } from '@/lib/services/batches';
import { createCourseFormSchema } from '@/schemas';
import { EntityForm } from '@/components/admin/EntityForm';
import { toast } from 'sonner';

export default function CreateCoursePage() {
  const router = useRouter();
  const { adminUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [batchOptions, setBatchOptions] = useState<Array<{ label: string; value: string }>>([]);
  const [batches, setBatches] = useState<any[]>([]);

  useEffect(() => {
    let mounted = true;
    const loadBatches = async () => {
      try {
        const res = await batchService.list(1, 100);
        if (!mounted) return;
        setBatches(res.data);
        setBatchOptions(
          res.data.map((batch: any) => ({
            label: batch.title || 'Untitled',
            value: batch.id,
          }))
        );
      } catch (err) {
        console.error('Failed to load batches', err);
      }
    };
    loadBatches();
    return () => {
      mounted = false;
    };
  }, []);

  const handleSubmit = async (formData: any) => {
    if (!adminUser?.uid) {
      toast.error('User not authenticated');
      return;
    }

    try {
      setLoading(true);
      
      // Remove auto-assign price from the selected batch since course has its own price
      const finalData = { 
        ...formData
      };

      await courseService.create(finalData, adminUser.uid);
      toast.success('Course created successfully');
      router.refresh();
      router.push('/admin/courses');
    } catch (error) {
      console.error('Error creating course:', error);
      toast.error('Failed to create course');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <EntityForm
        schema={createCourseFormSchema}
        onSubmit={handleSubmit}
        onCancel={() => router.back()}
        title="Create New Course"
        loading={loading}
        fields={[
          {
            name: 'title',
            label: 'Course Title',
            type: 'text',
            placeholder: 'Enter course title',
            required: true,
          },
          {
            name: 'batchId',
            label: 'Batch',
            type: 'select',
            required: true,
            options: batchOptions,
          },
          {
            name: 'description',
            label: 'Description',
            type: 'textarea',
            placeholder: 'Enter course description',
            required: true,
          },
          {
            name: 'price',
            label: 'Price (₹)',
            type: 'number',
            placeholder: 'Enter price (e.g. 12500)',
            required: false,
          },
          {
            name: 'startDate',
            label: 'Course Start Date',
            type: 'date',
            required: false,
          },
          {
            name: 'endDate',
            label: 'Course End Date',
            type: 'date',
            required: false,
          },
          {
            name: 'duration',
            label: 'Duration (Optional — auto-calculated from dates if blank)',
            type: 'text',
            placeholder: 'e.g. 6 Months, 1 Year',
            required: false,
          },
          {
            name: 'videoUrl',
            label: 'Course Intro Video',
            type: 'video',
            required: false,
          },
          {
            name: 'pdfUrl',
            label: 'Course Material / Brochure (PDF)',
            type: 'pdf',
            required: false,
          },
          {
            name: 'status',
            label: 'Status',
            type: 'select',
            required: true,
            options: [
              { label: 'Active', value: 'active' },
              { label: 'Inactive', value: 'inactive' },
            ],
          },
        ]}
      />
    </div>
  );
}


