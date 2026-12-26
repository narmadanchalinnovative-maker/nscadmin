'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { premiumTestService } from '@/lib/services/premiumTests';
import { examGoalService } from '@/lib/services/examGoals';
import { courseService } from '@/lib/services/courses';
import { testCategoryService } from '@/lib/services/testCategories';
import { ExamGoal, Course, TestCategory } from '@/types';
import { Crown, ArrowLeft, Zap, Save, HelpCircle, Layers } from 'lucide-react';
import { toast } from 'sonner';

export default function CreatePremiumTestDedicatedPage() {
  const router = useRouter();
  const [examGoals, setExamGoals] = useState<ExamGoal[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<TestCategory[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    examGoal: '',
    category: 'Full Length Mocks',
    categoryId: '',
    courseId: '',
    courseTitle: '',
    batchId: '',
    price: '299',
    originalPrice: '999',
    discount: '70% OFF',
    totalQuestions: '50',
    duration: '180',
    totalMarks: '300',
    validity: '1 Year Validity',
    language: 'Hindi & English',
    isDemoAvailable: true,
    freeDemoQuestions: '5',
    status: 'active' as 'active' | 'inactive',
  });

  useEffect(() => {
    Promise.all([
      examGoalService.list(1, 50).catch(() => ({ data: [] })),
      courseService.list(1, 100).catch(() => ({ data: [] })),
      testCategoryService.list().catch(() => []),
    ]).then(([gRes, cRes, catRes]) => {
      setExamGoals(gRes.data || []);
      setCourses(cRes.data || []);
      setCategories(catRes || []);
      setFormData((prev) => ({
        ...prev,
        category: catRes?.[0]?.name || prev.category,
        categoryId: catRes?.[0]?.id || prev.categoryId,
      }));
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.description) {
      toast.error('Title and description are required!');
      return;
    }

    if (!formData.examGoal && !formData.courseId) {
      toast.error('Please select either an Exam Goal or a Linked Course (or both)!');
      return;
    }

    try {
      setIsSubmitting(true);
      const p = parseFloat(formData.price) || 0;
      const op = parseFloat(formData.originalPrice) || p;
      let disc = formData.discount;
      if (!disc && op > p && p > 0) {
        disc = `${Math.round(((op - p) / op) * 100)}% OFF`;
      }

      const payload: any = {
        title: formData.title,
        description: formData.description,
        examGoal: formData.examGoal,
        category: formData.category,
        categoryId: formData.categoryId || undefined,
        courseId: formData.courseId || undefined,
        courseTitle: courses.find((c) => c.id === formData.courseId)?.title || undefined,
        batchId: formData.batchId || undefined,
        price: p,
        originalPrice: op,
        discount: disc,
        totalQuestions: parseInt(formData.totalQuestions, 10) || 50,
        duration: parseInt(formData.duration, 10) || 180,
        totalMarks: parseFloat(formData.totalMarks) || 300,
        validity: formData.validity,
        language: formData.language,
        isDemoAvailable: formData.isDemoAvailable,
        features: { freeDemoQuestions: Number(formData.freeDemoQuestions || 5) },
        status: formData.status,
      };

      const newId = await premiumTestService.createTest(payload, 'admin');
      toast.success('Premium Test created successfully! 🎉');
      router.push(`/admin/tests/${newId}/questions`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to create test');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button
          onClick={() => router.back()}
          className="p-2 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-100"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Crown className="w-6 h-6 text-amber-500" />
            <span>Create New Premium Test Series</span>
          </h1>
          <p className="text-xs text-gray-500">
            Follows the /admin/tests standard. After creation, you will add questions directly.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-5">
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1">
            Test Title <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            placeholder="e.g. MP Police - Full Length Premium Mock Pack 2026"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1">
            Description / Highlights <span className="text-red-500">*</span>
          </label>
          <textarea
            required
            rows={3}
            placeholder="e.g. 25 Full Mocks + 50 Subject Mocks with All-India Percentile & Video Solutions"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Exam Goal <span className="text-xs text-amber-600 font-normal">(Goal or Course required)</span>
            </label>
            <select
              value={formData.examGoal}
              onChange={(e) => setFormData({ ...formData, examGoal: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium bg-white"
            >
              <option value="">No Exam Goal (Course Only)</option>
              {Array.from(
                new Set([
                  'SCHOOL EDUCATION',
                  'COMPETETIVE EXAMS',
                  'TECHNICAL TRAININGS',
                  ...examGoals.map((g) => g.label.trim()),
                ])
              )
                .filter(Boolean)
                .map((goal) => (
                  <option key={goal} value={goal}>
                    {goal}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-semibold text-gray-700">
                Test Category <span className="text-red-500">*</span>
              </label>
              <Link
                href="/admin/premium-test-series/categories"
                className="text-xs text-amber-600 font-bold hover:underline"
                target="_blank"
              >
                + Manage
              </Link>
            </div>
            <select
              value={formData.category}
              onChange={(e) => {
                const cat = categories.find((c) => c.name === e.target.value);
                setFormData({
                  ...formData,
                  category: e.target.value,
                  categoryId: cat?.id || '',
                });
              }}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium bg-white"
            >
              {categories.map((c) => (
                <option key={c.id || c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Linked Course <span className="text-xs text-amber-600 font-normal">(Goal or Course required)</span>
            </label>
            <select
              value={formData.courseId}
              onChange={(e) => {
                const sel = courses.find((c) => c.id === e.target.value);
                setFormData({
                  ...formData,
                  courseId: e.target.value,
                  courseTitle: sel?.title || '',
                });
              }}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium bg-white"
            >
              <option value="">No Course Restriction (Goal Only / Universal)</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Pricing Box */}
        <div className="p-4 bg-amber-50 rounded-xl border border-amber-200 space-y-3">
          <div className="flex items-center gap-1.5 font-bold text-amber-900 text-sm">
            <Zap className="w-4 h-4 text-amber-600" /> Real-time Pricing Controls
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Selling Price (₹) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                required
                placeholder="299"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 font-black text-gray-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                MRP (₹) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                required
                placeholder="999"
                value={formData.originalPrice}
                onChange={(e) => setFormData({ ...formData, originalPrice: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 text-gray-600 font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Discount Tag</label>
              <input
                type="text"
                placeholder="70% OFF"
                value={formData.discount}
                onChange={(e) => setFormData({ ...formData, discount: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 font-semibold text-emerald-700"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Total Qs</label>
            <input
              type="number"
              value={formData.totalQuestions}
              onChange={(e) => setFormData({ ...formData, totalQuestions: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-gray-300"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Duration (Mins)</label>
            <input
              type="number"
              value={formData.duration}
              onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-gray-300"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Total Marks</label>
            <input
              type="number"
              value={formData.totalMarks}
              onChange={(e) => setFormData({ ...formData, totalMarks: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-gray-300"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Language</label>
            <input
              type="text"
              value={formData.language}
              onChange={(e) => setFormData({ ...formData, language: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-gray-300"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Free Demo Limit</label>
            <select
              value={formData.freeDemoQuestions}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  freeDemoQuestions: e.target.value,
                  isDemoAvailable: e.target.value !== '0',
                })
              }
              className="w-full px-3 py-2 rounded-lg border border-gray-300"
            >
              <option value="4">4 Free Questions</option>
              <option value="5">5 Free Questions (Default)</option>
              <option value="6">6 Free Questions</option>
              <option value="0">0 Free (Fully Locked)</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
          <button
            type="button"
            onClick={() => router.back()}
            className="px-5 py-2.5 rounded-xl border border-gray-300 text-gray-700 font-semibold hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 font-bold shadow-sm disabled:opacity-50 flex items-center gap-2"
          >
            <span>Create Test & Add Questions</span>
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
