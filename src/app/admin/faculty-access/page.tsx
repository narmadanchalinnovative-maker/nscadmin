'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  UserPlus,
  Search,
  Edit2,
  Trash2,
  Power,
  Copy,
  Check,
  Eye,
  EyeOff,
  Users,
  CheckCircle2,
  XCircle,
  Lock,
  Sparkles,
  Phone,
  Mail,
  MapPin,
  GraduationCap,
  Briefcase,
  BookOpen,
  X,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import { toast } from 'sonner';
import { ApiService } from '@/lib/api-service';
import { AdminUser } from '@/types';
import {
  FACULTY_ROLE_PRESETS,
  PERMISSION_DEFINITIONS,
} from '@/lib/rbac';
import { useAuth } from '@/lib/auth-context';

interface FacultyFormState {
  name: string;
  email: string;
  password: string;
  phone: string;
  address: string;
  qualification: string;
  subjects: string;
  designation: string;
  experience: string;
  bio: string;
  photoUrl: string;
  joiningDate: string;
  dataScope: 'all' | 'own';
  active: boolean;
  role: 'faculty' | 'admin';
  permissions: string[];
}

const INITIAL_FORM: FacultyFormState = {
  name: '',
  email: '',
  password: '',
  phone: '',
  address: '',
  qualification: '',
  subjects: '',
  designation: '',
  experience: '',
  bio: '',
  photoUrl: '',
  joiningDate: '',
  dataScope: 'all',
  active: true,
  role: 'faculty',
  permissions: ['dashboard', 'courses', 'batches', 'notes', 'live_classes', 'doubts'],
};

function slugPreview(name: string): string {
  const s = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return s || 'faculty-name';
}

export default function FacultyAccessPage() {
  const { adminUser } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [form, setForm] = useState<FacultyFormState>(INITIAL_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadFaculty = async () => {
    setLoading(true);
    try {
      const res = await ApiService.get('/admin/faculty');
      if (res.success && Array.isArray(res.data)) {
        setUsers(res.data);
      } else {
        toast.error(res.message || 'Failed to load faculty accounts.');
      }
    } catch (err) {
      toast.error('Failed to load faculty accounts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFaculty();
  }, []);

  const permissionGroups = useMemo(() => {
    const groups: Record<string, typeof PERMISSION_DEFINITIONS> = {};
    for (const def of PERMISSION_DEFINITIONS) {
      if (!groups[def.group]) groups[def.group] = [];
      groups[def.group].push(def);
    }
    return Object.entries(groups);
  }, []);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (statusFilter === 'active' && !u.active) return false;
      if (statusFilter === 'inactive' && u.active) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        (u.name || '').toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.slug || '').toLowerCase().includes(q) ||
        (u.designation || '').toLowerCase().includes(q) ||
        (u.subjects || []).some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [users, search, statusFilter]);

  const stats = useMemo(() => {
    const facultyList = users.filter((u) => u.role === 'faculty');
    return {
      totalFaculty: facultyList.length,
      activeFaculty: facultyList.filter((u) => u.active).length,
      inactiveFaculty: facultyList.filter((u) => !u.active).length,
      totalAccounts: users.length,
    };
  }, [users]);

  const openCreateModal = () => {
    setEditingUser(null);
    setForm(INITIAL_FORM);
    setShowPassword(false);
    setIsModalOpen(true);
  };

  const openEditModal = (u: AdminUser) => {
    setEditingUser(u);
    setForm({
      name: u.name || '',
      email: u.email || '',
      password: '',
      phone: u.phone || '',
      address: u.address || '',
      qualification: u.qualification || '',
      subjects: Array.isArray(u.subjects) ? u.subjects.join(', ') : '',
      designation: u.designation || '',
      experience: u.experience || '',
      bio: u.bio || '',
      photoUrl: u.photoUrl || '',
      joiningDate: u.joiningDate ? String(u.joiningDate).slice(0, 10) : '',
      dataScope: u.dataScope === 'own' ? 'own' : 'all',
      active: u.active,
      role: u.role === 'admin' ? 'admin' : 'faculty',
      permissions: Array.isArray(u.permissions) ? u.permissions : [],
    });
    setShowPassword(false);
    setIsModalOpen(true);
  };

  const togglePermission = (key: string) => {
    setForm((prev) => {
      const exists = prev.permissions.includes(key);
      return {
        ...prev,
        permissions: exists
          ? prev.permissions.filter((p) => p !== key)
          : [...prev.permissions, key],
      };
    });
  };

  const applyPreset = (perms: string[]) => {
    setForm((prev) => ({ ...prev, permissions: Array.from(new Set(perms)) }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.phone.trim()) {
      toast.error('Name, Email, and Phone Number are required.');
      return;
    }
    if (!editingUser && (!form.password || form.password.length < 6)) {
      toast.error('Password (minimum 6 characters) is required for new faculty.');
      return;
    }
    if (form.password && form.password.length < 6) {
      toast.error('New password must be at least 6 characters.');
      return;
    }
    if (form.role === 'faculty' && form.permissions.length === 0) {
      toast.error('Please select at least one module permission for this faculty.');
      return;
    }

    setSaving(true);
    try {
      const payload: any = {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        address: form.address.trim() || null,
        qualification: form.qualification.trim() || null,
        subjects: form.subjects
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        designation: form.designation.trim() || null,
        experience: form.experience.trim() || null,
        bio: form.bio.trim() || null,
        photoUrl: form.photoUrl.trim() || null,
        joiningDate: form.joiningDate || null,
        dataScope: form.dataScope,
        active: form.active,
        role: form.role,
        permissions: form.permissions,
      };
      if (form.password.trim()) {
        payload.password = form.password;
      }

      const res = editingUser
        ? await ApiService.put(`/admin/faculty/${editingUser.uid || editingUser.id}`, payload)
        : await ApiService.post('/admin/faculty', payload);

      if (res.success) {
        toast.success(editingUser ? 'Faculty updated successfully!' : 'Faculty created successfully!');
        setIsModalOpen(false);
        loadFaculty();
      } else {
        toast.error(res.message || 'Failed to save faculty account.');
      }
    } catch (err) {
      toast.error('Error saving faculty account.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (u: AdminUser) => {
    const id = u.uid || u.id;
    if (!id) return;
    try {
      const res = await ApiService.fetchWithRetry(`/admin/faculty/${id}/toggle-status`, {
        method: 'PATCH',
        headers: ApiService.headers,
      });
      const json = await res.json();
      if (json.success) {
        toast.success(json.message || 'Status updated');
        loadFaculty();
      } else {
        toast.error(json.message || 'Failed to update status');
      }
    } catch {
      toast.error('Failed to update status');
    }
  };

  const handleDelete = async (u: AdminUser) => {
    const id = u.uid || u.id;
    if (!id) return;
    if (!confirm(`Delete faculty "${u.name || u.email}"? This cannot be undone.`)) return;
    setDeletingId(id);
    try {
      const res = await ApiService.delete(`/admin/faculty/${id}`);
      if (res.success) {
        toast.success('Faculty deleted');
        loadFaculty();
      } else {
        toast.error(res.message || 'Failed to delete faculty');
      }
    } catch {
      toast.error('Failed to delete faculty');
    } finally {
      setDeletingId(null);
    }
  };

  const copyRoute = (slug: string, id: string) => {
    const url = `${window.location.origin}/faculty/${slug}`;
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    toast.success(`Copied ${url}`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-blue-600 text-white shadow-sm">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Faculty Access & Roles</h1>
              <p className="text-sm text-gray-600">
                Create faculty accounts, assign module permissions, and manage <code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded">/faculty/&lt;name&gt;</code> portals.
              </p>
            </div>
          </div>
        </div>
        <button
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700 transition-colors shadow-sm cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>Add Faculty</span>
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-gray-500 text-xs font-medium mb-1">
            <span>Total Faculty</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-gray-900">{stats.totalFaculty}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-gray-500 text-xs font-medium mb-1">
            <span>Active Faculty</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-600">{stats.activeFaculty}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-gray-500 text-xs font-medium mb-1">
            <span>Inactive / Blocked</span>
            <XCircle className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-2xl font-bold text-rose-600">{stats.inactiveFaculty}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-gray-500 text-xs font-medium mb-1">
            <span>All Portal Accounts</span>
            <Lock className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-gray-900">{stats.totalAccounts}</p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, phone, subject, or route..."
            className="w-full pl-10 pr-4 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>
        <div className="flex items-center gap-2">
          {(['all', 'active', 'inactive'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors cursor-pointer ${
                statusFilter === tab
                  ? 'bg-slate-900 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Faculty List */}
      {loading ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
          <p className="text-sm text-gray-500">Loading faculty accounts...</p>
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center">
          <Users className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-gray-900">No faculty accounts found</h3>
          <p className="text-sm text-gray-500 mt-1 mb-4">
            Click &ldquo;Add Faculty&rdquo; to create a new faculty member with role-based access.
          </p>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
          >
            <UserPlus className="w-4 h-4" />
            Add First Faculty
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredUsers.map((u) => {
            const id = u.uid || u.id || u.email;
            const isSuperAdmin = u.role === 'super_admin';
            const isSelf = id === (adminUser?.uid || adminUser?.id);
            const routePath = u.role === 'faculty' ? `/faculty/${u.slug || slugPreview(u.name || u.email)}` : '/admin';

            return (
              <div
                key={id}
                className={`bg-white border rounded-2xl p-5 shadow-xs transition-all ${
                  u.active ? 'border-gray-200' : 'border-rose-200 bg-rose-50/30 opacity-85'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold text-lg flex items-center justify-center shrink-0 shadow-xs">
                      {(u.name || u.email)[0].toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-bold text-gray-900 truncate">
                          {u.name || 'Super Admin'}
                        </h3>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                            isSuperAdmin
                              ? 'bg-purple-100 text-purple-700'
                              : u.role === 'admin'
                              ? 'bg-indigo-100 text-indigo-700'
                              : 'bg-blue-100 text-blue-700'
                          }`}
                        >
                          {u.role.replace('_', ' ')}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            u.active
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {u.active ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      {u.designation && (
                        <p className="text-xs font-medium text-gray-600 mt-0.5">{u.designation}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-gray-500">
                        <span className="inline-flex items-center gap-1">
                          <Mail className="w-3.5 h-3.5 text-gray-400" />
                          {u.email}
                        </span>
                        {u.phone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5 text-gray-400" />
                            {u.phone}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  {!isSuperAdmin && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => openEditModal(u)}
                        title="Edit Faculty & Permissions"
                        className="p-2 rounded-xl border border-gray-200 text-gray-600 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      {!isSelf && (
                        <>
                          <button
                            onClick={() => handleToggleStatus(u)}
                            title={u.active ? 'Deactivate' : 'Activate'}
                            className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                              u.active
                                ? 'border-gray-200 text-amber-600 hover:bg-amber-50 hover:border-amber-200'
                                : 'border-emerald-200 text-emerald-600 bg-emerald-50 hover:bg-emerald-100'
                            }`}
                          >
                            <Power className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(u)}
                            disabled={deletingId === id}
                            title="Delete Faculty"
                            className="p-2 rounded-xl border border-gray-200 text-rose-600 hover:bg-rose-50 hover:border-rose-200 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {deletingId === id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Route & Scope Bar */}
                <div className="mt-4 pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-gray-500 font-medium">Portal Route:</span>
                    <code className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-800 font-mono text-[11px]">
                      {routePath}
                    </code>
                    {u.role === 'faculty' && (
                      <button
                        onClick={() => copyRoute(u.slug || slugPreview(u.name || u.email), id)}
                        className="p-1 rounded-md hover:bg-gray-100 text-gray-500 hover:text-gray-800 cursor-pointer"
                        title="Copy Faculty Portal URL"
                      >
                        {copiedId === id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                  {u.role === 'faculty' && (
                    <span className="px-2 py-0.5 rounded-lg bg-gray-100 text-gray-700 font-medium text-[11px]">
                      Scope: {u.dataScope === 'own' ? 'Own Content Only' : 'All Content (Collaborative)'}
                    </span>
                  )}
                </div>

                {/* Optional Details & Permissions */}
                {(u.subjects?.length || u.qualification || u.address) && (
                  <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                    {u.subjects && u.subjects.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5 text-blue-500" />
                        {u.subjects.join(', ')}
                      </span>
                    )}
                    {u.qualification && (
                      <span className="inline-flex items-center gap-1">
                        <GraduationCap className="w-3.5 h-3.5 text-indigo-500" />
                        {u.qualification}
                      </span>
                    )}
                    {u.address && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-rose-400" />
                        {u.address}
                      </span>
                    )}
                  </div>
                )}

                {u.role === 'faculty' && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(u.permissions || []).slice(0, 8).map((perm) => {
                      const def = PERMISSION_DEFINITIONS.find((d) => d.key === perm);
                      return (
                        <span
                          key={perm}
                          className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-100"
                        >
                          {def?.label || perm}
                        </span>
                      );
                    })}
                    {(u.permissions || []).length > 8 && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-gray-100 text-gray-600">
                        +{u.permissions.length - 8} more
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  {editingUser ? `Edit Faculty: ${editingUser.name || editingUser.email}` : 'Add New Faculty Member'}
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Portal Route Preview:{' '}
                  <code className="bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded font-mono">
                    {form.role === 'faculty' ? `/faculty/${slugPreview(form.name)}` : '/admin'}
                  </code>
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-xl hover:bg-gray-200 text-gray-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Main Required Details */}
              <div>
                <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-blue-600" />
                  Core Credentials (Required)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="e.g. Rahul Sharma"
                      className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Email / Gmail <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="rahul.sharma@gmail.com"
                      className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Phone Number <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="+91 9876543210"
                      className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Password {editingUser ? '(Optional - leave blank to keep)' : <span className="text-rose-500">*</span>}
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required={!editingUser}
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                        placeholder={editingUser ? 'Enter new password to reset' : 'Minimum 6 characters'}
                        className="w-full px-3.5 py-2.5 pr-10 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Optional Faculty Profile Details */}
              <div className="pt-4 border-t border-gray-100">
                <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-gray-400" />
                  Faculty Profile Details (Optional)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Designation</label>
                    <input
                      type="text"
                      value={form.designation}
                      onChange={(e) => setForm({ ...form, designation: e.target.value })}
                      placeholder="e.g. Senior Physics Faculty"
                      className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Subjects Taught</label>
                    <input
                      type="text"
                      value={form.subjects}
                      onChange={(e) => setForm({ ...form, subjects: e.target.value })}
                      placeholder="Physics, Chemistry (comma-separated)"
                      className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Qualification</label>
                    <input
                      type="text"
                      value={form.qualification}
                      onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                      placeholder="e.g. M.Sc, B.Ed"
                      className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Experience</label>
                    <input
                      type="text"
                      value={form.experience}
                      onChange={(e) => setForm({ ...form, experience: e.target.value })}
                      placeholder="e.g. 6 Years"
                      className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Joining Date</label>
                    <input
                      type="date"
                      value={form.joiningDate}
                      onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Address</label>
                    <input
                      type="text"
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      placeholder="City / Full Address"
                      className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Bio / Notes</label>
                    <textarea
                      rows={2}
                      value={form.bio}
                      onChange={(e) => setForm({ ...form, bio: e.target.value })}
                      placeholder="Short faculty bio or internal notes..."
                      className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Workspace & Data Scope */}
              <div className="pt-4 border-t border-gray-100">
                <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-indigo-600" />
                  Multi-Faculty Workspace Scope & Status
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-3.5 rounded-2xl border border-gray-200 bg-gray-50/70">
                    <label className="block text-xs font-bold text-gray-800 mb-1.5">Content Visibility Scope</label>
                    <select
                      value={form.dataScope}
                      onChange={(e) => setForm({ ...form, dataScope: e.target.value as 'all' | 'own' })}
                      className="w-full px-3 py-2 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500"
                    >
                      <option value="all">All Content (Collaborative — shared batches, courses & live classes)</option>
                      <option value="own">Own Content Only (Isolated — only sees items they created)</option>
                    </select>
                    <p className="text-[11px] text-gray-500 mt-1.5">
                      Multiple faculty can work simultaneously without conflicts in either mode.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl border border-gray-200 bg-gray-50/70 flex flex-col justify-between">
                    <div>
                      <label className="block text-xs font-bold text-gray-800 mb-1.5">Account Status</label>
                      <label className="inline-flex items-center gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.active}
                          onChange={(e) => setForm({ ...form, active: e.target.checked })}
                          className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-sm font-medium text-gray-800">
                          {form.active ? 'Active (Can login and access assigned modules)' : 'Inactive (Login blocked)'}
                        </span>
                      </label>
                    </div>
                    {adminUser?.role === 'super_admin' && (
                      <div className="mt-2 flex items-center gap-3">
                        <span className="text-xs font-semibold text-gray-600">Role Type:</span>
                        <select
                          value={form.role}
                          onChange={(e) => setForm({ ...form, role: e.target.value as 'faculty' | 'admin' })}
                          className="px-2.5 py-1 text-xs bg-white border border-gray-200 rounded-lg"
                        >
                          <option value="faculty">Faculty (/faculty/name)</option>
                          <option value="admin">Co-Admin (Full Access)</option>
                        </select>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Role-Based Module Permissions */}
              {form.role === 'faculty' && (
                <div className="pt-4 border-t border-gray-100">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                    <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-blue-600" />
                      Module Permissions ({form.permissions.length} selected)
                    </h3>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => applyPreset(PERMISSION_DEFINITIONS.map((d) => d.key))}
                        className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                      >
                        Select All
                      </button>
                      <span className="text-gray-300">|</span>
                      <button
                        type="button"
                        onClick={() => applyPreset([])}
                        className="text-xs font-semibold text-gray-500 hover:underline cursor-pointer"
                      >
                        Clear All
                      </button>
                    </div>
                  </div>

                  {/* Quick Role Presets */}
                  <div className="flex flex-wrap gap-2 mb-4">
                    {FACULTY_ROLE_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset.permissions)}
                        title={preset.description}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer"
                      >
                        + {preset.label}
                      </button>
                    ))}
                  </div>

                  {/* Grouped Permissions */}
                  <div className="space-y-4">
                    {permissionGroups.map(([groupName, defs]) => (
                      <div key={groupName} className="border border-gray-200 rounded-2xl p-4 bg-gray-50/40">
                        <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2.5">
                          {groupName}
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {defs.map((def) => {
                            const checked = form.permissions.includes(def.key);
                            return (
                              <label
                                key={def.key}
                                className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                                  checked
                                    ? 'bg-blue-50/70 border-blue-300 shadow-2xs'
                                    : 'bg-white border-gray-200 hover:border-gray-300'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => togglePermission(def.key)}
                                  className="mt-0.5 w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-gray-900 leading-tight">{def.label}</p>
                                  <p className="text-[11px] text-gray-500 leading-snug mt-0.5">{def.description}</p>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Footer */}
              <div className="pt-4 border-t border-gray-200 flex items-center justify-end gap-3 sticky bottom-0 bg-white py-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingUser ? 'Save Changes' : 'Create Faculty Account'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
