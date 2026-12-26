'use client';

import React, { useState, useEffect } from 'react';

export interface AppRouteOption {
  value: string;
  label: string;
  group:
    | 'Core & Home'
    | 'Batches & Courses'
    | 'Tests & Series'
    | 'Live & Videos'
    | 'Learning & Library'
    | 'Profile & Settings';
}

export const APP_ROUTE_OPTIONS: AppRouteOption[] = [
  // Core & Home
  { value: '/dashboard-home', label: 'Home Dashboard (/dashboard-home)', group: 'Core & Home' },
  { value: '/change-exam-goal', label: 'Change Exam Goal (/change-exam-goal)', group: 'Core & Home' },
  { value: '/select-goal', label: 'Select Exam Goal (/select-goal)', group: 'Core & Home' },
  { value: '/search', label: 'Search Courses & Batches (/search)', group: 'Core & Home' },
  { value: '/notifications', label: 'Notifications Center (/notifications)', group: 'Core & Home' },
  { value: '/support', label: 'Help & Support (/support)', group: 'Core & Home' },

  // Batches & Courses
  { value: '/batch-home', label: 'Batches Home (/batch-home)', group: 'Batches & Courses' },
  { value: '/course-detail', label: 'Course Details (/course-detail)', group: 'Batches & Courses' },
  { value: '/pusches-batch-details', label: 'Batch Purchase Details (/pusches-batch-details)', group: 'Batches & Courses' },
  { value: '/my-purachses-ongoing', label: 'Ongoing Purchases (/my-purachses-ongoing)', group: 'Batches & Courses' },
  { value: '/my-purachses-completed', label: 'Completed Purchases (/my-purachses-completed)', group: 'Batches & Courses' },
  { value: '/my-purachses-lessons', label: 'Purchased Lessons (/my-purachses-lessons)', group: 'Batches & Courses' },
  { value: '/my-purachses-notes', label: 'Purchased Notes (/my-purachses-notes)', group: 'Batches & Courses' },

  // Tests & Series
  { value: '/premium-test-series', label: 'Paid Test Series (/premium-test-series)', group: 'Tests & Series' },
  { value: '/tests-home', label: 'Standard Tests Home (/tests-home)', group: 'Tests & Series' },

  // Live & Videos
  { value: '/live-classes', label: 'Live Classes (/live-classes)', group: 'Live & Videos' },
  { value: '/live-preview', label: 'Live Preview (/live-preview)', group: 'Live & Videos' },
  { value: '/local-videos', label: 'Local / Offline Videos (/local-videos)', group: 'Live & Videos' },

  // Learning & Library
  { value: '/my-courses-paid', label: 'My Courses Paid (/my-courses-paid)', group: 'Learning & Library' },
  { value: '/my-courses-free', label: 'My Courses Free (/my-courses-free)', group: 'Learning & Library' },
  { value: '/my-doubts', label: 'My Doubts (/my-doubts)', group: 'Learning & Library' },
  { value: '/my-history', label: 'View History (/my-history)', group: 'Learning & Library' },
  { value: '/my-downloads', label: 'Offline Downloads (/my-downloads)', group: 'Learning & Library' },

  // Profile & Settings
  { value: '/profile-my-profile', label: 'My Profile (/profile-my-profile)', group: 'Profile & Settings' },
  { value: '/profile-edit', label: 'Edit Profile (/profile-edit)', group: 'Profile & Settings' },
  { value: '/profile-my-courses', label: 'Profile Courses (/profile-my-courses)', group: 'Profile & Settings' },
  { value: '/profile-wishlist', label: 'Wishlist (/profile-wishlist)', group: 'Profile & Settings' },
  { value: '/profile-payment-history', label: 'Payment History (/profile-payment-history)', group: 'Profile & Settings' },
  { value: '/profile-settings', label: 'Settings (/profile-settings)', group: 'Profile & Settings' },
  { value: '/profile-settings/appearance/app-icon', label: 'App Icon Changer (/profile-settings/appearance/app-icon)', group: 'Profile & Settings' },
  { value: '/privacy-policy', label: 'Privacy Policy (/privacy-policy)', group: 'Profile & Settings' },
  { value: '/terms-of-service', label: 'Terms of Service (/terms-of-service)', group: 'Profile & Settings' },
];

const KNOWN_ROUTE_VALUES = new Set(APP_ROUTE_OPTIONS.map((o) => o.value));
const GROUPS: AppRouteOption['group'][] = [
  'Core & Home',
  'Batches & Courses',
  'Tests & Series',
  'Live & Videos',
  'Learning & Library',
  'Profile & Settings',
];

interface RouteSelectProps {
  value: string;
  onChange: (nextRoute: string) => void;
  disabled?: boolean;
  emptyLabel?: string;
  allowCustomUrl?: boolean;
  className?: string;
}

export function RouteSelect({
  value,
  onChange,
  disabled = false,
  emptyLabel = '-- No Redirect / Default --',
  allowCustomUrl = true,
  className = 'w-full text-xs font-mono border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-800',
}: RouteSelectProps) {
  const normalized = (value || '').trim();
  const isCustomValue = normalized !== '' && !KNOWN_ROUTE_VALUES.has(normalized);
  const [customMode, setCustomMode] = useState(isCustomValue);

  useEffect(() => {
    if (normalized !== '' && !KNOWN_ROUTE_VALUES.has(normalized)) {
      setCustomMode(true);
    }
  }, [normalized]);

  const selectValue = customMode ? '__custom__' : normalized;

  return (
    <div className="space-y-1.5 w-full">
      <select
        disabled={disabled}
        value={selectValue}
        onChange={(e) => {
          const picked = e.target.value;
          if (picked === '__custom__') {
            setCustomMode(true);
            if (KNOWN_ROUTE_VALUES.has(normalized)) {
              onChange('https://');
            }
          } else {
            setCustomMode(false);
            onChange(picked);
          }
        }}
        className={className}
      >
        <option value="">{emptyLabel}</option>
        {GROUPS.map((grp) => (
          <optgroup key={grp} label={grp}>
            {APP_ROUTE_OPTIONS.filter((o) => o.group === grp).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </optgroup>
        ))}
        {allowCustomUrl && (
          <option value="__custom__">Custom Path / External URL (https://...)</option>
        )}
      </select>

      {customMode && allowCustomUrl && (
        <input
          type="text"
          disabled={disabled}
          value={value}
          placeholder="https://... or /batches/<id>/courses/<id>"
          onChange={(e) => onChange(e.target.value)}
          className="w-full text-xs font-mono border border-blue-300 rounded-lg px-2.5 py-1.5 bg-blue-50/40 text-slate-900"
        />
      )}
    </div>
  );
}
