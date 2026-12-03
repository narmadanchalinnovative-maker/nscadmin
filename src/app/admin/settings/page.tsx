'use client';

import { useState, useEffect } from 'react';
import { doc, getDoc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '@/lib/firebase';
import { ApiService } from '@/lib/api-service';
import { useAuth } from '@/lib/auth-context';
import { toast } from 'sonner';
import { Loader2, Save, Trash2, Mail, Send } from 'lucide-react';
import { ImageUpload } from '@/components/admin/ImageUpload';

export default function SettingsPage() {
  const { adminUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [building, setBuilding] = useState(false);
  const [logoUrl, setLogoUrl] = useState('');
  const [cpanelLogoUrl, setCpanelLogoUrl] = useState('');

  // Gmail SMTP State
  const [smtpEnabled, setSmtpEnabled] = useState(true);
  const [smtpHost, setSmtpHost] = useState('smtp.gmail.com');
  const [smtpPort, setSmtpPort] = useState(465);
  const [smtpSecure, setSmtpSecure] = useState(true);
  const [smtpUser, setSmtpUser] = useState('c66ad9001@smtp-brevo.com');
  const [smtpFromEmail, setSmtpFromEmail] = useState('narmadanchalinnovative@gmail.com');
  const [smtpFromName, setSmtpFromName] = useState('Narmadanchal Smart Classes');
  const [smtpPass, setSmtpPass] = useState('');
  const [smtpHasPassword, setSmtpHasPassword] = useState(false);
  const [savingSmtp, setSavingSmtp] = useState(false);
  const [testEmailTo, setTestEmailTo] = useState('narmadanchalinnovative@gmail.com');
  const [testingSmtp, setTestingSmtp] = useState(false);

  // Privacy Policy & Terms of Service
  const [privacyTitle, setPrivacyTitle] = useState('Privacy Policy');
  const [privacyUpdatedAt, setPrivacyUpdatedAt] = useState('Today');
  const [privacyContent, setPrivacyContent] = useState('');
  const [termsTitle, setTermsTitle] = useState('Terms of Service');
  const [termsUpdatedAt, setTermsUpdatedAt] = useState('Today');
  const [termsContent, setTermsContent] = useState('');
  const [savingLegal, setSavingLegal] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        try {
          const res = await ApiService.get('/admin/data/app_config/branding');
          if (res?.success && res.data) {
            const val = res.data.value || res.data;
            setLogoUrl(val.logoUrl || '');
            setCpanelLogoUrl(val.cpanelLogoUrl || '');
            setLoading(false);
            return;
          }
        } catch (vpsErr) {
          console.warn('VPS branding fetch warning, checking Firestore fallback:', vpsErr);
        }

        const docRef = doc(db, 'app_config', 'branding');
        const snapshot = await getDoc(docRef);
        if (snapshot.exists()) {
          setLogoUrl(snapshot.data().logoUrl || '');
        }
      } catch (error) {
        console.error('Error fetching branding settings:', error);
        toast.error('Failed to load branding settings');
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
    ApiService.get('/admin/smtp/config')
      .then((res) => {
        if (res?.success && res.config) {
          setSmtpEnabled(res.config.enabled ?? true);
          setSmtpHost(res.config.host || 'smtp.gmail.com');
          setSmtpPort(Number(res.config.port || 465));
          setSmtpSecure(res.config.secure ?? true);
          setSmtpUser(res.config.user || 'c66ad9001@smtp-brevo.com');
          setSmtpFromEmail(res.config.fromEmail || 'narmadanchalinnovative@gmail.com');
          setSmtpFromName(res.config.fromName || 'Narmadanchal Smart Classes');
          setSmtpHasPassword(Boolean(res.config.hasPassword));
        }
      })
      .catch(() => {});
    ApiService.get('/admin/legal')
      .then((res) => {
        if (res?.success && res.data) {
          setPrivacyTitle(res.data.privacyTitle || 'Privacy Policy');
          setPrivacyUpdatedAt(res.data.privacyUpdatedAt || 'Today');
          setPrivacyContent(res.data.privacyContent || '');
          setTermsTitle(res.data.termsTitle || 'Terms of Service');
          setTermsUpdatedAt(res.data.termsUpdatedAt || 'Today');
          setTermsContent(res.data.termsContent || '');
        }
      })
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    if (!adminUser) return;
    
    setSaving(true);
    try {
      const payload = {
        logoUrl,
        cpanelLogoUrl,
        updatedBy: adminUser.email,
        createdBy: adminUser.email,
      };
      await ApiService.put('/admin/data/app_config/branding', payload);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('cpanel-branding-updated', { detail: { cpanelLogoUrl } }));
      }

      try {
        const docRef = doc(db, 'app_config', 'branding');
        await setDoc(docRef, {
          ...payload,
          updatedAt: serverTimestamp(),
        }, { merge: true });
      } catch (fbErr) {
        console.warn('Firestore branding sync warning:', fbErr);
      }
      
      toast.success('Settings saved successfully');
    } catch (error) {
      console.error('Error saving settings:', error);
      toast.error('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleResetLogo = async () => {
    if (!confirm('Remove the custom app logo?')) return;
    setSaving(true);
    try {
      await ApiService.delete('/admin/data/app_config/branding');
      try {
        await deleteDoc(doc(db, 'app_config', 'branding'));
      } catch (_) {}
      setLogoUrl('');
      toast.success('App logo removed');
    } catch (error) {
      console.error('Error removing logo:', error);
      toast.error('Failed to remove logo');
    } finally {
      setSaving(false);
    }
  };

  const handleBuildApk = async () => {
    if (!logoUrl) {
      toast.error('Please upload and save a logo first.');
      return;
    }
    
    if (!confirm('Are you sure you want to trigger a remote APK build? This process will take 5-10 minutes on GitHub Actions.')) return;
    
    setBuilding(true);
    try {
      const triggerApkBuild = httpsCallable(functions, 'triggerApkBuild');
      await triggerApkBuild({
        appIconUrl: logoUrl,
        notificationIconUrl: logoUrl,
      });
      toast.success('Build triggered successfully! Check GitHub Actions for progress.');
    } catch (error: any) {
      console.error('Build trigger failed:', error);
      toast.error(error.message || 'Failed to trigger build');
    } finally {
      setBuilding(false);
    }
  };

  const handleSaveSmtp = async () => {
    setSavingSmtp(true);
    try {
      const res = await ApiService.put('/admin/smtp/config', {
        enabled: smtpEnabled,
        host: smtpHost,
        port: Number(smtpPort),
        secure: smtpSecure,
        user: smtpUser,
        fromName: smtpFromName,
        fromEmail: smtpFromEmail || smtpUser,
        ...(smtpPass.trim() ? { pass: smtpPass.trim() } : {}),
      });
      if (res?.success) {
        setSmtpHasPassword(Boolean(res.config?.hasPassword));
        setSmtpPass('');
        toast.success('Gmail SMTP configuration saved!');
      } else {
        toast.error(res?.message || 'Failed to save SMTP config');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save SMTP config');
    } finally {
      setSavingSmtp(false);
    }
  };

  const handleTestSmtp = async () => {
    if (!testEmailTo.trim()) {
      toast.error('Enter an email address to send a test email');
      return;
    }
    setTestingSmtp(true);
    try {
      const res = await ApiService.post('/admin/smtp/test', { to: testEmailTo.trim() });
      if (res?.success) {
        toast.success(res.message || `Test email sent to ${testEmailTo}`);
      } else {
        toast.error(res?.message || 'SMTP test failed');
      }
    } catch (err: any) {
      toast.error(err?.message || 'SMTP test failed — check Gmail App Password');
    } finally {
      setTestingSmtp(false);
    }
  };

  const handleSaveLegal = async () => {
    setSavingLegal(true);
    try {
      const res = await ApiService.put('/admin/legal', {
        privacyTitle,
        privacyUpdatedAt,
        privacyContent,
        termsTitle,
        termsUpdatedAt,
        termsContent,
      });
      if (res?.success) {
        toast.success('Privacy Policy & Terms of Service updated!');
      } else {
        toast.error(res?.message || 'Failed to save legal documents');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save legal documents');
    } finally {
      setSavingLegal(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Settings & Branding</h1>
        <p className="text-sm text-gray-500">Manage app-wide branding assets</p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-6">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-4">App Logo</h2>
          <p className="text-sm text-gray-600 mb-4">
            Upload the main logo for your app. This logo will appear on the splash screen, 
            dashboard headers, and various other places within the mobile app.
          </p>
          
          <div className="max-w-md">
            <ImageUpload
              value={logoUrl}
              onChange={(url) => setLogoUrl(url)}
              storagePath="branding"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900 mb-2">CPanel Sidebar Logo</h2>
          <p className="text-sm text-gray-600 mb-4">
            Upload a custom square logo for the CPanel admin sidebar header (replaces the default &ldquo;C&rdquo; icon).
          </p>
          <div className="max-w-md flex items-start gap-3">
            <div className="flex-1">
              <ImageUpload
                value={cpanelLogoUrl}
                onChange={async (url) => {
                  setCpanelLogoUrl(url);
                  if (adminUser) {
                    try {
                      await ApiService.put('/admin/data/app_config/branding', {
                        logoUrl,
                        cpanelLogoUrl: url,
                        updatedBy: adminUser.email,
                        createdBy: adminUser.email,
                      });
                      if (typeof window !== 'undefined') {
                        window.dispatchEvent(new CustomEvent('cpanel-branding-updated', { detail: { cpanelLogoUrl: url } }));
                      }
                      toast.success('CPanel logo saved to VPS!');
                    } catch {}
                  }
                }}
                storagePath="branding"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              {logoUrl && !cpanelLogoUrl && (
                <button
                  type="button"
                  onClick={async () => {
                    setCpanelLogoUrl(logoUrl);
                    if (adminUser) {
                      await ApiService.put('/admin/data/app_config/branding', {
                        logoUrl,
                        cpanelLogoUrl: logoUrl,
                        updatedBy: adminUser.email,
                        createdBy: adminUser.email,
                      });
                      if (typeof window !== 'undefined') {
                        window.dispatchEvent(new CustomEvent('cpanel-branding-updated', { detail: { cpanelLogoUrl: logoUrl } }));
                      }
                      toast.success('App logo applied to CPanel!');
                    }
                  }}
                  className="px-3 py-2 text-xs font-semibold text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50 cursor-pointer whitespace-nowrap"
                >
                  Use App Logo
                </button>
              )}
              {cpanelLogoUrl && (
                <button
                  type="button"
                  onClick={() => setCpanelLogoUrl('')}
                  className="px-3 py-2 text-xs font-semibold text-red-600 border border-red-200 rounded-lg hover:bg-red-50 cursor-pointer whitespace-nowrap"
                >
                  Reset to &ldquo;C&rdquo;
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-gray-100 flex justify-between items-center">
          <button
            type="button"
            onClick={handleResetLogo}
            disabled={saving || !logoUrl}
            className="flex items-center gap-2 text-red-600 border border-red-200 px-4 py-2 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-40"
          >
            <Trash2 className="w-4 h-4" />
            Remove Logo
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </div>
      
      <div className="mt-8 bg-blue-50 border-l-4 border-blue-500 p-6 rounded-r-lg shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-blue-900">Generate Native App Build (APK)</h3>
            <div className="mt-2 text-sm text-blue-800 space-y-2">
              <p>
                To apply this logo as your <b>Home Screen App Icon</b> and <b>Push Notification Icon</b>, 
                we must compile a completely new APK via our automated CI/CD pipeline on GitHub.
              </p>
              <p>
                Clicking the button below will securely send your logo to the build server and generate a new APK automatically.
              </p>
            </div>
          </div>
          <button
            onClick={handleBuildApk}
            disabled={building || !logoUrl}
            className="flex-shrink-0 flex items-center justify-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-xl hover:bg-blue-700 transition-colors shadow-md disabled:opacity-50 font-medium"
          >
            {building ? <Loader2 className="w-5 h-5 animate-spin" /> : null}
            {building ? 'Triggering Build...' : '🚀 Generate New APK'}
          </button>
        </div>
      </div>

      {/* Gmail SMTP Settings Card */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <Mail className="w-5 h-5 text-blue-600" />
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Gmail / SMTP Email Server</h2>
              <p className="text-xs text-gray-500">
                Sender: <b>{smtpUser}</b> {smtpHasPassword ? '• App Password Saved ✓' : '• App Password Required'}
              </p>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={smtpEnabled}
              onChange={(e) => setSmtpEnabled(e.target.checked)}
            />
            <span>Enable SMTP Emails</span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Gmail / SMTP User</label>
            <input
              type="email"
              value={smtpUser}
              onChange={(e) => setSmtpUser(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Gmail App Password (16-char) {smtpHasPassword && <span className="text-emerald-600">(Leave blank to keep saved)</span>}
            </label>
            <input
              type="password"
              value={smtpPass}
              onChange={(e) => setSmtpPass(e.target.value)}
              placeholder={smtpHasPassword ? '••••••••••••••••' : 'xxxx xxxx xxxx xxxx'}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Sender Display Name</label>
            <input
              type="text"
              value={smtpFromName}
              onChange={(e) => setSmtpFromName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Sender From Email</label>
            <input
              type="email"
              value={smtpFromEmail}
              onChange={(e) => setSmtpFromEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">SMTP Host</label>
              <input
                type="text"
                value={smtpHost}
                onChange={(e) => setSmtpHost(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Port (465 SSL / 587 TLS)</label>
              <input
                type="number"
                value={smtpPort}
                onChange={(e) => {
                  const p = Number(e.target.value);
                  setSmtpPort(p);
                  setSmtpSecure(p === 465);
                }}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-100">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <input
              type="email"
              value={testEmailTo}
              onChange={(e) => setTestEmailTo(e.target.value)}
              placeholder="Recipient for test email"
              className="px-3 py-2 text-sm border border-gray-300 rounded-lg min-w-[220px]"
            />
            <button
              type="button"
              onClick={handleTestSmtp}
              disabled={testingSmtp}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
            >
              {testingSmtp ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>{testingSmtp ? 'Sending...' : 'Send Test Email'}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={handleSaveSmtp}
            disabled={savingSmtp}
            className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700 text-sm font-medium disabled:opacity-50 cursor-pointer"
          >
            {savingSmtp ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{savingSmtp ? 'Saving...' : 'Save SMTP Config'}</span>
          </button>
        </div>
      </div>

      {/* Privacy Policy & Terms of Service Editor */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Privacy Policy &amp; Terms of Service</h2>
            <p className="text-xs text-gray-500">Updates appear live inside the Flutter mobile app Settings &rarr; Privacy Policy / Terms of Service</p>
          </div>
          <button
            type="button"
            onClick={handleSaveLegal}
            disabled={savingLegal}
            className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700 text-sm font-medium disabled:opacity-50 cursor-pointer"
          >
            {savingLegal ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{savingLegal ? 'Saving...' : 'Save Legal Docs'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-gray-800">Privacy Policy</h3>
            <div className="grid grid-cols-2 gap-2">
              <input value={privacyTitle} onChange={(e) => setPrivacyTitle(e.target.value)} placeholder="Title" className="px-3 py-2 text-sm border border-gray-300 rounded-lg" />
              <input value={privacyUpdatedAt} onChange={(e) => setPrivacyUpdatedAt(e.target.value)} placeholder="Last Updated" className="px-3 py-2 text-sm border border-gray-300 rounded-lg" />
            </div>
            <textarea
              rows={8}
              value={privacyContent}
              onChange={(e) => setPrivacyContent(e.target.value)}
              placeholder="Enter Privacy Policy content..."
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
            />
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-bold text-gray-800">Terms of Service</h3>
            <div className="grid grid-cols-2 gap-2">
              <input value={termsTitle} onChange={(e) => setTermsTitle(e.target.value)} placeholder="Title" className="px-3 py-2 text-sm border border-gray-300 rounded-lg" />
              <input value={termsUpdatedAt} onChange={(e) => setTermsUpdatedAt(e.target.value)} placeholder="Last Updated" className="px-3 py-2 text-sm border border-gray-300 rounded-lg" />
            </div>
            <textarea
              rows={8}
              value={termsContent}
              onChange={(e) => setTermsContent(e.target.value)}
              placeholder="Enter Terms of Service content..."
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
