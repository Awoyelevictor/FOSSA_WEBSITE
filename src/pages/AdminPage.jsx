import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ExternalLink,
  Eye,
  EyeOff,
  Pencil,
  ShieldCheck,
} from 'lucide-react';
import { LayoutDashboard } from '../components/animate-ui/icons/layout-dashboard';
import { Bell } from '../components/animate-ui/icons/bell';
import { Clock } from '../components/animate-ui/icons/clock';
import { ClipboardList } from '../components/animate-ui/icons/clipboard-list';
import { Layers } from '../components/animate-ui/icons/layers';
import { Users } from '../components/animate-ui/icons/users';
import { LogOut } from '../components/animate-ui/icons/log-out';
import { Menu } from '../components/animate-ui/icons/menu';
import { X } from '../components/animate-ui/icons/x';
import { Plus } from '../components/animate-ui/icons/plus';
import { Search } from '../components/animate-ui/icons/search';
import { Sun } from '../components/animate-ui/icons/sun';
import { Moon } from '../components/animate-ui/icons/moon';
import { Trash2 } from '../components/animate-ui/icons/trash-2';
import { List } from '../components/animate-ui/icons/list';
import { CheckCheck } from '../components/animate-ui/icons/check-check';
import { adminRequest, supabase } from '../lib/adminApi';
import { useTheme } from '../context/ThemeContext';
import { FOSSA_DEPARTMENTS, FOSSA_LEVELS, getAudienceLabel, isGeneralResource } from '../lib/resourceTargeting';

const navItems = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'announcements', label: 'Announcements', icon: Bell },
  { id: 'events', label: 'Events', icon: Clock },
  { id: 'resources', label: 'Resources', icon: ClipboardList },
  { id: 'gallery', label: 'Gallery', icon: Layers },
  { id: 'site-content', label: 'Site Content', icon: List },
  { id: 'applications', label: 'Lecturer Applications', icon: CheckCheck },
  { id: 'users', label: 'Users & Roles', icon: Users },
  { id: 'audit', label: 'Activity', icon: CheckCheck },
];

const meta = {
  announcements: ['Announcements', 'Manage notices and updates.'],
  events: ['Events', 'Manage dates, venues, and event details.'],
  resources: ['Resources', 'Manage lecture notes and study materials.'],
  gallery: ['Gallery', 'Manage photos and captions.'],
  'site-content': [
    'Site Content',
    'Manage executives, the Faculty Handbook PDF, and official Semester Calendar dates.',
  ],
};

const empty = {
  title: '',
  description: '',
  image: '',
  date: '',
  venue: '',
  category: '',
  url: '',
  account_email: '',
  audience: 'all',
  department: '',
  level: '',
};

const inputCls =
  'mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white';

export const AdminPage = () => {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [session, setSession] = useState(null);
  const [verifiedRole, setVerifiedRole] = useState(null);
  const [active, setActive] = useState('overview');
  const [items, setItems] = useState([]);
  const [users, setUsers] = useState([]);
  const [applications, setApplications] = useState([]);
  const [reviewingId, setReviewingId] = useState('');
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const [published, setPublished] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState('student');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [publishingId, setPublishingId] = useState(null);
  const [uploadingField, setUploadingField] = useState(null);
  const [uploadedNames, setUploadedNames] = useState({ image: '', url: '' });

  const handleUpload = async (fieldKey, file) => {
    if (!file || !session?.access_token) return;
    setUploadingField(fieldKey);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin-upload', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + session.access_token,
          'Content-Type': file.type || 'application/octet-stream',
          'X-File-Name': encodeURIComponent(file.name),
        },
        body: file,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw Error(result.error || 'Could not upload file.');
      setForm((prev) => ({ ...prev, [fieldKey]: result.url }));
      setUploadedNames((prev) => ({ ...prev, [fieldKey]: result.name || file.name }));
      setNotice((fieldKey === 'image' ? 'Image' : 'File') + ' uploaded.');
    } catch (e) {
      setError(e.message || 'Upload failed.');
    } finally {
      setUploadingField(null);
    }
  };

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) {
      setVerifiedRole(null);
      return;
    }
    let alive = true;
    setVerifiedRole(null);
    (async () => {
      try {
        const res = await fetch('/api/auth/profile', {
          headers: { Authorization: 'Bearer ' + session.access_token },
        });
        const p = await res.json().catch(() => ({}));
        if (!res.ok) throw Error(p.error || 'Could not verify admin access.');
        if (!['editor', 'admin', 'super_admin'].includes(p.role) && !p.can_edit_content) {
          throw Error('This account does not have content-editor access.');
        }
        const superAdminEmail = String(
          import.meta.env.VITE_SUPER_ADMIN_EMAIL || 'fossaadelekeuniversity@gmail.com'
        )
          .trim()
          .toLowerCase();
        if (
          p.role === 'super_admin' &&
          String(session.user.email || '').trim().toLowerCase() !== superAdminEmail
        ) {
          throw Error('Super Admin access is restricted to the designated FOSSA account.');
        }
        if (alive) setVerifiedRole(['editor', 'admin', 'super_admin'].includes(p.role) ? p.role : 'editor');
      } catch (e) {
        if (alive) {
          setError(e.message || 'Could not verify admin access.');
          await supabase?.auth.signOut();
          setSession(null);
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [session]);

  const load = useCallback(
    async (section = active) => {
      if (!session) return;
      setLoading(true);
      setError('');
      try {
        if (section === 'users') {
          setUsers((await adminRequest('users')).users || []);
        } else if (section === 'applications') {
          setApplications((await adminRequest('lecturer-applications')).applications || []);
        } else if (section === 'audit') {
          setLogs((await adminRequest('audit')).logs || []);
        } else if (section === 'overview') {
          const isAdminRole = ['admin', 'super_admin'].includes(verifiedRole);
          const contentPromise = Promise.all(
            Object.keys(meta).map(async (t) => [t, (await adminRequest('content/' + t)).items || []])
          );
          const [groups, usersRes, auditRes] = await Promise.all([
            contentPromise,
            isAdminRole ? adminRequest('users').catch(() => ({ users: [] })) : Promise.resolve({ users: [] }),
            isAdminRole ? adminRequest('audit').catch(() => ({ logs: [] })) : Promise.resolve({ logs: [] }),
          ]);
          setItems(groups.flatMap(([t, a]) => a.map((x) => ({ ...x, content_type: t }))));
          if (isAdminRole) {
            setUsers(usersRes.users || []);
            setLogs(auditRes.logs || []);
          }
        } else {
          setItems((await adminRequest('content/' + section)).items || []);
        }
      } catch (e) {
        setError(e.message || 'Could not load data.');
      } finally {
        setLoading(false);
      }
    },
    [session, active, verifiedRole]
  );

  useEffect(() => {
    if (session && verifiedRole) load(active);
  }, [session, verifiedRole, active, load]);

  const counts = useMemo(
    () =>
      Object.fromEntries(
        Object.keys(meta).map((t) => [t, items.filter((i) => i.content_type === t).length])
      ),
    [items]
  );

  const publishedCount = useMemo(() => items.filter((i) => i.published).length, [items]);
  const recentItems = useMemo(
    () =>
      [...items]
        .sort((a, b) => new Date(b.updated_at || 0) - new Date(a.updated_at || 0))
        .slice(0, 6),
    [items]
  );

  const filteredItems = useMemo(
    () =>
      items.filter((item) => {
        const p = item.payload || {};
        const q = query.trim().toLowerCase();
        const matchQ =
          !q ||
          [p.title, p.description, p.category, p.venue].some((v) =>
            String(v || '').toLowerCase().includes(q)
          );
        const matchS =
          statusFilter === 'all' || (statusFilter === 'published' ? item.published : !item.published);
        return matchQ && matchS;
      }),
    [items, query, statusFilter]
  );

  const login = async (e) => {
    e.preventDefault();
    setError('');
    if (!supabase) {
      setError('Supabase is not configured. Follow ADMIN_SETUP.md.');
      return;
    }
    const { error: err } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (err) setError(err.message);
  };

  const logout = async () => {
    await supabase?.auth.signOut();
    setSession(null);
    setItems([]);
    setUsers([]);
    setLogs([]);
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const payload = Object.fromEntries(
        Object.entries(form)
          .map(([k, v]) => [k, String(v || '').trim()])
          .filter(([, v]) => v)
      );
      if (!payload.title) throw Error('Title is required.');
      if (active === 'site-content' && !/executive/i.test(payload.category || '')) {
        delete payload.account_email;
      }
      if (active === 'resources' || active === 'announcements') {
        if (payload.audience === 'all' || (!payload.department && !payload.level)) {
          payload.audience = 'all';
          payload.department = '';
          payload.level = '';
        } else {
          payload.audience = 'targeted';
        }
      } else {
        delete payload.audience;
        delete payload.department;
        delete payload.level;
      }
      for (const key of ['image', 'url']) {
        if (payload[key]) {
          let parsed;
          try {
            parsed = new URL(payload[key]);
          } catch {
            throw Error((key === 'image' ? 'Image' : 'Resource') + ' URL is invalid.');
          }
          if (!['http:', 'https:'].includes(parsed.protocol)) {
            throw Error('Only HTTP or HTTPS URLs are allowed.');
          }
        }
      }
      const result = await adminRequest('content/' + active + (editing ? '/' + editing : ''), {
        method: editing ? 'PUT' : 'POST',
        body: { payload, published },
      });
      setForm(empty);
      setUploadedNames({ image: '', url: '' });
      setEditing(null);
      setFormOpen(false);
      setNotice(
        result.executiveAccess?.granted
          ? 'Saved. Executive content-editor access granted.'
          : result.executiveAccess?.granted === false
            ? 'Saved. Executive already has equal or higher access.'
            : 'Saved.'
      );
      await load(active);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const togglePublished = async (item) => {
    setPublishingId(item.id);
    setError('');
    setNotice('');
    try {
      await adminRequest('content/' + active + '/' + item.id, {
        method: 'PATCH',
        body: { published: !item.published },
      });
      setNotice(item.published ? 'Moved to drafts.' : 'Published.');
      await load(active);
    } catch (e) {
      setError(e.message || 'Could not update status.');
    } finally {
      setPublishingId(null);
    }
  };

  const remove = async (item) => {
    if (!confirm('Delete “' + (item.payload?.title || 'this item') + '”?')) return;
    try {
      await adminRequest('content/' + active + '/' + item.id, { method: 'DELETE' });
      setNotice('Deleted.');
      await load(active);
    } catch (e) {
      setError(e.message);
    }
  };

  const invite = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await adminRequest('users', {
        method: 'POST',
        body: { email: inviteEmail.trim(), displayName: inviteName.trim(), role: inviteRole },
      });
      setInviteEmail('');
      setInviteName('');
      setInviteRole('student');
      setNotice('Invitation sent.');
      await load('users');
    } catch (e) {
      setError(e.message);
    }
  };

  const changeRole = async (id, role) => {
    try {
      await adminRequest('users/' + id, { method: 'PATCH', body: { role } });
      setNotice('Role updated.');
      await load('users');
    } catch (e) {
      setError(e.message);
      await load('users');
    }
  };

  const deleteUser = async (u) => {
    if (!confirm('Delete ' + (u.email || u.id) + '?')) return;
    try {
      await adminRequest('users/' + u.id, { method: 'DELETE' });
      setNotice('Account deleted.');
      await load('users');
    } catch (e) {
      setError(e.message);
    }
  };

  const reviewApplication = async (userId, decision) => {
    const label = decision === 'approved' ? 'approve' : 'reject';
    if (!confirm(`Are you sure you want to ${label} this lecturer application?`)) return;
    setReviewingId(userId);
    setError('');
    setNotice('');
    try {
      await adminRequest(`lecturer-applications/${userId}/review`, {
        method: 'POST',
        body: { decision },
      });
      setNotice(
        decision === 'approved'
          ? 'Application approved. User role updated to lecturer.'
          : 'Application rejected. User remains a student.'
      );
      await load('applications');
    } catch (e) {
      setError(e.message || `Could not ${label} application.`);
    } finally {
      setReviewingId('');
    }
  };

  const goTo = (id) => {
    setActive(id);
    setEditing(null);
    setForm(empty);
    setUploadedNames({ image: '', url: '' });
    setFormOpen(false);
    setQuery('');
    setStatusFilter('all');
    setError('');
    setNotice('');
    setSidebarOpen(false);
  };

  // Loading verification
  if (session && !verifiedRole) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
        <div className="text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-3 border-indigo-200 border-t-indigo-600" />
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
            Checking access…
          </p>
        </div>
      </main>
    );
  }

  // Sign-in screen
  if (!session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
        <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 md:grid-cols-[.9fr_1.1fr]">
          <aside className="hidden flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-10 text-center text-white md:flex">
            <img src="/logo.png" alt="FOSSA" className="h-36 w-36 object-contain drop-shadow-xl" />
            <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-indigo-300">
              FOSSA Admin
            </p>
            <h2 className="mt-2 text-2xl font-black">Control Centre</h2>
          </aside>

          <section className="p-8 sm:p-10">
            <div className="mb-6 flex items-center gap-3 md:hidden">
              <img src="/logo.png" alt="FOSSA" className="h-10 w-10 object-contain" />
              <span className="font-black text-slate-900 dark:text-white">FOSSA Admin</span>
            </div>

            <h1 className="text-2xl font-black text-slate-900 dark:text-white">Admin sign in</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Sign in with your authorized account.
            </p>

            <form onSubmit={login} className="mt-6 space-y-4">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                Email
                <input
                  className={inputCls}
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@example.com"
                />
              </label>

              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                <span className="flex items-center justify-between">
                  <span>Password</span>
                  <button
                    type="button"
                    onClick={() => navigate('/forgot-password')}
                    className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Forgot password?
                  </button>
                </span>
                <span className="relative mt-1 block">
                  <input
                    className={inputCls + ' mt-0 pr-10'}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </span>
              </label>

              {error && (
                <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">
                  {error}
                </p>
              )}

              <button
                disabled={!supabase}
                className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                Sign in
              </button>

              <Link
                to="/"
                className="block pt-1 text-center text-xs font-semibold text-slate-500 hover:text-indigo-600 dark:text-slate-400"
              >
                Back to website
              </Link>
            </form>
          </section>
        </div>
      </main>
    );
  }

  const isAdmin = ['admin', 'super_admin'].includes(verifiedRole);
  const canDeleteAccounts = verifiedRole === 'super_admin';
  const current = meta[active];
  const visibleNav = navItems.filter(
    ({ id }) =>
      (!['users', 'audit', 'applications'].includes(id) || isAdmin) &&
      (id !== 'site-content' || verifiedRole !== 'editor')
  );

  const pageTitle =
    active === 'overview'
      ? 'Overview'
      : active === 'applications'
        ? 'Lecturer Applications'
        : active === 'users'
          ? 'Users & Roles'
          : active === 'audit'
            ? 'Activity'
            : current?.[0] || 'Admin';

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Simple Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:static lg:translate-x-0 transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <Link to="/" className="flex items-center gap-2.5">
            <img src="/logo.png" alt="FOSSA" className="h-8 w-8 object-contain" />
            <span className="text-base font-black tracking-tight text-slate-900 dark:text-white">
              FOSSA Admin
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 lg:hidden"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {visibleNav.map(({ id, label, icon: Icon }) => {
            const isActive = active === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => goTo(id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-semibold transition ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" animateOnHover={true} animateOnTap={true} />
                <span>{label}</span>
              </button>
            );
          })}

          {isAdmin && (
            <div className="mt-4 space-y-1 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => navigate('/admin/academic')}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <ExternalLink size={15} />
                <span>Level Advisors</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/elections')}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <ExternalLink size={15} />
                <span>Elections</span>
              </button>
              <Link
                to="/"
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <ExternalLink size={15} />
                <span>Public Site</span>
              </Link>
            </div>
          )}
        </nav>

        <div className="border-t border-slate-100 p-3 dark:border-slate-800">
          <div className="mb-2 px-3">
            <p className="truncate text-xs font-bold text-slate-800 dark:text-slate-200">
              {session.user.email}
            </p>
            <p className="text-[11px] capitalize text-slate-500 dark:text-slate-400">
              {String(verifiedRole).replace('_', ' ')}
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-red-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-red-400"
          >
            <LogOut className="h-4 w-4" animateOnHover={true} animateOnTap={true} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Clean Header */}
        <header className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900 md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">{pageTitle}</h1>
          </div>

          <div className="flex items-center gap-2">
            {current && (
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setForm(empty);
                  setPublished(true);
                  setFormOpen((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" animateOnHover={true} />
                <span>Add new</span>
              </button>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" animateOnHover={true} />
              ) : (
                <Moon className="h-4 w-4" animateOnHover={true} />
              )}
            </button>
          </div>
        </header>

        {/* Workspace */}
        <main className="flex-1 overflow-y-auto px-4 py-6 md:px-8">
          <div className="mx-auto max-w-5xl space-y-6">
            {(error || notice) && (
              <div
                role="status"
                className={`flex items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-sm ${
                  error
                    ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300'
                }`}
              >
                <span className="flex items-center gap-2">
                  {error ? <AlertCircle size={16} /> : <ShieldCheck size={16} />}
                  {error || notice}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setNotice('');
                  }}
                  aria-label="Dismiss"
                >
                  <X className="h-4 w-4 opacity-70" />
                </button>
              </div>
            )}

            {/* OVERVIEW */}
            {active === 'overview' && (() => {
              const draftCount = items.length - publishedCount;
              const pendingLecturers = users.filter(
                (u) => u.requested_role === 'lecturer' && u.role !== 'lecturer'
              ).length;
              const recentLogs = logs.slice(0, 5);
              const breakdown = [
                { id: 'announcements', label: 'Announcements', count: counts.announcements || 0, bar: 'bg-indigo-600' },
                { id: 'events', label: 'Events', count: counts.events || 0, bar: 'bg-violet-500' },
                { id: 'resources', label: 'Resources', count: counts.resources || 0, bar: 'bg-emerald-500' },
                { id: 'gallery', label: 'Gallery', count: counts.gallery || 0, bar: 'bg-amber-500' },
                ...(verifiedRole !== 'editor'
                  ? [{ id: 'site-content', label: 'Site Content', count: counts['site-content'] || 0, bar: 'bg-sky-500' }]
                  : []),
              ];
              const maxCount = Math.max(1, ...breakdown.map((b) => b.count));

              return (
                <div className="space-y-6">
                  {/* Header Strip */}
                  <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
                          FOSSA Control Centre
                        </h2>
                        <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                          {String(verifiedRole || '').replace('_', ' ')}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Live summary across content, users, and recent administrative actions.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          goTo('announcements');
                          setFormOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-indigo-700"
                      >
                        <Plus className="h-3.5 w-3.5" animateOnHover={true} />
                        Announcement
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          goTo('events');
                          setFormOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <Plus className="h-3.5 w-3.5" animateOnHover={true} />
                        Event
                      </button>
                      <button
                        type="button"
                        onClick={() => load('overview')}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        {loading ? 'Refreshing…' : 'Refresh'}
                      </button>
                    </div>
                  </div>

                  {/* KPI Row */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Total Content
                        </span>
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                          <Layers className="h-4 w-4" animateOnHover={true} />
                        </span>
                      </div>
                      <p className="mt-3 text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                        {items.length}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {publishedCount} published
                        </span>{' '}
                        · {draftCount} drafts
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => isAdmin && goTo('users')}
                      className={`rounded-2xl border border-slate-200 bg-white p-5 text-left transition dark:border-slate-800 dark:bg-slate-900 ${
                        isAdmin ? 'hover:border-indigo-400 cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Registered Users
                        </span>
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400">
                          <Users className="h-4 w-4" animateOnHover={true} />
                        </span>
                      </div>
                      <p className="mt-3 text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                        {isAdmin ? users.length : '—'}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {isAdmin
                          ? pendingLecturers > 0
                            ? `${pendingLecturers} lecturer request(s) pending`
                            : 'All role requests reviewed'
                          : 'Admin access only'}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => goTo('announcements')}
                      className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Notices &amp; Events
                        </span>
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
                          <Bell className="h-4 w-4" animateOnHover={true} />
                        </span>
                      </div>
                      <p className="mt-3 text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                        {(counts.announcements || 0) + (counts.events || 0)}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {counts.announcements || 0} notices · {counts.events || 0} events
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => goTo('resources')}
                      className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Academic Resources
                        </span>
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                          <ClipboardList className="h-4 w-4" animateOnHover={true} />
                        </span>
                      </div>
                      <p className="mt-3 text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                        {counts.resources || 0}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Notes, past papers &amp; guides
                      </p>
                    </button>
                  </div>

                  {/* Two-column Workspace */}
                  <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
                    {/* Recent Content Table */}
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          Recent content
                        </h3>
                        <button
                          type="button"
                          onClick={() => goTo('announcements')}
                          className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          Manage all
                        </button>
                      </div>
                      {loading ? (
                        <p className="py-12 text-center text-sm text-slate-500">Loading…</p>
                      ) : recentItems.length ? (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                              <tr>
                                <th className="px-5 py-3">Title</th>
                                <th className="px-5 py-3">Section</th>
                                <th className="px-5 py-3">Status</th>
                                <th className="px-5 py-3 text-right">Updated</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                              {recentItems.map((item) => (
                                <tr
                                  key={item.id}
                                  onClick={() => goTo(item.content_type)}
                                  className="cursor-pointer transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
                                >
                                  <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">
                                    {item.payload?.title || 'Untitled'}
                                  </td>
                                  <td className="px-5 py-3 text-xs capitalize text-slate-500 dark:text-slate-400">
                                    {String(item.content_type || '').replace('-', ' ')}
                                  </td>
                                  <td className="px-5 py-3">
                                    <span
                                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                        item.published
                                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                      }`}
                                    >
                                      <span
                                        className={`h-1.5 w-1.5 rounded-full ${
                                          item.published ? 'bg-emerald-500' : 'bg-slate-400'
                                        }`}
                                      />
                                      {item.published ? 'Published' : 'Draft'}
                                    </span>
                                  </td>
                                  <td className="px-5 py-3 text-right text-xs tabular-nums text-slate-400">
                                    {item.updated_at ? new Date(item.updated_at).toLocaleDateString() : '—'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p className="py-12 text-center text-sm text-slate-500">
                          No content yet. Click <strong>+ Announcement</strong> or pick a section to start.
                        </p>
                      )}
                    </section>

                    {/* Right Rail: Breakdown + Operations */}
                    <div className="space-y-6">
                      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          Content by section
                        </h3>
                        <div className="mt-4 space-y-3.5">
                          {breakdown.map((row) => (
                            <button
                              key={row.id}
                              type="button"
                              onClick={() => goTo(row.id)}
                              className="block w-full text-left group"
                            >
                              <div className="mb-1 flex items-center justify-between text-xs">
                                <span className="font-semibold text-slate-600 group-hover:text-indigo-600 dark:text-slate-300 dark:group-hover:text-indigo-400">
                                  {row.label}
                                </span>
                                <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                                  {row.count}
                                </span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                                <div
                                  className={`h-full rounded-full ${row.bar} transition-all duration-500`}
                                  style={{ width: `${row.count ? Math.max(8, (row.count / maxCount) * 100) : 0}%` }}
                                />
                              </div>
                            </button>
                          ))}
                        </div>
                      </section>

                      {isAdmin && (
                        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                            Operations
                          </h3>
                          <div className="mt-3 space-y-2">
                            <button
                              type="button"
                              onClick={() => navigate('/elections')}
                              className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-bold text-slate-700 transition hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-indigo-950/30"
                            >
                              <span>Election Centre</span>
                              <ExternalLink size={14} className="text-slate-400" />
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate('/admin/academic')}
                              className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-bold text-slate-700 transition hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-indigo-950/30"
                            >
                              <span>Level Advisors</span>
                              <ExternalLink size={14} className="text-slate-400" />
                            </button>
                            <button
                              type="button"
                              onClick={() => goTo('site-content')}
                              className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-bold text-slate-700 transition hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-indigo-950/30"
                            >
                              <span>Semester Calendar &amp; Exports</span>
                              <ExternalLink size={14} className="text-slate-400" />
                            </button>
                          </div>
                        </section>
                      )}
                    </div>
                  </div>

                  {/* Recent Activity */}
                  {isAdmin && (
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          Recent admin activity
                        </h3>
                        <button
                          type="button"
                          onClick={() => goTo('audit')}
                          className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          View log
                        </button>
                      </div>
                      {recentLogs.length ? (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                          {recentLogs.map((log) => (
                            <div
                              key={log.id}
                              className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs"
                            >
                              <div className="min-w-0">
                                <span className="font-bold capitalize text-slate-900 dark:text-white">
                                  {String(log.action || '').replaceAll('_', ' ')}
                                </span>
                                <span className="mx-1.5 text-slate-400">·</span>
                                <span className="text-slate-600 dark:text-slate-300">
                                  {log.details?.title || log.details?.email || log.entity_type}
                                </span>
                                <span className="ml-2 text-slate-400">
                                  by {log.actor_email || 'admin'}
                                </span>
                              </div>
                              <time className="tabular-nums text-slate-400">
                                {new Date(log.created_at).toLocaleString()}
                              </time>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="py-8 text-center text-xs text-slate-500">
                          No administrative activity recorded yet.
                        </p>
                      )}
                    </section>
                  )}
                </div>
              );
            })()}

            {/* CONTENT SECTIONS */}
            {current && (
              <>
                <p className="text-sm text-slate-500 dark:text-slate-400">{current[1]}</p>

                {active === 'site-content' && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(null);
                        setUploadedNames({ image: '', url: '' });
                        setForm({ ...empty, category: 'Semester Calendar: Resumption' });
                        setPublished(true);
                        setFormOpen(true);
                      }}
                      className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-300"
                    >
                      + Semester Calendar Date
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(null);
                        setUploadedNames({ image: '', url: '' });
                        setForm({ ...empty, category: 'Executive — President' });
                        setPublished(true);
                        setFormOpen(true);
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      + Executive Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(null);
                        setUploadedNames({ image: '', url: '' });
                        setForm({ ...empty, title: 'Faculty Handbook', category: 'Faculty Handbook' });
                        setPublished(true);
                        setFormOpen(true);
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      + Faculty Handbook PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const rows = items.filter((i) =>
                          /semester calendar/i.test(String(i.payload?.category || ''))
                        );
                        if (!rows.length) {
                          setError('No Semester Calendar dates to export yet.');
                          return;
                        }
                        const esc = (v) => '"' + String(v ?? '').replaceAll('"', '""') + '"';
                        const csv = [
                          ['Title', 'Category', 'Date', 'Venue', 'Description', 'Status'].join(','),
                          ...rows.map((r) =>
                            [
                              esc(r.payload?.title),
                              esc(r.payload?.category),
                              esc(r.payload?.date),
                              esc(r.payload?.venue),
                              esc(r.payload?.description),
                              esc(r.published ? 'Published' : 'Draft'),
                            ].join(',')
                          ),
                        ].join('\r\n');
                        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                        const a = document.createElement('a');
                        a.href = URL.createObjectURL(blob);
                        a.download = 'fossa-semester-calendar.csv';
                        a.click();
                        URL.revokeObjectURL(a.href);
                        setNotice('Exported ' + rows.length + ' calendar entries to CSV.');
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      Export Calendar (CSV)
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (
                            !window.confirm(
                              'Promote all students by +100 level (100→200, 200→300, ..., up to 600)? This is logged in Activity.'
                            )
                          )
                            return;
                          setError('');
                          setNotice('');
                          try {
                            const res = await adminRequest('promote-levels', { method: 'POST' });
                            setNotice(
                              `Levels promoted: ${res.promoted || 0} academic record(s) and ${res.authUpdated || 0} student profile(s) updated.`
                            );
                          } catch (e) {
                            setError(e.message || 'Could not promote levels.');
                          }
                        }}
                        className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                      >
                        Run Level Progression (+100)
                      </button>
                    )}
                  </div>
                )}

                {formOpen && (
                  <form
                    onSubmit={save}
                    className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="mb-4 flex items-center justify-between">
                      <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                        {editing ? 'Edit item' : 'New item'}
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          setFormOpen(false);
                          setEditing(null);
                          setForm(empty);
                        }}
                        className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {[
                        ['title', 'Title *'],
                        ['category', 'Category'],
                        ['date', 'Date'],
                        ['venue', 'Venue'],
                        ...(active === 'site-content'
                          ? [['account_email', 'Executive email (private)']]
                          : []),
                      ].map(([key, label]) => (
                        <label key={key} className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {label}
                          <input
                            required={key === 'title'}
                            type="text"
                            className={inputCls}
                            value={form[key]}
                            onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                          />
                        </label>
                      ))}

                      {/* Image Upload */}
                      <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <span>Image</span>
                        <div className="mt-1 flex items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800/50">
                          {form.image ? (
                            <img
                              src={form.image}
                              alt="Preview"
                              className="h-12 w-12 shrink-0 rounded-md object-cover border border-slate-200 dark:border-slate-700"
                            />
                          ) : null}
                          <div className="min-w-0 flex-1">
                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm border border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                              <span>{uploadingField === 'image' ? 'Uploading…' : form.image ? 'Replace image' : 'Upload image'}</span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/gif"
                                className="hidden"
                                disabled={uploadingField === 'image'}
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleUpload('image', f);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            {form.image && (
                              <button
                                type="button"
                                onClick={() => {
                                  setForm((prev) => ({ ...prev, image: '' }));
                                  setUploadedNames((prev) => ({ ...prev, image: '' }));
                                }}
                                className="ml-2 text-xs font-semibold text-red-600 hover:underline dark:text-red-400"
                              >
                                Remove
                              </button>
                            )}
                            <p className="mt-1 truncate text-[11px] font-normal text-slate-500">
                              {uploadedNames.image || (form.image ? 'Image attached' : 'JPG, PNG, WebP or GIF')}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* File Upload */}
                      <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <span>Document / File</span>
                        <div className="mt-1 flex items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800/50">
                          <div className="min-w-0 flex-1">
                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm border border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                              <span>{uploadingField === 'url' ? 'Uploading…' : form.url ? 'Replace file' : 'Upload file'}</span>
                              <input
                                type="file"
                                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,image/*"
                                className="hidden"
                                disabled={uploadingField === 'url'}
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleUpload('url', f);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            {form.url && (
                              <button
                                type="button"
                                onClick={() => {
                                  setForm((prev) => ({ ...prev, url: '' }));
                                  setUploadedNames((prev) => ({ ...prev, url: '' }));
                                }}
                                className="ml-2 text-xs font-semibold text-red-600 hover:underline dark:text-red-400"
                              >
                                Remove
                              </button>
                            )}
                            <p className="mt-1 truncate text-[11px] font-normal text-slate-500">
                              {uploadedNames.url || (form.url ? 'File attached' : 'PDF, Word, PPT, Excel or image (max 20 MB)')}
                            </p>
                          </div>
                        </div>
                      </div>
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 sm:col-span-2">
                        Description
                        <textarea
                          rows={3}
                          className={inputCls}
                          value={form.description}
                          onChange={(e) => setForm({ ...form, description: e.target.value })}
                        />
                      </label>

                      {(active === 'resources' || active === 'announcements') && (
                        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-800/40 sm:col-span-2">
                          <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                            Target audience
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            Send generally to all users or target a specific department and/or level.
                          </p>
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  audience: 'all',
                                  department: '',
                                  level: '',
                                }))
                              }
                              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                                (form.audience || 'all') === 'all'
                                  ? 'bg-indigo-600 text-white'
                                  : 'border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                              }`}
                            >
                              All users (General)
                            </button>
                            <button
                              type="button"
                              onClick={() => setForm((prev) => ({ ...prev, audience: 'targeted' }))}
                              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                                form.audience === 'targeted'
                                  ? 'bg-indigo-600 text-white'
                                  : 'border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                              }`}
                            >
                              Specific department / level
                            </button>
                          </div>
                          {form.audience === 'targeted' && (
                            <div className="mt-3 grid gap-3 sm:grid-cols-2">
                              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                Department
                                <select
                                  className={inputCls}
                                  value={form.department || ''}
                                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                                >
                                  <option value="">All Departments</option>
                                  {FOSSA_DEPARTMENTS.map((dept) => (
                                    <option key={dept} value={dept}>
                                      {dept}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                Level
                                <select
                                  className={inputCls}
                                  value={form.level || ''}
                                  onChange={(e) => setForm({ ...form, level: e.target.value })}
                                >
                                  <option value="">All Levels</option>
                                  {FOSSA_LEVELS.map((lvl) => (
                                    <option key={lvl} value={String(lvl)}>
                                      {lvl} Level
                                    </option>
                                  ))}
                                </select>
                              </label>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={published}
                          onChange={(e) => setPublished(e.target.checked)}
                          className="h-4 w-4 accent-indigo-600"
                        />
                        Publish immediately
                      </label>
                      <button
                        disabled={saving}
                        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {saving ? 'Saving…' : editing ? 'Save changes' : 'Create'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative flex-1 sm:max-w-xs">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      placeholder="Search…"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="flex gap-1.5">
                    {['all', 'published', 'draft'].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setStatusFilter(s)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                          statusFilter === s
                            ? 'bg-indigo-600 text-white'
                            : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                  {loading ? (
                    <p className="py-10 text-center text-sm text-slate-500">Loading…</p>
                  ) : filteredItems.length ? (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredItems.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate font-semibold text-slate-900 dark:text-white">
                                {item.payload?.title || 'Untitled'}
                              </p>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  item.published
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                {item.published ? 'Published' : 'Draft'}
                              </span>
                              {(active === 'resources' || active === 'announcements') && (
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    isGeneralResource(item)
                                      ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300'
                                      : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                                  }`}
                                >
                                  {getAudienceLabel(item)}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                              {[item.payload?.category, item.payload?.date, item.payload?.venue]
                                .filter(Boolean)
                                .join(' · ') || item.payload?.description || '—'}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              title={item.published ? 'Unpublish' : 'Publish'}
                              disabled={publishingId === item.id}
                              onClick={() => togglePublished(item)}
                              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              {item.published ? <EyeOff size={15} /> : <Eye size={15} />}
                            </button>
                            <button
                              type="button"
                              title="Edit"
                              onClick={() => {
                                setEditing(item.id);
                                const p = item.payload || {};
                                const hasTarget = Boolean(String(p.department || '').trim() || String(p.level ?? '').trim());
                                setForm({
                                  ...empty,
                                  ...p,
                                  audience: p.audience || (hasTarget ? 'targeted' : 'all'),
                                  department: p.department || '',
                                  level: p.level == null ? '' : String(p.level),
                                });
                                setUploadedNames({ image: '', url: '' });
                                setPublished(item.published);
                                setFormOpen(true);
                              }}
                              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              title="Delete"
                              onClick={() => remove(item)}
                              className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/30"
                            >
                              <Trash2 className="h-4 w-4" animateOnHover={true} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="py-12 text-center text-sm text-slate-500">
                      No items found. Click <strong>Add new</strong> to create one.
                    </p>
                  )}
                </section>
              </>
            )}

            {/* LECTURER APPLICATIONS */}
            {active === 'applications' && (
              <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      Lecturer access applications
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Pending applicants have student access only until approved by an authorized administrator.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => load('applications')}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Refresh
                  </button>
                </div>

                {loading ? (
                  <p className="py-12 text-center text-sm text-slate-500">Loading applications…</p>
                ) : applications.length ? (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {applications.map((app) => {
                      const status = app.approval_status || (app.role === 'lecturer' ? 'approved' : 'pending');
                      const isPending = status === 'pending';
                      return (
                        <div key={app.user_id} className="px-5 py-4">
                          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-bold text-slate-900 dark:text-white">
                                  {app.display_name || app.email || 'Applicant'}
                                </p>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                                    status === 'approved'
                                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                      : status === 'rejected'
                                        ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                                        : 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                                  }`}
                                >
                                  {status}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                {[
                                  app.email,
                                  app.matric_number ? `ID: ${app.matric_number}` : '',
                                  app.created_at ? `Applied ${new Date(app.created_at).toLocaleDateString()}` : '',
                                  app.reviewed_at ? `Reviewed ${new Date(app.reviewed_at).toLocaleDateString()}` : '',
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            </div>

                            {isPending && (
                              <div className="flex shrink-0 items-center gap-2">
                                <button
                                  type="button"
                                  disabled={reviewingId === app.user_id}
                                  onClick={() => reviewApplication(app.user_id, 'approved')}
                                  className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  {reviewingId === app.user_id ? 'Saving…' : 'Approve'}
                                </button>
                                <button
                                  type="button"
                                  disabled={reviewingId === app.user_id}
                                  onClick={() => reviewApplication(app.user_id, 'rejected')}
                                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
                                >
                                  Reject
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="py-12 text-center text-sm text-slate-500">
                    No lecturer applications yet.
                  </p>
                )}
              </section>
            )}

            {/* USERS */}
            {active === 'users' && (
              <>
                <form
                  onSubmit={invite}
                  className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-[1fr_1fr_150px_auto]"
                >
                  <input
                    className={inputCls + ' mt-0'}
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="Email address"
                  />
                  <input
                    className={inputCls + ' mt-0'}
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    placeholder="Full name"
                  />
                  <select
                    className={inputCls + ' mt-0'}
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                  >
                    <option value="student">Student</option>
                    <option value="lecturer">Lecturer</option>
                    <option value="editor">Editor</option>
                    {verifiedRole === 'super_admin' && <option value="admin">Admin</option>}
                  </select>
                  <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700">
                    Invite
                  </button>
                </form>

                <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                  {loading ? (
                    <p className="py-10 text-center text-sm text-slate-500">Loading…</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {users.map((u) => (
                        <div
                          key={u.id}
                          className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                              {u.display_name || u.email}
                            </p>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {u.email}
                              {u.requested_role === 'lecturer' && u.role !== 'lecturer'
                                ? ' · Lecturer requested'
                                : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <select
                              aria-label="Role"
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                              value={u.role || 'student'}
                              onChange={(e) => changeRole(u.id, e.target.value)}
                            >
                              <option value="student">Student</option>
                              <option value="lecturer">Lecturer</option>
                              <option value="editor">Editor</option>
                              {u.role === 'admin' && (
                                <option value="admin" disabled>
                                  Admin
                                </option>
                              )}
                              {u.role === 'super_admin' && (
                                <option value="super_admin" disabled>
                                  Super Admin
                                </option>
                              )}
                              {verifiedRole === 'super_admin' && u.role !== 'admin' && (
                                <option value="admin">Admin</option>
                              )}
                            </select>
                            {canDeleteAccounts && u.role !== 'super_admin' && (
                              <button
                                type="button"
                                onClick={() => deleteUser(u)}
                                title="Delete"
                                className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400"
                              >
                                <Trash2 className="h-4 w-4" animateOnHover={true} />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}

            {/* ACTIVITY */}
            {active === 'audit' && (
              <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                {loading ? (
                  <p className="py-10 text-center text-sm text-slate-500">Loading…</p>
                ) : logs.length ? (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {logs.map((log) => (
                      <div
                        key={log.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-sm"
                      >
                        <div>
                          <p className="font-semibold capitalize text-slate-900 dark:text-white">
                            {String(log.action || '').replaceAll('_', ' ')} · {log.entity_type}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {log.actor_email || 'Former user'} ·{' '}
                            {log.details?.title || log.details?.email || '—'}
                          </p>
                        </div>
                        <time className="text-xs text-slate-400">
                          {new Date(log.created_at).toLocaleString()}
                        </time>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="py-12 text-center text-sm text-slate-500">No activity yet.</p>
                )}
              </section>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
