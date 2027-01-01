import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ExternalLink,
  Eye,
  EyeOff,
  History,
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
import { PageSkeletonLoader } from '../components/PageSkeletonLoader';
import { FOSSA_DEPARTMENTS, FOSSA_LEVELS, getAudienceLabel, isGeneralResource } from '../lib/resourceTargeting';
import { EditorManagementSection } from '../components/admin/EditorManagementSection';
import { ExecutiveManagementSection } from '../components/admin/ExecutiveManagementSection';
import { AcademicCatalogueSection } from '../components/admin/AcademicCatalogueSection';

const navItems = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'announcements', label: 'Announcements', icon: Bell },
  { id: 'events', label: 'Events', icon: Clock },
  { id: 'resources', label: 'Resources', icon: ClipboardList },
  { id: 'gallery', label: 'Gallery', icon: Layers },
  { id: 'site-content', label: 'Site Content', icon: List },
  { id: 'applications', label: 'Lecturer Applications', icon: CheckCheck },
  { id: 'editors', label: 'Editor Management', icon: Users },
  { id: 'executives', label: 'Executive Council', icon: Users },
  { id: 'catalogue', label: 'Academic Catalogue', icon: List },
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
  course_code: '',
  year: '',
  url: '',
  account_email: '',
  linkedin: '',
  twitter: '',
  instagram: '',
  whatsapp: '',
  audience: 'all',
  department: '',
  level: '',
};

const CATEGORY_OPTIONS = {
  announcements: [
    'General Notice',
    'Academic Update',
    'Exam Notice',
    'Event Reminder',
    'Urgent Alert',
    'Deadline',
    'Lecturer Notice',
    'FOSSA Council',
  ],
  events: [
    'Seminar',
    'Workshop',
    'Hackathon',
    'General Meeting',
    'Social Event',
    'Sports',
    'Science Week',
    'Orientation',
    'Election',
    'Other',
  ],
  resources: [
    'Lecture Notes',
    'Past Questions',
    'Course Outlines',
    'Lab Manual',
    'Textbook / PDF',
    'Other Academic Resource',
  ],
  gallery: [
    'Events',
    'Campus Life',
    'Academics',
    'Executives',
    'Workshops',
    'Sports',
    'General',
  ],
  'site-content': [
    'Executive — President',
    'Executive — Vice President',
    'Executive — General Secretary',
    'Executive — Assistant General Secretary',
    'Executive — Public Relations Officer',
    'Executive — Financial Secretary',
    'Executive — Treasurer',
    'Executive — Social Director',
    'Executive — Welfare Director',
    'Executive — Sports Director',
    'Faculty Handbook',
    'About Us',
    'History, Vision & Mission',
    'Homepage Content',
    'Contact Info',
    'Semester Calendar: Resumption',
    'Semester Calendar: Examination',
    'Semester Calendar: Holiday / Break',
    'Semester Calendar: Deadline',
    'Other Site Content',
  ],
};

const inputCls =
  'mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#5E4BFF] focus:bg-white focus:ring-2 focus:ring-[#5E4BFF]/20 dark:border-white/10 dark:bg-[#14141F] dark:text-white dark:focus:bg-[#1A1A29]';

const cardCls =
  'rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-colors dark:border-white/10 dark:bg-[#222230]';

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
  const [revisionItem, setRevisionItem] = useState(null);
  const [revisions, setRevisions] = useState([]);
  const [revisionsLoading, setRevisionsLoading] = useState(false);

  const openRevisions = async (item) => {
    setRevisionItem(item);
    setRevisions([]);
    setRevisionsLoading(true);
    try {
      const data = await adminRequest(`content/${item.content_type || active}/${item.id}/revisions`);
      setRevisions(data.revisions || []);
    } catch (e) {
      setError(e.message || 'Could not load revision history.');
    } finally {
      setRevisionsLoading(false);
    }
  };

  const toggleEventPin = async (item) => {
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/events/${item.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: 'Bearer ' + session?.access_token,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ pinned: !item.payload?.pinned }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not update pin state.');
      setNotice(item.payload?.pinned ? 'Event unpinned.' : 'Event pinned prominently.');
      await load('events');
    } catch (e) {
      setError(e.message || 'Could not pin event.');
    }
  };

  const shareEventToCommunity = async (item) => {
    if (!item.published) {
      setError('Publish this event before sharing it to the Community.');
      return;
    }
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/community/share-event', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + session?.access_token,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ eventId: item.id, pinned: Boolean(item.payload?.pinned) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not share event.');
      setNotice(json.updated ? 'Updated existing Community post for this event.' : 'Event shared to FOSSA Community.');
    } catch (e) {
      setError(e.message || 'Could not share event to Community.');
    }
  };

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
        } else if (section === 'editors' || section === 'executives' || section === 'catalogue') {
          // Handled inside dedicated management sections
        } else if (section === 'audit') {
          setLogs((await adminRequest('audit')).logs || []);
        } else if (section === 'overview') {
          const isAdminRole = ['admin', 'super_admin'].includes(verifiedRole);
          const contentPromise = Promise.all(
            Object.keys(meta).map(async (t) => [t, (await adminRequest('content/' + t)).items || []])
          );
          const [groups, usersRes, auditRes, appsRes] = await Promise.all([
            contentPromise,
            isAdminRole ? adminRequest('users').catch(() => ({ users: [] })) : Promise.resolve({ users: [] }),
            isAdminRole ? adminRequest('audit').catch(() => ({ logs: [] })) : Promise.resolve({ logs: [] }),
            isAdminRole ? adminRequest('lecturer-applications').catch(() => ({ applications: [] })) : Promise.resolve({ applications: [] }),
          ]);
          setItems(groups.flatMap(([t, a]) => a.map((x) => ({ ...x, content_type: t }))));
          if (isAdminRole) {
            setUsers(usersRes.users || []);
            setLogs(auditRes.logs || []);
            setApplications(appsRes.applications || []);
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
        delete payload.linkedin;
        delete payload.twitter;
        delete payload.instagram;
        delete payload.whatsapp;
      } else if (active === 'site-content' && /executive/i.test(payload.category || '')) {
        const socials = [
          payload.linkedin || '',
          payload.twitter || '',
          payload.instagram || '',
          payload.whatsapp || '',
        ];
        if (socials.some(Boolean)) payload.socials = socials;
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
    const itemType = item.content_type || active;
    setPublishingId(item.id);
    setError('');
    setNotice('');
    try {
      await adminRequest('content/' + itemType + '/' + item.id, {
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
    const itemType = item.content_type || active;
    if (!confirm('Delete “' + (item.payload?.title || 'this item') + '”?')) return;
    try {
      await adminRequest('content/' + itemType + '/' + item.id, { method: 'DELETE' });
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
      await load(active === 'overview' ? 'overview' : 'applications');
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
      <main className="min-h-screen bg-[#F4F6FA] dark:bg-[#14141F]">
        <PageSkeletonLoader label="Checking admin access…" />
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
    ({ id }) => !['users', 'audit', 'applications', 'editors', 'executives', 'catalogue'].includes(id) || isAdmin
  );

  const pageTitle =
    active === 'overview'
      ? 'Overview'
      : active === 'applications'
        ? 'Lecturer Applications'
        : active === 'editors'
          ? 'Editor Management'
          : active === 'executives'
            ? 'Executive Management'
            : active === 'catalogue'
              ? 'Academic Catalogue'
              : active === 'users'
                ? 'Users & Roles'
                : active === 'audit'
                  ? 'Activity'
                  : current?.[0] || 'Admin';

  const pendingAppsCount = applications.filter(
    (a) => (a.approval_status || (a.role === 'lecturer' ? 'approved' : 'pending')) === 'pending'
  ).length;
  const draftResourcesCount = items.filter(
    (i) => i.content_type === 'resources' && !i.published
  ).length;
  const totalPendingCount = pendingAppsCount + (active === 'overview' ? draftResourcesCount : 0);
  const adminDisplayName = session.user.user_metadata?.display_name || String(session.user.email || 'Admin').split('@')[0];
  const adminInitials = adminDisplayName
    .split(/[\s._-]+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'AD';

  return (
    <div className="flex h-screen overflow-hidden bg-[#F4F6FA] text-slate-900 transition-colors dark:bg-[#14141F] dark:text-slate-100">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Deep Navy/Purple Sidebar (#1A163A in BOTH themes) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-white/10 bg-[#1A163A] text-slate-200 shadow-2xl transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
          <Link to="/" className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#5E4BFF] to-[#3B2B87] p-1.5 shadow-lg shadow-[#5E4BFF]/30 ring-2 ring-white/15">
              <img src="/logo.png" alt="FOSSA" className="h-full w-full object-contain" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-extrabold leading-none tracking-tight text-white">
                FOSSA
              </p>
              <p className="mt-1 truncate text-[11px] text-indigo-200/75">
                Admin Portal • Adeleke
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 lg:hidden"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {visibleNav.map(({ id, label, icon: Icon }) => {
            const isActive = active === id;
            const badgeCount =
              id === 'applications'
                ? pendingAppsCount
                : id === 'resources'
                  ? draftResourcesCount
                  : 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => goTo(id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-[#5E4BFF] to-[#3B2B87] text-white shadow-lg shadow-[#5E4BFF]/25'
                    : 'text-indigo-100/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" animateOnHover={true} animateOnTap={true} />
                <span className="truncate">{label}</span>
                {badgeCount > 0 && (
                  <span className="ml-auto rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-slate-900">
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}

          {isAdmin && (
            <div className="mt-4 space-y-1 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => navigate('/admin/academic')}
                className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2 text-left text-xs font-medium text-indigo-200/70 transition hover:bg-white/10 hover:text-white"
              >
                <ExternalLink size={14} />
                <span>Level Advisors</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/elections')}
                className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2 text-left text-xs font-medium text-indigo-200/70 transition hover:bg-white/10 hover:text-white"
              >
                <ExternalLink size={14} />
                <span>Elections</span>
              </button>
              <Link
                to="/community"
                className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2 text-left text-xs font-medium text-indigo-200/70 transition hover:bg-white/10 hover:text-white"
              >
                <Users className="h-3.5 w-3.5" animateOnHover={true} />
                <span>Community</span>
              </Link>
              <Link
                to="/"
                className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2 text-left text-xs font-medium text-indigo-200/70 transition hover:bg-white/10 hover:text-white"
              >
                <ExternalLink size={14} />
                <span>Public Site</span>
              </Link>
            </div>
          )}
        </nav>

        {/* Sidebar Footer */}
        <div className="space-y-2 border-t border-white/10 p-3">
          <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-200/75">
              Academic Session
            </p>
            <p className="mt-0.5 text-xs font-semibold text-white">
              2026 / 2027 • Harmattan
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-300 transition-colors hover:bg-rose-500/15 hover:text-rose-200"
          >
            <LogOut className="h-4.5 w-4.5" animateOnHover={true} animateOnTap={true} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Sticky Frosted Header */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md dark:border-white/10 dark:bg-[#222230]/85 sm:h-[72px] sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="rounded-xl bg-slate-100 p-2 text-slate-700 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block">
              <h1 className="text-base font-bold leading-tight tracking-tight text-slate-900 dark:text-white sm:text-lg">
                {pageTitle}
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Faculty of Science Students&apos; Association
              </p>
            </div>
          </div>

          {/* Center Global Search */}
          <div className="mx-2 max-w-md flex-1">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search students, resources, events…"
                className="w-full rounded-xl border border-transparent bg-slate-100/90 py-2 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#5E4BFF]/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5E4BFF]/20 dark:bg-[#14141F] dark:text-white dark:focus:bg-[#1A1A29]"
              />
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {current && (
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setForm(empty);
                  setUploadedNames({ image: '', url: '' });
                  setPublished(true);
                  setFormOpen((v) => !v);
                }}
                className="hidden items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3B2B87] to-[#5E4BFF] px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-[#5E4BFF]/20 hover:opacity-95 sm:inline-flex"
              >
                <Plus className="h-4 w-4" animateOnHover={true} />
                <span>Add new</span>
              </button>
            )}

            {/* Notifications */}
            {isAdmin && (
              <button
                type="button"
                onClick={() => goTo(pendingAppsCount > 0 ? 'applications' : 'resources')}
                title="Pending reviews"
                aria-label="Pending reviews"
                className="relative rounded-xl bg-slate-100 p-2.5 text-slate-600 transition-colors hover:bg-slate-200 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
              >
                <Bell className="h-4.5 w-4.5" animateOnHover={true} />
                {totalPendingCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white ring-2 ring-white dark:ring-[#222230]">
                    {totalPendingCount > 9 ? '9+' : totalPendingCount}
                  </span>
                )}
              </button>
            )}

            {/* Light / Dark Theme Pill Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              title="Toggle Light / Dark Theme"
              aria-label="Toggle theme"
              className="flex items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-100 p-1 transition-all dark:border-white/10 dark:bg-[#14141F]"
            >
              <span
                className={`rounded-lg p-1.5 transition-all ${
                  theme !== 'dark'
                    ? 'bg-white text-amber-500 shadow-sm'
                    : 'text-slate-400'
                }`}
              >
                <Sun className="h-3.5 w-3.5" animateOnHover={true} />
              </span>
              <span
                className={`rounded-lg p-1.5 transition-all ${
                  theme === 'dark'
                    ? 'bg-[#5E4BFF] text-white shadow-sm'
                    : 'text-slate-400'
                }`}
              >
                <Moon className="h-3.5 w-3.5" animateOnHover={true} />
              </span>
            </button>

            {/* Admin Profile Badge */}
            <div className="flex items-center gap-2.5 border-l border-slate-200 pl-2.5 dark:border-white/10">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#3B2B87] to-[#5E4BFF] text-xs font-bold text-white ring-2 ring-[#5E4BFF]/30">
                {adminInitials}
              </div>
              <div className="hidden leading-tight md:block">
                <p className="max-w-[140px] truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {adminDisplayName}
                </p>
                <p className="text-[11px] capitalize text-slate-500 dark:text-slate-400">
                  {String(verifiedRole || '').replace('_', ' ')}
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Workspace */}
        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1600px] space-y-6">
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
              const pendingApps = applications.filter(
                (a) => (a.approval_status || (a.role === 'lecturer' ? 'approved' : 'pending')) === 'pending'
              );
              const draftResources = items.filter(
                (i) => i.content_type === 'resources' && !i.published
              );
              const publishedExecutives = items.filter(
                (i) => i.content_type === 'site-content' && /executive/i.test(String(i.payload?.category || ''))
              );
              const recentLogs = logs.slice(0, 5);
              const breakdown = [
                { id: 'announcements', label: 'Announcements', count: counts.announcements || 0, bar: 'bg-[#5E4BFF]' },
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
                  {/* Gradient Welcome Banner */}
                  <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#3B2B87] via-[#4936a8] to-[#5E4BFF] p-6 text-white shadow-xl shadow-[#3B2B87]/20 sm:p-7">
                    <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
                    <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-200">
                          FOSSA Admin Control Center
                        </p>
                        <h2 className="mt-1 text-2xl font-extrabold sm:text-3xl">
                          Welcome back, {adminDisplayName}!
                        </h2>
                        <p className="mt-1.5 max-w-xl text-sm text-indigo-100/90">
                          Manage students, approve lecturer applications and academic resources, publish announcements, and coordinate Faculty of Science events.
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            goTo('resources');
                            setForm({ ...empty, audience: 'all', department: '', level: '' });
                            setPublished(true);
                            setFormOpen(true);
                          }}
                          className="rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#3B2B87] shadow-md transition hover:bg-indigo-50"
                        >
                          + Upload Resource
                        </button>
                        <button
                          type="button"
                          onClick={() => load('overview')}
                          className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2.5 text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
                        >
                          {loading ? 'Refreshing…' : 'Refresh'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* KPI Cards */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 sm:gap-5">
                    <button
                      type="button"
                      onClick={() => isAdmin && goTo('users')}
                      className={`${cardCls} p-5 text-left hover:-translate-y-0.5 hover:shadow-md ${
                        isAdmin ? 'cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Total Users
                          </p>
                          <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                            {isAdmin ? users.length : '—'}
                          </p>
                          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                            {isAdmin ? 'Registered accounts' : 'Admin access only'}
                          </p>
                        </div>
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#5E4BFF]/15 text-[#5E4BFF]">
                          <Users className="h-5.5 w-5.5" animateOnHover={true} />
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => goTo('resources')}
                      className={`${cardCls} cursor-pointer p-5 text-left hover:-translate-y-0.5 hover:shadow-md`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Resources
                          </p>
                          <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                            {counts.resources || 0}
                          </p>
                          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              {publishedCount} total live
                            </span>{' '}
                            · {draftCount} drafts
                          </p>
                        </div>
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                          <ClipboardList className="h-5.5 w-5.5" animateOnHover={true} />
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => goTo('events')}
                      className={`${cardCls} cursor-pointer p-5 text-left hover:-translate-y-0.5 hover:shadow-md`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Events &amp; Notices
                          </p>
                          <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                            {(counts.events || 0) + (counts.announcements || 0)}
                          </p>
                          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                            {counts.events || 0} events · {counts.announcements || 0} notices
                          </p>
                        </div>
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-400">
                          <Bell className="h-5.5 w-5.5" animateOnHover={true} />
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => goTo(pendingApps.length > 0 ? 'applications' : 'resources')}
                      className={`${cardCls} cursor-pointer p-5 text-left hover:-translate-y-0.5 hover:shadow-md`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Pending Approvals
                          </p>
                          <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                            {pendingApps.length + draftResources.length}
                          </p>
                          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                            {pendingApps.length} lecturer · {draftResources.length} resource(s)
                          </p>
                        </div>
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                          <Clock className="h-5.5 w-5.5" animateOnHover={true} />
                        </span>
                      </div>
                    </button>
                  </div>

                  {/* Quick Actions */}
                  <div>
                    <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Quick Actions
                    </h3>
                    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                      {[
                        ['Upload Resource', 'Notes & past questions', 'resources', 'bg-[#5E4BFF]/15 text-[#5E4BFF]'],
                        ['Post Announcement', 'Broadcast to students', 'announcements', 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'],
                        ['Create Event', 'Schedule seminar or week', 'events', 'bg-amber-500/15 text-amber-600 dark:text-amber-400'],
                        ['Add Executive', 'Update leadership team', 'site-content', 'bg-rose-500/15 text-rose-600 dark:text-rose-400'],
                      ]
                        .filter(([, , sectionId]) => sectionId !== 'site-content' || verifiedRole !== 'editor')
                        .map(([title, sub, sectionId, iconStyle]) => (
                          <button
                            key={title}
                            type="button"
                            onClick={() => {
                              goTo(sectionId);
                              if (sectionId === 'site-content') {
                                setForm({ ...empty, category: 'Executive — President' });
                              }
                              setPublished(true);
                              setFormOpen(true);
                            }}
                            className={`${cardCls} group flex items-center gap-3.5 p-4 text-left hover:border-[#5E4BFF]/50 hover:shadow-md`}
                          >
                            <span
                              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg font-bold transition-transform group-hover:scale-105 ${iconStyle}`}
                            >
                              +
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                {title}
                              </p>
                              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                {sub}
                              </p>
                            </div>
                          </button>
                        ))}
                    </div>
                  </div>

                  {/* Main Grid: Pending Approvals + Recent Activity / Breakdown */}
                  <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
                    {/* Left: Pending Approvals & Verification */}
                    <section className={`${cardCls} overflow-hidden xl:col-span-2`}>
                      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-white/10">
                        <div>
                          <h3 className="text-base font-bold text-slate-900 dark:text-white">
                            Pending Approvals &amp; Verification
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Review lecturer requests and draft academic submissions before publishing
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => goTo(pendingApps.length > 0 ? 'applications' : 'resources')}
                          className="text-xs font-semibold text-[#5E4BFF] hover:underline"
                        >
                          View All
                        </button>
                      </div>

                      {loading ? (
                        <p className="py-12 text-center text-sm text-slate-500">Loading…</p>
                      ) : pendingApps.length === 0 && draftResources.length === 0 ? (
                        <div className="py-12 text-center">
                          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                            No pending approvals right now
                          </p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            All lecturer applications and resource drafts have been reviewed.
                          </p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-white/5 dark:text-slate-400">
                              <tr>
                                <th className="px-5 py-3 font-semibold">Item / Applicant</th>
                                <th className="px-5 py-3 font-semibold">Type</th>
                                <th className="px-5 py-3 font-semibold">Audience / ID</th>
                                <th className="px-5 py-3 text-right font-semibold">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                              {pendingApps.map((app) => (
                                <tr key={'app-' + app.user_id} className="transition-colors hover:bg-slate-50/70 dark:hover:bg-white/5">
                                  <td className="px-5 py-3.5">
                                    <p className="font-semibold text-slate-900 dark:text-white">
                                      {app.display_name || app.email || 'Applicant'}
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                      {app.email}
                                    </p>
                                  </td>
                                  <td className="px-5 py-3.5">
                                    <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                                      Lecturer Request
                                    </span>
                                  </td>
                                  <td className="px-5 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-300">
                                    {app.matric_number || '—'}
                                  </td>
                                  <td className="space-x-1.5 whitespace-nowrap px-5 py-3.5 text-right">
                                    <button
                                      type="button"
                                      disabled={reviewingId === app.user_id}
                                      onClick={() => reviewApplication(app.user_id, 'approved')}
                                      className="rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-500 hover:text-white disabled:opacity-50 dark:text-emerald-300"
                                    >
                                      Approve
                                    </button>
                                    <button
                                      type="button"
                                      disabled={reviewingId === app.user_id}
                                      onClick={() => reviewApplication(app.user_id, 'rejected')}
                                      className="rounded-lg bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-500 hover:text-white disabled:opacity-50 dark:text-rose-300"
                                    >
                                      Reject
                                    </button>
                                  </td>
                                </tr>
                              ))}
                              {draftResources.slice(0, 6).map((item) => (
                                <tr key={'res-' + item.id} className="transition-colors hover:bg-slate-50/70 dark:hover:bg-white/5">
                                  <td className="px-5 py-3.5">
                                    <p className="font-semibold text-slate-900 dark:text-white">
                                      {item.payload?.title || 'Untitled resource'}
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                      {item.payload?.category || 'Resource'} · {item.payload?.submitted_by || 'Draft'}
                                    </p>
                                  </td>
                                  <td className="px-5 py-3.5">
                                    <span className="rounded-full bg-[#5E4BFF]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#5E4BFF]">
                                      Draft Resource
                                    </span>
                                  </td>
                                  <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                                    {getAudienceLabel(item)}
                                  </td>
                                  <td className="space-x-1.5 whitespace-nowrap px-5 py-3.5 text-right">
                                    <button
                                      type="button"
                                      disabled={publishingId === item.id}
                                      onClick={() => togglePublished(item)}
                                      className="rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-500 hover:text-white disabled:opacity-50 dark:text-emerald-300"
                                    >
                                      Publish
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => remove(item)}
                                      className="rounded-lg bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-500 hover:text-white dark:text-rose-300"
                                    >
                                      Delete
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </section>

                    {/* Right Column: Recent Activity + Section Breakdown */}
                    <div className="space-y-6">
                      <section className={`${cardCls} p-5`}>
                        <div className="mb-4 flex items-center justify-between">
                          <h3 className="text-base font-bold text-slate-900 dark:text-white">
                            Recent Activities
                          </h3>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => goTo('audit')}
                              className="text-xs font-semibold text-[#5E4BFF] hover:underline"
                            >
                              See all
                            </button>
                          )}
                        </div>
                        {recentLogs.length ? (
                          <div className="space-y-3">
                            {recentLogs.map((log) => (
                              <div
                                key={log.id}
                                className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-white/5 dark:bg-white/5"
                              >
                                <p className="truncate text-sm font-semibold capitalize text-slate-900 dark:text-white">
                                  {String(log.action || '').replaceAll('_', ' ')}
                                </p>
                                <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                                  {log.details?.title || log.details?.email || log.entity_type} · {log.actor_email || 'admin'}
                                </p>
                                <p className="mt-1 text-[10px] text-slate-400">
                                  {new Date(log.created_at).toLocaleString()}
                                </p>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                            No recent administrative actions recorded yet.
                          </p>
                        )}
                      </section>

                      <section className={`${cardCls} p-5`}>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          Content by Section
                        </h3>
                        <div className="mt-4 space-y-3.5">
                          {breakdown.map((row) => (
                            <button
                              key={row.id}
                              type="button"
                              onClick={() => goTo(row.id)}
                              className="group block w-full text-left"
                            >
                              <div className="mb-1 flex items-center justify-between text-xs">
                                <span className="font-semibold text-slate-600 group-hover:text-[#5E4BFF] dark:text-slate-300">
                                  {row.label}
                                </span>
                                <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                                  {row.count}
                                </span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                                <div
                                  className={`h-full rounded-full ${row.bar} transition-all duration-500`}
                                  style={{ width: `${row.count ? Math.max(8, (row.count / maxCount) * 100) : 0}%` }}
                                />
                              </div>
                            </button>
                          ))}
                        </div>
                      </section>
                    </div>
                  </div>

                  {/* Bottom Row: Executive Committee Status + Operations */}
                  <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
                    <section className={`${cardCls} p-5 xl:col-span-2`}>
                      <div className="mb-4 flex items-center justify-between">
                        <div>
                          <h3 className="text-base font-bold text-slate-900 dark:text-white">
                            FOSSA Executive Committee
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Published executive profiles from Site Content
                          </p>
                        </div>
                        {verifiedRole !== 'editor' && (
                          <button
                            type="button"
                            onClick={() => goTo('site-content')}
                            className="text-xs font-semibold text-[#5E4BFF] hover:underline"
                          >
                            Manage
                          </button>
                        )}
                      </div>
                      {publishedExecutives.length ? (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          {publishedExecutives.slice(0, 3).map((ex) => {
                            const name = ex.payload?.title || 'Executive';
                            const initials = name.split(' ').filter(Boolean).map((n) => n[0]).join('').slice(0, 2).toUpperCase();
                            return (
                              <div
                                key={ex.id}
                                className="flex flex-col items-center rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-center dark:border-white/5 dark:bg-white/5"
                              >
                                {ex.payload?.image ? (
                                  <img
                                    src={ex.payload.image}
                                    alt={name}
                                    className="h-14 w-14 rounded-full object-cover ring-2 ring-[#5E4BFF]/30"
                                  />
                                ) : (
                                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#3B2B87] to-[#5E4BFF] text-sm font-bold text-white ring-2 ring-[#5E4BFF]/30">
                                    {initials}
                                  </div>
                                )}
                                <p className="mt-2.5 text-sm font-bold text-slate-900 dark:text-white">
                                  {name}
                                </p>
                                <p className="mt-0.5 text-xs font-medium text-[#5E4BFF]">
                                  {ex.payload?.category || 'Executive'}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                          No executive profiles published yet. Add them under Site Content.
                        </p>
                      )}
                    </section>

                    {isAdmin && (
                      <section className={`${cardCls} p-5`}>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          Operations &amp; Tools
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          Jump to protected administrative workflows
                        </p>
                        <div className="mt-4 space-y-2.5">
                          <button
                            type="button"
                            onClick={() => navigate('/elections')}
                            className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-bold text-slate-700 transition hover:border-[#5E4BFF]/50 hover:bg-[#5E4BFF]/5 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                          >
                            <span>Election Centre</span>
                            <ExternalLink size={14} className="text-slate-400" />
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate('/admin/academic')}
                            className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-bold text-slate-700 transition hover:border-[#5E4BFF]/50 hover:bg-[#5E4BFF]/5 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                          >
                            <span>Level Advisors</span>
                            <ExternalLink size={14} className="text-slate-400" />
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate('/community')}
                            className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-bold text-slate-700 transition hover:border-[#5E4BFF]/50 hover:bg-[#5E4BFF]/5 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                          >
                            <span>FOSSA Community Feed</span>
                            <ExternalLink size={14} className="text-slate-400" />
                          </button>
                          <button
                            type="button"
                            onClick={() => goTo('site-content')}
                            className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-bold text-slate-700 transition hover:border-[#5E4BFF]/50 hover:bg-[#5E4BFF]/5 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                          >
                            <span>Semester Calendar &amp; Exports</span>
                            <ExternalLink size={14} className="text-slate-400" />
                          </button>
                        </div>
                      </section>
                    )}
                  </div>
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
                      {/* Title */}
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {active === 'gallery'
                          ? 'Photo title / caption *'
                          : active === 'site-content' && /executive/i.test(form.category || '')
                            ? 'Executive full name *'
                            : 'Title *'}
                        <input
                          required
                          type="text"
                          className={inputCls}
                          placeholder={
                            active === 'resources'
                              ? 'e.g. CSC 201 — Data Structures Notes'
                              : active === 'announcements'
                                ? 'e.g. Mid-Semester Exam Timetable Released'
                                : active === 'events'
                                  ? 'e.g. Science Week 2027'
                                  : active === 'gallery'
                                    ? 'e.g. Induction Ceremony 2026'
                                    : 'Enter title'
                          }
                          value={form.title}
                          onChange={(e) => setForm({ ...form, title: e.target.value })}
                        />
                      </label>

                      {/* Category Dropdown */}
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Category *
                        <select
                          required
                          className={inputCls}
                          value={form.category || ''}
                          onChange={(e) => setForm({ ...form, category: e.target.value })}
                        >
                          <option value="">Select category…</option>
                          {(CATEGORY_OPTIONS[active] || []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                          {form.category && !(CATEGORY_OPTIONS[active] || []).includes(form.category) && (
                            <option value={form.category}>{form.category}</option>
                          )}
                        </select>
                      </label>

                      {/* Resource-specific fields */}
                      {active === 'resources' && (
                        <>
                          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                            Course code (optional)
                            <input
                              type="text"
                              className={inputCls}
                              placeholder="e.g. CSC 201"
                              value={form.course_code || ''}
                              onChange={(e) => setForm({ ...form, course_code: e.target.value })}
                            />
                          </label>
                          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                            Academic year (optional)
                            <input
                              type="text"
                              className={inputCls}
                              placeholder="e.g. 2026/2027"
                              value={form.year || ''}
                              onChange={(e) => setForm({ ...form, year: e.target.value })}
                            />
                          </label>
                        </>
                      )}

                      {/* Date (Events, Gallery, Site Content) */}
                      {(active === 'events' || active === 'gallery' || active === 'site-content') && (
                        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {active === 'events' ? 'Event date & time' : 'Date'}
                          <input
                            type={active === 'events' ? 'datetime-local' : 'text'}
                            className={inputCls}
                            placeholder={active === 'events' ? '' : 'e.g. Jan 15, 2027'}
                            value={form.date || ''}
                            onChange={(e) => setForm({ ...form, date: e.target.value })}
                          />
                        </label>
                      )}

                      {/* Venue (Events & Calendar items only) */}
                      {(active === 'events' || (active === 'site-content' && /calendar/i.test(form.category || ''))) && (
                        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          Venue / Location
                          <input
                            type="text"
                            className={inputCls}
                            placeholder="e.g. University Auditorium"
                            value={form.venue || ''}
                            onChange={(e) => setForm({ ...form, venue: e.target.value })}
                          />
                        </label>
                      )}

                      {/* Executive private email */}
                      {active === 'site-content' && /executive/i.test(form.category || '') && (
                        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          Executive account email (private, optional)
                          <input
                            type="email"
                            className={inputCls}
                            placeholder="executive@adelekeuniversity.edu.ng"
                            value={form.account_email || ''}
                            onChange={(e) => setForm({ ...form, account_email: e.target.value })}
                          />
                        </label>
                      )}

                      {/* Image Upload (hidden on Resources unless needed) */}
                      {active !== 'resources' && (
                      <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <span>{active === 'gallery' ? 'Photo *' : active === 'site-content' && /executive/i.test(form.category || '') ? 'Executive photo' : 'Cover image (optional)'}</span>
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
                      )}

                      {/* File Upload (hidden on Gallery) */}
                      {active !== 'gallery' && (
                      <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <span>{active === 'resources' ? 'Academic file (PDF / Docs) *' : 'Attachment / Document (optional)'}</span>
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
                      )}
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 sm:col-span-2">
                        Description
                        <textarea
                          rows={3}
                          className={inputCls}
                          value={form.description}
                          onChange={(e) => setForm({ ...form, description: e.target.value })}
                        />
                      </label>

                      {active === 'site-content' && /executive/i.test(form.category || '') && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-white/5 sm:col-span-2">
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                            Executive social links (optional)
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            Shown when viewers hover over or click this executive on the Executives page. Leave any blank if not available.
                          </p>
                          <div className="mt-3 grid gap-3 sm:grid-cols-2">
                            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                              LinkedIn URL (optional)
                              <input
                                type="text"
                                className={inputCls}
                                value={form.linkedin || ''}
                                onChange={(e) => setForm({ ...form, linkedin: e.target.value })}
                                placeholder="https://linkedin.com/in/username"
                              />
                            </label>
                            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                              Twitter / X URL (optional)
                              <input
                                type="text"
                                className={inputCls}
                                value={form.twitter || ''}
                                onChange={(e) => setForm({ ...form, twitter: e.target.value })}
                                placeholder="https://x.com/username"
                              />
                            </label>
                            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                              Instagram URL (optional)
                              <input
                                type="text"
                                className={inputCls}
                                value={form.instagram || ''}
                                onChange={(e) => setForm({ ...form, instagram: e.target.value })}
                                placeholder="https://instagram.com/username"
                              />
                            </label>
                            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                              WhatsApp link or phone (optional)
                              <input
                                type="text"
                                className={inputCls}
                                value={form.whatsapp || ''}
                                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                                placeholder="https://wa.me/2348012345678 or 08012345678"
                              />
                            </label>
                          </div>
                        </div>
                      )}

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
                      {isAdmin ? (
                        <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                          <input
                            type="checkbox"
                            checked={published}
                            onChange={(e) => setPublished(e.target.checked)}
                            className="h-4 w-4 accent-indigo-600"
                          />
                          Publish immediately
                        </label>
                      ) : (
                        <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                          Editor submissions are saved as drafts for administrator approval before going live.
                        </p>
                      )}
                      <button
                        disabled={saving}
                        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {saving ? 'Saving…' : editing ? (isAdmin ? 'Save changes' : 'Submit revision') : isAdmin ? 'Create' : 'Submit draft'}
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
                            {active === 'events' && isAdmin && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => toggleEventPin(item)}
                                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                                    item.payload?.pinned
                                      ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                                      : 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300'
                                  }`}
                                >
                                  {item.payload?.pinned ? 'Unpin' : 'Pin'}
                                </button>
                                {item.published && (
                                  <button
                                    type="button"
                                    onClick={() => shareEventToCommunity(item)}
                                    className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300"
                                  >
                                    Share
                                  </button>
                                )}
                              </>
                            )}
                            <button
                              type="button"
                              title="Revision history"
                              onClick={() => openRevisions(item)}
                              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              <History size={15} />
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                title={item.published ? 'Unpublish' : 'Publish'}
                                disabled={publishingId === item.id}
                                onClick={() => togglePublished(item)}
                                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                              >
                                {item.published ? <EyeOff size={15} /> : <Eye size={15} />}
                              </button>
                            )}
                            <button
                              type="button"
                              title="Edit"
                              onClick={() => {
                                setEditing(item.id);
                                const p = item.payload || {};
                                const sArr = Array.isArray(p.socials) ? p.socials : [];
                                const hasTarget = Boolean(String(p.department || '').trim() || String(p.level ?? '').trim());
                                setForm({
                                  ...empty,
                                  ...p,
                                  linkedin: p.linkedin || sArr[0] || '',
                                  twitter: p.twitter || sArr[1] || '',
                                  instagram: p.instagram || sArr[2] || '',
                                  whatsapp: p.whatsapp || sArr[3] || '',
                                  audience: p.audience || (hasTarget ? 'targeted' : 'all'),
                                  department: p.department || '',
                                  level: p.level == null ? '' : String(p.level),
                                });
                                setUploadedNames({ image: '', url: '' });
                                setPublished(isAdmin ? item.published : false);
                                setFormOpen(true);
                              }}
                              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              <Pencil size={15} />
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                title="Delete"
                                onClick={() => remove(item)}
                                className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/30"
                              >
                                <Trash2 className="h-4 w-4" animateOnHover={true} />
                              </button>
                            )}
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

            {/* EDITOR MANAGEMENT (Admin / Super Admin only) */}
            {active === 'editors' && isAdmin && (
              <EditorManagementSection onError={setError} onNotice={setNotice} />
            )}

            {/* EXECUTIVE MANAGEMENT (Admin / Super Admin only) */}
            {active === 'executives' && isAdmin && (
              <ExecutiveManagementSection onError={setError} onNotice={setNotice} />
            )}

            {/* ACADEMIC CATALOGUE (Admin / Super Admin only) */}
            {active === 'catalogue' && isAdmin && (
              <AcademicCatalogueSection onError={setError} onNotice={setNotice} />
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

      {/* Content Revision History Modal */}
      {revisionItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#222230]">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-white/10">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Revision History</h2>
                <p className="text-xs text-slate-500">{revisionItem.payload?.title || 'Untitled item'}</p>
              </div>
              <button
                type="button"
                onClick={() => setRevisionItem(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="max-h-[65vh] overflow-y-auto p-5">
              {revisionsLoading ? (
                <p className="py-10 text-center text-sm text-slate-500">Loading revision history…</p>
              ) : revisions.length ? (
                <div className="space-y-3">
                  {revisions.map((rev) => (
                    <div key={rev.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs dark:border-white/10 dark:bg-white/5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold capitalize text-slate-900 dark:text-white">
                          {String(rev.revision_action || 'update').replaceAll('_', ' ')}
                        </span>
                        <span className="text-slate-400">{new Date(rev.created_at).toLocaleString()}</span>
                      </div>
                      <p className="mt-1 text-slate-600 dark:text-slate-300">
                        By {rev.edited_by_email || 'Editor / Admin'} · {rev.published ? 'Published' : 'Draft'}
                      </p>
                      {rev.payload?.title && (
                        <p className="mt-1 font-semibold text-slate-800 dark:text-slate-200">{rev.payload.title}</p>
                      )}
                      {rev.payload?.description && (
                        <p className="mt-0.5 line-clamp-2 text-slate-500 dark:text-slate-400">{rev.payload.description}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-10 text-center text-sm text-slate-500">No revisions recorded for this item yet.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
