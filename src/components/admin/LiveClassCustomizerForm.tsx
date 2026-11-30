'use client';

import React, { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Upload,
  X,
  Sparkles,
  Palette,
  Tv,
  Clock,
  Layers,
  Check,
  AlertCircle,
  Eye,
  RefreshCw,
  Video,
  Radio,
  FileImage,
  Sliders,
  Play,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { Course, Batch, LiveClass } from '@/types';
import { uploadLiveClassAsset } from '@/lib/storage';
import { SVG_PRESETS, THEME_PALETTES, SvgPreset, ThemePalette } from '@/lib/liveClassPresets';

interface LiveClassCustomizerFormProps {
  initialData?: Partial<LiveClass>;
  courses: Course[];
  batches: Batch[];
  onSubmit: (formData: any) => Promise<void>;
  isEdit?: boolean;
}

export function LiveClassCustomizerForm({
  initialData,
  courses,
  batches,
  onSubmit,
  isEdit = false,
}: LiveClassCustomizerFormProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [uploadingThumbnail, setUploadingThumbnail] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  // ── General Class Info ──
  const [title, setTitle] = useState(initialData?.title || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [subject, setSubject] = useState(initialData?.subject || '');
  const [instructor, setInstructor] = useState(initialData?.instructor || '');
  const [teacherRole, setTeacherRole] = useState(initialData?.teacherRole || 'Faculty Specialist');
  const [courseId, setCourseId] = useState(initialData?.courseId || '');
  const [batchId, setBatchId] = useState(initialData?.batchId || '');
  const [status, setStatus] = useState<string>(initialData?.status || 'active');
  const [isLive, setIsLive] = useState<boolean>(initialData?.isLive || false);
  const [startTime, setStartTime] = useState<string>(() => {
    if (!initialData?.startTime) return '';
    try {
      const d = typeof (initialData.startTime as any).toDate === 'function'
        ? (initialData.startTime as any).toDate()
        : new Date(initialData.startTime);
      return d.toISOString().slice(0, 16);
    } catch {
      return '';
    }
  });
  const [duration, setDuration] = useState<number | string>(initialData?.duration || 45);
  const [streamUrl, setStreamUrl] = useState(initialData?.streamUrl || '');
  const [meetingUrl, setMeetingUrl] = useState(initialData?.meetingUrl || '');
  const [zoomMeetingId, setZoomMeetingId] = useState(initialData?.zoomMeetingId || '');
  const [zoomPassword, setZoomPassword] = useState(initialData?.zoomPassword || '');
  const [bannerNotice, setBannerNotice] = useState(initialData?.bannerNotice || '');

  // ── Media & Thumbnail ──
  const [thumbnailUrl, setThumbnailUrl] = useState(initialData?.thumbnailUrl || '');

  // ── Waiting Screen Settings ──
  const [waitingHeadline, setWaitingHeadline] = useState(
    initialData?.waitingHeadline || 'Live Class Starting Soon'
  );
  const [waitingSubtitle, setWaitingSubtitle] = useState(
    initialData?.waitingSubtitle ||
      'Faculty is preparing the digital smart board. Please keep your notes ready!'
  );
  const [mediaMode, setMediaMode] = useState<'preset' | 'upload' | 'thumbnail'>(
    initialData?.waitingMediaUrl ? 'upload' : 'preset'
  );
  const [waitingSvgPreset, setWaitingSvgPreset] = useState(
    initialData?.waitingSvgPreset || 'studio-broadcast'
  );
  const [waitingMediaUrl, setWaitingMediaUrl] = useState(initialData?.waitingMediaUrl || '');

  // ── Theme Styling ──
  const [selectedPaletteId, setSelectedPaletteId] = useState<string>('navy-orange');
  const [themeColor, setThemeColor] = useState(initialData?.themeColor || '#FF7A1A');
  const [gradientStart, setGradientStart] = useState(initialData?.gradientStart || '#0B192C');
  const [gradientEnd, setGradientEnd] = useState(initialData?.gradientEnd || '#1E3E62');

  const thumbnailInputRef = useRef<HTMLInputElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);

  // Apply a theme palette preset
  const handleSelectPalette = (palette: ThemePalette) => {
    setSelectedPaletteId(palette.id);
    setThemeColor(palette.themeColor);
    setGradientStart(palette.gradientStart);
    setGradientEnd(palette.gradientEnd);
    toast.success(`Applied '${palette.name}' palette`);
  };

  // Thumbnail upload handler
  const handleThumbnailUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingThumbnail(true);
      const res = await uploadLiveClassAsset(file, 'temp-live-class-thumbnail');
      if (res?.url) {
        setThumbnailUrl(res.url);
        toast.success('Thumbnail uploaded successfully!');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to upload thumbnail');
    } finally {
      setUploadingThumbnail(false);
    }
  };

  // Pre-live custom media upload handler (Supports GIF, SVG, PNG, JPG, WebP)
  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingMedia(true);
      const res = await uploadLiveClassAsset(file, 'temp-live-waiting-media');
      if (res?.url) {
        setWaitingMediaUrl(res.url);
        setMediaMode('upload');
        toast.success(`Uploaded ${file.name.endsWith('.gif') ? 'animated GIF' : file.name.endsWith('.svg') ? 'SVG graphic' : 'media'} successfully!`);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to upload media file');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Class title is required');
      return;
    }

    try {
      setSubmitting(true);
      const payload: any = {
        title: title.trim(),
        description: description.trim(),
        subject: subject.trim(),
        instructor: instructor.trim(),
        teacherRole: teacherRole.trim(),
        courseId: courseId || null,
        batchId: batchId || null,
        status,
        isLive,
        startTime: startTime ? new Date(startTime) : null,
        duration: duration ? parseInt(String(duration), 10) : 45,
        streamUrl: streamUrl.trim() || null,
        meetingUrl: meetingUrl.trim() || null,
        zoomMeetingId: zoomMeetingId.trim() || null,
        zoomPassword: zoomPassword.trim() || null,
        thumbnailUrl: thumbnailUrl.trim() || null,
        themeColor: themeColor.trim() || '#FF7A1A',
        gradientStart: gradientStart.trim() || '#0B192C',
        gradientEnd: gradientEnd.trim() || '#1E3E62',
        waitingHeadline: waitingHeadline.trim() || 'Live Class Starting Soon',
        waitingSubtitle: waitingSubtitle.trim() || '',
        waitingSvgPreset: mediaMode === 'preset' ? waitingSvgPreset : null,
        waitingMediaUrl:
          mediaMode === 'upload'
            ? waitingMediaUrl.trim()
            : mediaMode === 'thumbnail'
            ? thumbnailUrl.trim()
            : null,
        bannerNotice: bannerNotice.trim() || null,
      };

      await onSubmit(payload);
    } catch (err: any) {
      toast.error(err.message || 'Failed to save live class configuration');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedPresetObj = SVG_PRESETS.find((p) => p.id === waitingSvgPreset) || SVG_PRESETS[0];

  return (
    <form onSubmit={handleSubmit} className="space-y-8 pb-16">
      {/* ── Top Header Actions ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-gray-200">
        <div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
            <Radio className="w-6 h-6 text-red-500 animate-pulse" />
            {isEdit ? 'Customize Live Class & Theme' : 'Create & Style New Live Class'}
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Complete A-to-Z control: configure details, course access, live stream, custom thumbnails, waiting screen animations, and mobile player theme.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="px-4 py-2 border border-gray-300 rounded-xl text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 shadow-md hover:shadow-lg transition flex items-center gap-2 disabled:opacity-50"
          >
            {submitting && <RefreshCw className="w-4 h-4 animate-spin" />}
            {isEdit ? 'Save Customizations' : 'Create Live Class'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* ── LEFT 2 COLUMNS: Form Settings ── */}
        <div className="lg:col-span-2 space-y-8">
          {/* SECTION 1: Class Information */}
          <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-5">
            <div className="flex items-center gap-2 text-gray-900 font-bold text-lg border-b border-gray-100 pb-3">
              <Tv className="w-5 h-5 text-blue-600" />
              1. Class Information & Access Gate
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Class Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Physics Chapter 4 - Laws of Motion & Friction Deep Dive"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-gray-900 bg-gray-50/50"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Subject
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Physics, Chemistry, Reasoning, Math"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-gray-900 bg-gray-50/50"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Instructor / Faculty Name
                </label>
                <input
                  type="text"
                  value={instructor}
                  onChange={(e) => setInstructor(e.target.value)}
                  placeholder="e.g. SACHIN SIR, YASHDEEP SIR"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-gray-900 bg-gray-50/50"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Faculty Role / Designation
                </label>
                <input
                  type="text"
                  value={teacherRole}
                  onChange={(e) => setTeacherRole(e.target.value)}
                  placeholder="e.g. Senior Physics Specialist, HOD"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-gray-900 bg-gray-50/50"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Target Course (Strict Access Gate)
                </label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-gray-900 bg-gray-50/50"
                >
                  <option value="">🌐 Open / Universal Class (All students can join)</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      🔒 Course: {c.title || c.id}
                    </option>
                  ))}
                </select>
                <span className="text-[11px] text-gray-500 mt-1 block">
                  Selecting a course ensures ONLY enrolled students who purchased this course will see and join this live class.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Target Batch (Optional)
                </label>
                <select
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-gray-900 bg-gray-50/50"
                >
                  <option value="">-- No specific batch --</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title || b.id}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Start Date & Time
                </label>
                <input
                  type="datetime-local"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-gray-900 bg-gray-50/50"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Duration (Minutes)
                </label>
                <input
                  type="number"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-gray-900 bg-gray-50/50"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Class Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-gray-900 bg-gray-50/50"
                >
                  <option value="active">Active (Upcoming / Ready)</option>
                  <option value="live">Live Now (Streaming)</option>
                  <option value="completed">Completed (Recording)</option>
                  <option value="inactive">Inactive / Hidden</option>
                </select>
              </div>

              <div className="flex items-center gap-3 pt-6">
                <input
                  type="checkbox"
                  id="isLiveCheckbox"
                  checked={isLive}
                  onChange={(e) => setIsLive(e.target.checked)}
                  className="w-5 h-5 rounded text-red-600 focus:ring-red-500 border-gray-300"
                />
                <label htmlFor="isLiveCheckbox" className="text-sm font-bold text-gray-800 flex items-center gap-1.5 cursor-pointer">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping inline-block" />
                  Broadcasting Live Flag (isLive = true)
                </label>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Description / Topic Notes
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Outline topics covered, key formulas, or homework to bring..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-gray-900 bg-gray-50/50"
                />
              </div>
            </div>
          </div>

          {/* SECTION 2: Live Stream & Meeting Sources */}
          <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-gray-900 font-bold text-lg border-b border-gray-100 pb-3">
              <Video className="w-5 h-5 text-purple-600" />
              2. Stream & Meeting Configuration
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  In-House / HLS / Media Server Stream URL
                </label>
                <input
                  type="text"
                  value={streamUrl}
                  onChange={(e) => setStreamUrl(e.target.value)}
                  placeholder="http://201.18.192.154:8888/live_xyz/index.m3u8 or YouTube URL"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm font-medium text-gray-900 bg-gray-50/50 font-mono text-xs"
                />
                <span className="text-[11px] text-gray-500 mt-1 block">
                  Leave empty if broadcasting live directly from the Admin Studio WebRTC broadcaster.
                </span>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Meeting Link (Zoom / Google Meet URL fallback)
                </label>
                <input
                  type="text"
                  value={meetingUrl}
                  onChange={(e) => setMeetingUrl(e.target.value)}
                  placeholder="https://zoom.us/j/123456789?pwd=..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm font-medium text-gray-900 bg-gray-50/50 font-mono text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Zoom Meeting ID (Optional)
                </label>
                <input
                  type="text"
                  value={zoomMeetingId}
                  onChange={(e) => setZoomMeetingId(e.target.value)}
                  placeholder="e.g. 842 1293 4810"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm font-medium text-gray-900 bg-gray-50/50 font-mono text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Zoom Passcode (Optional)
                </label>
                <input
                  type="text"
                  value={zoomPassword}
                  onChange={(e) => setZoomPassword(e.target.value)}
                  placeholder="Passcode"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm font-medium text-gray-900 bg-gray-50/50 font-mono text-xs"
                />
              </div>
            </div>
          </div>

          {/* SECTION 3: Class Thumbnail Uploader */}
          <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2 text-gray-900 font-bold text-lg">
                <FileImage className="w-5 h-5 text-amber-500" />
                3. Live Class Thumbnail (Card & Preview Banner)
              </div>
              <span className="text-xs text-gray-500 font-medium">Supports JPG, PNG, WebP, GIF, SVG</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              <div>
                <input
                  type="file"
                  ref={thumbnailInputRef}
                  onChange={handleThumbnailUpload}
                  accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => thumbnailInputRef.current?.click()}
                  disabled={uploadingThumbnail}
                  className="w-full py-6 px-4 border-2 border-dashed border-gray-300 hover:border-amber-500 rounded-2xl flex flex-col items-center justify-center gap-2 bg-amber-50/20 hover:bg-amber-50/50 transition group"
                >
                  <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center group-hover:scale-110 transition">
                    {uploadingThumbnail ? (
                      <RefreshCw className="w-6 h-6 animate-spin" />
                    ) : (
                      <Upload className="w-6 h-6" />
                    )}
                  </div>
                  <span className="text-sm font-bold text-gray-800">
                    {uploadingThumbnail ? 'Uploading Thumbnail...' : 'Click to Upload Thumbnail'}
                  </span>
                  <span className="text-xs text-gray-500">Or drag and drop image file here</span>
                </button>
              </div>

              <div className="space-y-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                  Or Paste Direct Thumbnail URL
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={thumbnailUrl}
                    onChange={(e) => setThumbnailUrl(e.target.value)}
                    placeholder="https://example.com/thumbnail.png"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-amber-500 text-xs font-mono text-gray-800 bg-gray-50/50"
                  />
                  {thumbnailUrl && (
                    <button
                      type="button"
                      onClick={() => setThumbnailUrl('')}
                      className="p-2.5 text-gray-400 hover:text-red-500 border border-gray-200 rounded-xl"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {thumbnailUrl && (
                  <div className="relative rounded-xl overflow-hidden border border-gray-200 aspect-video bg-gray-900 flex items-center justify-center">
                    <img src={thumbnailUrl} alt="Thumbnail preview" className="w-full h-full object-cover" />
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 bg-black/70 text-white text-[10px] font-bold rounded-md">
                      Thumbnail Active
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* SECTION 4: Pre-Live & Waiting Screen (A-to-Z Customizer) */}
          <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-6">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2 text-gray-900 font-bold text-lg">
                <Sparkles className="w-5 h-5 text-orange-500" />
                4. Pre-Live & Waiting Screen Customizer (Before Stream Starts)
              </div>
              <span className="px-2.5 py-1 bg-orange-100 text-orange-700 text-xs font-bold rounded-lg">
                Student App View
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Waiting Headline
                </label>
                <input
                  type="text"
                  value={waitingHeadline}
                  onChange={(e) => setWaitingHeadline(e.target.value)}
                  placeholder="e.g. Live Class Starting Soon"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500 text-sm font-semibold text-gray-900 bg-gray-50/50"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Waiting Subtitle / Notice
                </label>
                <input
                  type="text"
                  value={waitingSubtitle}
                  onChange={(e) => setWaitingSubtitle(e.target.value)}
                  placeholder="e.g. Faculty is setting up the smart board..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500 text-sm font-medium text-gray-900 bg-gray-50/50"
                />
              </div>
            </div>

            {/* Media Choice Tabs */}
            <div className="space-y-4">
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                Waiting Media Graphic (Shown inside the video player while student is waiting)
              </label>

              <div className="flex flex-wrap gap-2 p-1.5 bg-gray-100 rounded-xl max-w-fit">
                <button
                  type="button"
                  onClick={() => setMediaMode('preset')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                    mediaMode === 'preset'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-orange-500" />
                  Inbuilt SVG Library ({SVG_PRESETS.length} Graphics)
                </button>
                <button
                  type="button"
                  onClick={() => setMediaMode('upload')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                    mediaMode === 'upload'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5 text-blue-500" />
                  Upload Custom (GIF, SVG, Image)
                </button>
                <button
                  type="button"
                  onClick={() => setMediaMode('thumbnail')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                    mediaMode === 'thumbnail'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <FileImage className="w-3.5 h-3.5 text-amber-500" />
                  Use Class Thumbnail
                </button>
              </div>

              {/* MODE A: Inbuilt SVG Grid */}
              {mediaMode === 'preset' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {SVG_PRESETS.map((preset) => {
                      const isSelected = waitingSvgPreset === preset.id;
                      return (
                        <div
                          key={preset.id}
                          onClick={() => setWaitingSvgPreset(preset.id)}
                          className={`relative p-3 rounded-xl border-2 cursor-pointer transition flex flex-col items-center gap-2 bg-gray-950 text-white ${
                            isSelected
                              ? 'border-orange-500 ring-2 ring-orange-400/40 shadow-lg scale-102'
                              : 'border-gray-800 hover:border-gray-600 opacity-80 hover:opacity-100'
                          }`}
                        >
                          {isSelected && (
                            <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-orange-500 text-white flex items-center justify-center text-xs">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </span>
                          )}
                          <div
                            className="w-full aspect-[4/3] rounded-lg overflow-hidden flex items-center justify-center p-1"
                            dangerouslySetInnerHTML={{ __html: preset.svgContent }}
                          />
                          <div className="text-center w-full">
                            <p className="text-xs font-bold text-gray-100 truncate">{preset.title}</p>
                            <p className="text-[10px] text-gray-400 truncate">{preset.category}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* MODE B: Upload Custom GIF / SVG / Image */}
              {mediaMode === 'upload' && (
                <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 space-y-4">
                  <input
                    type="file"
                    ref={mediaInputRef}
                    onChange={handleMediaUpload}
                    accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                    className="hidden"
                  />
                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    <button
                      type="button"
                      onClick={() => mediaInputRef.current?.click()}
                      disabled={uploadingMedia}
                      className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-2 shadow-sm transition"
                    >
                      {uploadingMedia ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      {uploadingMedia ? 'Uploading...' : 'Choose File (GIF, SVG, PNG, JPG)'}
                    </button>
                    <span className="text-xs text-gray-500 font-medium">
                      Upload an animated GIF, custom educational SVG, or high-res banner.
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1">
                      Or Direct Media URL (GIF, SVG, or Image)
                    </label>
                    <input
                      type="url"
                      value={waitingMediaUrl}
                      onChange={(e) => setWaitingMediaUrl(e.target.value)}
                      placeholder="https://example.com/animated-teacher.gif or https://.../vector.svg"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs font-mono text-gray-900 bg-white"
                    />
                  </div>

                  {waitingMediaUrl && (
                    <div className="relative rounded-xl overflow-hidden border border-gray-200 bg-black aspect-video max-w-sm flex items-center justify-center">
                      <img src={waitingMediaUrl} alt="Custom waiting media" className="max-w-full max-h-full object-contain" />
                      <button
                        type="button"
                        onClick={() => setWaitingMediaUrl('')}
                        className="absolute top-2 right-2 p-1.5 bg-black/60 hover:bg-black text-white rounded-lg"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* MODE C: Thumbnail as waiting banner */}
              {mediaMode === 'thumbnail' && (
                <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                  {thumbnailUrl ? (
                    <div className="flex items-center gap-4">
                      <div className="w-32 aspect-video rounded-lg overflow-hidden bg-black flex-shrink-0">
                        <img src={thumbnailUrl} alt="Thumbnail preview" className="w-full h-full object-cover" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-gray-900">Live Class Thumbnail will be displayed</p>
                        <p className="text-[11px] text-gray-500">
                          Students waiting in the classroom will see your uploaded thumbnail with the live countdown and waiting notice.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-amber-700">
                      <AlertCircle className="w-4 h-4" />
                      No thumbnail uploaded yet. Please upload a thumbnail in Section 3 above, or select an inbuilt SVG preset.
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* SECTION 5: Theme & Mobile Player Color Customizer */}
          <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-5">
            <div className="flex items-center gap-2 text-gray-900 font-bold text-lg border-b border-gray-100 pb-3">
              <Palette className="w-5 h-5 text-emerald-600" />
              5. Live Classroom Player Theme & Color Styling
            </div>

            {/* Presets */}
            <div className="space-y-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                1-Click Theme Palettes
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {THEME_PALETTES.map((palette) => {
                  const isSelected = selectedPaletteId === palette.id;
                  return (
                    <div
                      key={palette.id}
                      onClick={() => handleSelectPalette(palette)}
                      className={`p-3 rounded-xl border-2 cursor-pointer transition flex flex-col gap-2 ${
                        isSelected
                          ? 'border-gray-900 ring-2 ring-gray-900/20 shadow-md'
                          : 'border-gray-200 hover:border-gray-400 bg-gray-50/50'
                      }`}
                    >
                      <div
                        className="w-full h-10 rounded-lg flex items-center justify-between px-3 shadow-inner"
                        style={{
                          background: `linear-gradient(135deg, ${palette.gradientStart}, ${palette.gradientEnd})`,
                        }}
                      >
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: palette.themeColor }} />
                        <span className="text-[10px] font-bold text-white tracking-wider">PRESET</span>
                      </div>
                      <span className="text-xs font-bold text-gray-900 truncate">{palette.name}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Custom Hex Codes */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Accent Color (Theme Color)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={themeColor}
                    onChange={(e) => {
                      setThemeColor(e.target.value);
                      setSelectedPaletteId('custom');
                    }}
                    className="w-10 h-10 p-0.5 rounded-lg border border-gray-300 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={themeColor}
                    onChange={(e) => {
                      setThemeColor(e.target.value);
                      setSelectedPaletteId('custom');
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 font-mono text-xs uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Gradient Start (Player Top)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={gradientStart}
                    onChange={(e) => {
                      setGradientStart(e.target.value);
                      setSelectedPaletteId('custom');
                    }}
                    className="w-10 h-10 p-0.5 rounded-lg border border-gray-300 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={gradientStart}
                    onChange={(e) => {
                      setGradientStart(e.target.value);
                      setSelectedPaletteId('custom');
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 font-mono text-xs uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Gradient End (Player Bottom)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={gradientEnd}
                    onChange={(e) => {
                      setGradientEnd(e.target.value);
                      setSelectedPaletteId('custom');
                    }}
                    className="w-10 h-10 p-0.5 rounded-lg border border-gray-300 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={gradientEnd}
                    onChange={(e) => {
                      setGradientEnd(e.target.value);
                      setSelectedPaletteId('custom');
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 font-mono text-xs uppercase"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── RIGHT COLUMN: Live Mobile Student Screen Simulator ── */}
        <div className="space-y-6">
          <div className="sticky top-6">
            <div className="bg-white rounded-3xl p-5 border border-gray-200 shadow-xl space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                <span className="text-xs font-black uppercase tracking-wider text-gray-900 flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-orange-500" />
                  Live Mobile Simulator
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                  Student App
                </span>
              </div>

              {/* Mobile Phone Mockup */}
              <div className="w-full max-w-[340px] mx-auto rounded-[32px] border-[6px] border-gray-900 bg-gray-900 shadow-2xl overflow-hidden text-white flex flex-col font-sans">
                {/* Phone Speaker & Camera Notch */}
                <div className="h-5 bg-gray-950 flex items-center justify-center">
                  <div className="w-16 h-3 bg-gray-900 rounded-b-lg flex items-center justify-center">
                    <div className="w-3 h-1 bg-gray-800 rounded-full" />
                  </div>
                </div>

                {/* Mobile Screen App Bar */}
                <div className="px-3 py-2 bg-gray-950/80 flex items-center justify-between text-xs border-b border-white/10">
                  <div className="flex items-center gap-2 truncate">
                    <span className="text-white/70">←</span>
                    <span className="font-bold text-white truncate max-w-[150px]">{title || 'Live Class Title'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase text-white tracking-wider flex items-center gap-1"
                      style={{ backgroundColor: status === 'live' || isLive ? '#EF4444' : themeColor }}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                      {status === 'live' || isLive ? 'LIVE' : 'UPCOMING'}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] font-mono text-white/80">
                      👥 1
                    </span>
                  </div>
                </div>

                {/* ── VIDEO PLAYER MOCKUP (WITH CONFIGURED THEME & GRAPHIC) ── */}
                <div
                  className="w-full aspect-[16/10] relative flex flex-col items-center justify-center p-3 text-center overflow-hidden"
                  style={{
                    background: `linear-gradient(135deg, ${gradientStart}, ${gradientEnd})`,
                  }}
                >
                  {/* Background graphic / SVG illustration / GIF */}
                  {mediaMode === 'preset' && (
                    <div
                      className="w-24 h-20 mb-2 flex items-center justify-center transition-all duration-300"
                      dangerouslySetInnerHTML={{ __html: selectedPresetObj.svgContent }}
                    />
                  )}

                  {mediaMode === 'upload' && waitingMediaUrl && (
                    <div className="w-28 h-20 mb-2 rounded-lg overflow-hidden flex items-center justify-center">
                      <img src={waitingMediaUrl} alt="Waiting graphic" className="max-w-full max-h-full object-contain" />
                    </div>
                  )}

                  {mediaMode === 'thumbnail' && thumbnailUrl && (
                    <div className="w-32 h-20 mb-2 rounded-lg overflow-hidden shadow-md">
                      <img src={thumbnailUrl} alt="Thumbnail preview" className="w-full h-full object-cover" />
                    </div>
                  )}

                  {/* Headline */}
                  <h3 className="text-xs font-black text-white tracking-tight drop-shadow leading-tight px-2">
                    {waitingHeadline}
                  </h3>

                  {/* Subtitle / Notice */}
                  {waitingSubtitle && (
                    <p className="text-[10px] text-white/80 mt-1 max-w-[240px] line-clamp-2 leading-tight">
                      {waitingSubtitle}
                    </p>
                  )}

                  {/* Start time / Countdown tag */}
                  <div className="mt-2.5 px-3 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/20 text-[10px] font-bold text-white flex items-center gap-1.5">
                    <Clock className="w-3 h-3 text-amber-400" />
                    {startTime ? new Date(startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '40 min session'}
                  </div>
                </div>

                {/* Classroom Details Bar */}
                <div className="p-3 bg-white text-gray-900 border-b border-gray-100 flex items-center justify-between">
                  <div className="truncate">
                    <p className="text-xs font-black truncate">{title || 'Live Interactive Class'}</p>
                    <p className="text-[10px] text-gray-500 font-semibold truncate flex items-center gap-1">
                      <span className="font-bold text-gray-800">{instructor || 'Faculty Specialist'}</span>
                      <span>•</span>
                      <span>{subject || 'General'}</span>
                    </p>
                  </div>
                  <span
                    className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase text-white flex-shrink-0"
                    style={{ backgroundColor: themeColor }}
                  >
                    Interactive
                  </span>
                </div>

                {/* Live Chat Mockup */}
                <div className="p-3 bg-gray-50 flex-1 flex flex-col justify-end space-y-2 min-h-[140px] text-[10px]">
                  <div className="text-center text-[9px] font-bold text-gray-400">Chat started. Ask your doubts!</div>
                  <div className="p-2 rounded-xl bg-white border border-gray-200 text-gray-800 shadow-2xs">
                    <span className="font-bold text-blue-600">Student: </span>Sir, is friction covered today?
                  </div>
                  <div className="p-2 rounded-xl bg-orange-50 border border-orange-200 text-orange-950 shadow-2xs">
                    <span className="font-bold text-orange-600">{instructor || 'Faculty'} (Faculty): </span>Yes! We will derive all 3 laws with numericals.
                  </div>
                  <div className="pt-2 flex items-center gap-1.5">
                    <input
                      disabled
                      placeholder="Ask faculty in chat..."
                      className="w-full px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-[10px] text-gray-400"
                    />
                    <div
                      className="w-6 h-6 rounded-lg flex items-center justify-center text-white flex-shrink-0"
                      style={{ backgroundColor: themeColor }}
                    >
                      ➤
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Quick Tips */}
              <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 text-amber-950 text-xs space-y-1">
                <p className="font-bold flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  Instant Synchronization
                </p>
                <p className="text-[11px] text-amber-900/80 leading-relaxed">
                  All theme colors, thumbnails, SVG graphics, and waiting texts configured here will update instantly across all student devices in real-time.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
