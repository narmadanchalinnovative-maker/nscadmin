'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { testService } from '@/lib/services/tests';
import { courseService } from '@/lib/services/courses';
import { createTestFormSchema, CreateTestFormSchema } from '@/schemas';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';

export default function CreateTestPage() {
  const router = useRouter();
  const { adminUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [courseOptions, setCourseOptions] = useState<Array<{ label: string; value: string }>>([]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateTestFormSchema>({
    resolver: zodResolver(createTestFormSchema as any),
    defaultValues: {
      status: 'active',
    },
  });

  useEffect(() => {
    let mounted = true;
    const loadCourses = async () => {
      try {
        const res = await courseService.list(1, 100);
        if (!mounted) return;
        setCourseOptions(
          res.data.map((course: any) => ({
            label: course.title || 'Untitled',
            value: course.id,
          }))
        );
      } catch (err) {
        console.error('Failed to load courses', err);
      }
    };

    loadCourses();
    return () => {
      mounted = false;
    };
  }, []);

  const onSubmit = async (formData: CreateTestFormSchema) => {
    if (!adminUser?.uid) {
      toast.error('User not authenticated');
      return;
    }

    try {
      setLoading(true);
      const sel = courseOptions.find((c) => c.value === formData.courseId);
      const testId = await testService.create(
        { ...formData, courseTitle: sel?.label || '' },
        adminUser.uid
      );
      if (!testId) {
        throw new Error('No test ID received from server');
      }
      toast.success('Test created successfully');
      router.push(`/admin/tests/${testId}/questions`);
    } catch (error: any) {
      console.error('Error creating test:', error);
      toast.error(error?.message || 'Failed to create test');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto py-8 px-4">
      <h1 className="text-3xl font-bold mb-2 text-gray-900">Create New Test</h1>
      <p className="text-gray-600 mb-6">Create a test and add questions after</p>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 bg-white p-6 rounded-lg shadow">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Test Title <span className="text-red-500">*</span>
          </label>
          <input
            {...register('title')}
            placeholder="Enter test title"
            className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
          />
          {errors.title && <p className="mt-1 text-sm text-red-600">{String(errors.title?.message)}</p>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Course <span className="text-gray-400 font-normal">(Optional)</span>
            </label>
            <select
              {...register('courseId')}
              className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
            >
              <option value="">Select Course (General / All)</option>
              {courseOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {errors.courseId && <p className="mt-1 text-sm text-red-600">{String(errors.courseId?.message)}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status <span className="text-red-500">*</span>
            </label>
            <select
              {...register('status')}
              className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
            >
              <option value="">Select Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            {errors.status && <p className="mt-1 text-sm text-red-600">{String(errors.status?.message)}</p>}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Description <span className="text-red-500">*</span>
          </label>
          <textarea
            {...register('description')}
            placeholder="Enter test description"
            rows={3}
            className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
          />
          {errors.description && <p className="mt-1 text-sm text-red-600">{String(errors.description?.message)}</p>}
        </div>

        <div className="flex gap-3 pt-4">
          <button
            type="button"
            onClick={() => router.back()}
            className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 font-medium text-gray-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || loading}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 font-medium"
          >
            {isSubmitting || loading ? 'Saving...' : 'Next'}
          </button>
        </div>
      </form>
    </div>
  );
}
