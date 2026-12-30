import React, { useMemo, useState } from 'react';
import {
  Heart,
  Image as ImageIcon,
  Lightbulb,
  MessageSquare,
  Newspaper,
  Send,
  CornerDownRight,
  X,
  Search,
} from 'lucide-react';
import { Sparkles } from '../components/animate-ui/icons/sparkles';
import { Users } from '../components/animate-ui/icons/users';
import { AnimateIn, AnimatedText } from '../components/AnimateLoad';

const CATEGORIES = [
  { id: 'all', label: 'All Posts', icon: Users },
  { id: 'innovation', label: 'Innovation', icon: Lightbulb },
  { id: 'news', label: 'News', icon: Newspaper },
  { id: 'media', label: 'Media', icon: ImageIcon },
  { id: 'discussion', label: 'Discussion', icon: MessageSquare },
];

const CATEGORY_STYLES = {
  innovation: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60',
  news: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800/60',
  media: 'bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-950/40 dark:text-pink-300 dark:border-pink-800/60',
  discussion: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60',
};

const INITIAL_POSTS = [
  {
    id: 'post-1',
    author: 'Amina Bello',
    role: 'Student',
    department: 'Computer Science · 400L',
    category: 'innovation',
    title: 'Solar-Powered Lab Humidity & Temperature Monitor',
    content:
      'Our final-year project group built an ESP32 sensor node powered by a mini solar panel that logs real-time humidity and temperature inside the Chemistry & Microbiology labs and sends threshold alerts to a web dashboard. Happy to share the circuit schematic and code!',
    image:
      'https://images.unsplash.com/photo-1581092160607-ee22621dd758?q=80&w=900&auto=format&fit=crop',
    createdAt: '2 hours ago',
    likes: 34,
    likedByMe: false,
    comments: [
      {
        id: 'c-1',
        author: 'Dr. Femi Ogun',
        role: 'Lecturer',
        text: 'Impressive work, Amina! Let us test a unit in Lab B2 next week and discuss calibrating the sensor drift.',
        createdAt: '1 hour ago',
        replies: [
          {
            id: 'r-1',
            author: 'Amina Bello',
            role: 'Student',
            text: 'Thank you, sir! We will bring the calibrated prototype on Tuesday morning.',
            createdAt: '45 mins ago',
          },
        ],
      },
      {
        id: 'c-2',
        author: 'Daniel Okafor',
        role: 'Student',
        text: 'Would love to see the dashboard repo—are you using WebSockets or polling?',
        createdAt: '30 mins ago',
        replies: [],
      },
    ],
  },
  {
    id: 'post-2',
    author: 'Prof. Grace Adewale',
    role: 'Lecturer',
    department: 'Faculty of Science · Dean’s Office',
    category: 'news',
    title: 'Call for Abstracts: 2027 Annual Science & Innovation Fair',
    content:
      'Students and faculty researchers across all departments are invited to submit project abstracts for this year’s Science & Innovation Fair. Selected teams will receive lab support grants and showcase slots in the Main Auditorium.',
    image: null,
    createdAt: 'Yesterday',
    likes: 58,
    likedByMe: false,
    comments: [
      {
        id: 'c-3',
        author: 'Zainab Musa',
        role: 'Student',
        text: 'Can 200L students team up with 400L students on a single submission?',
        createdAt: '20 hours ago',
        replies: [
          {
            id: 'r-2',
            author: 'Prof. Grace Adewale',
            role: 'Lecturer',
            text: 'Yes! Cross-level and cross-department collaborations are strongly encouraged.',
            createdAt: '18 hours ago',
          },
        ],
      },
    ],
  },
  {
    id: 'post-3',
    author: 'Chidinma Eze',
    role: 'Student',
    department: 'Microbiology · 300L',
    category: 'media',
    title: 'Highlights from the Molecular Biology Practical Workshop',
    content:
      'Captured a few moments from Friday’s hands-on workshop where students practiced sterile plating, microscopy imaging, and sample documentation.',
    image:
      'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?q=80&w=900&auto=format&fit=crop',
    createdAt: '3 days ago',
    likes: 41,
    likedByMe: false,
    comments: [],
  },
];

function initials(name = '') {
  return (
    String(name)
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'FS'
  );
}

function RoleBadge({ role }) {
  const isLecturer = role === 'Lecturer';
  return (
    <span
      className={
        'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ' +
        (isLecturer
          ? 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300'
          : 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300')
      }
    >
      {role}
    </span>
  );
}

export const CommunityPage = () => {
  const [posts, setPosts] = useState(INITIAL_POSTS);
  const [activeCategory, setActiveCategory] = useState('all');
  const [search, setSearch] = useState('');

  // Composer state
  const [authorName, setAuthorName] = useState('');
  const [authorRole, setAuthorRole] = useState('Student');
  const [department, setDepartment] = useState('');
  const [category, setCategory] = useState('innovation');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [composerOpen, setComposerOpen] = useState(true);

  // Comment & reply state
  const [openComments, setOpenComments] = useState({ 'post-1': true, 'post-2': true });
  const [commentDrafts, setCommentDrafts] = useState({});
  const [replyingTo, setReplyingTo] = useState(null); // { postId, commentId }
  const [replyDraft, setReplyDraft] = useState('');

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((post) => {
      const catOk = activeCategory === 'all' || post.category === activeCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.content.toLowerCase().includes(q) ||
        post.author.toLowerCase().includes(q) ||
        post.department.toLowerCase().includes(q)
      );
    });
  }, [posts, activeCategory, search]);

  const handleImagePick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => setImagePreview(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleCreatePost = (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    const newPost = {
      id: 'post-' + Date.now(),
      author: authorName.trim() || (authorRole === 'Lecturer' ? 'Faculty Lecturer' : 'FOSSA Student'),
      role: authorRole,
      department: department.trim() || (authorRole === 'Lecturer' ? 'Faculty of Science' : 'Science Student'),
      category,
      title: title.trim(),
      content: content.trim(),
      image: imagePreview || null,
      createdAt: 'Just now',
      likes: 0,
      likedByMe: false,
      comments: [],
    };
    setPosts((prev) => [newPost, ...prev]);
    setOpenComments((prev) => ({ ...prev, [newPost.id]: true }));
    setTitle('');
    setContent('');
    setImagePreview('');
    setActiveCategory('all');
  };

  const toggleLike = (postId) => {
    setPosts((prev) =>
      prev.map((p) =>
        p.id !== postId
          ? p
          : { ...p, likedByMe: !p.likedByMe, likes: p.likedByMe ? p.likes - 1 : p.likes + 1 }
      )
    );
  };

  const addComment = (e, postId) => {
    e.preventDefault();
    const text = (commentDrafts[postId] || '').trim();
    if (!text) return;
    const comment = {
      id: 'c-' + Date.now(),
      author: authorName.trim() || (authorRole === 'Lecturer' ? 'Faculty Lecturer' : 'FOSSA Student'),
      role: authorRole,
      text,
      createdAt: 'Just now',
      replies: [],
    };
    setPosts((prev) =>
      prev.map((p) => (p.id !== postId ? p : { ...p, comments: [...p.comments, comment] }))
    );
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    setOpenComments((prev) => ({ ...prev, [postId]: true }));
  };

  const addReply = (e, postId, commentId) => {
    e.preventDefault();
    const text = replyDraft.trim();
    if (!text) return;
    const reply = {
      id: 'r-' + Date.now(),
      author: authorName.trim() || (authorRole === 'Lecturer' ? 'Faculty Lecturer' : 'FOSSA Student'),
      role: authorRole,
      text,
      createdAt: 'Just now',
    };
    setPosts((prev) =>
      prev.map((p) =>
        p.id !== postId
          ? p
          : {
              ...p,
              comments: p.comments.map((c) =>
                c.id !== commentId ? c : { ...c, replies: [...c.replies, reply] }
              ),
            }
      )
    );
    setReplyDraft('');
    setReplyingTo(null);
  };

  return (
    <main className="mx-auto max-w-5xl px-4 sm:px-6 md:px-8 py-12 text-left">
      {/* Header */}
      <AnimateIn direction="down" delay={0.05}>
        <header className="mb-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-400 mb-4">
            <Sparkles className="h-3.5 w-3.5" animateOnHover={true} />
            Public Academic Feed
          </div>
          <h1 className="text-3xl md:text-5xl font-black text-slate-900 dark:text-white tracking-tight">
            <AnimatedText text="FOSSA Community Hub" />
          </h1>
          <p className="mt-3 max-w-2xl text-sm md:text-base font-medium leading-relaxed text-slate-600 dark:text-slate-400">
            Share faculty news, research media, and student or lecturer innovations. Discuss openly through threaded comments and replies—no private messaging.
          </p>
          <p className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-semibold text-indigo-900 dark:border-indigo-800/50 dark:bg-indigo-950/40 dark:text-indigo-200">
            <strong>Demo preview:</strong> Posts, likes, comments, and replies work interactively in your browser. Once Supabase is connected, these will persist for all signed-in students and lecturers.
          </p>
        </header>
      </AnimateIn>

      {/* Post Composer */}
      <section className="mb-8 rounded-3xl border border-slate-200 bg-white p-5 md:p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base md:text-lg font-extrabold text-slate-900 dark:text-white">
            Share News, Media, or an Innovation
          </h2>
          <button
            type="button"
            onClick={() => setComposerOpen((v) => !v)}
            className="text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            {composerOpen ? 'Hide composer' : 'New post'}
          </button>
        </div>

        {composerOpen && (
          <form onSubmit={handleCreatePost} className="mt-5 space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Your name (optional in demo)"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
              />
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Department / Level (e.g. CSC · 300L)"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
              />
              <select
                value={authorRole}
                onChange={(e) => setAuthorRole(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="Student">Posting as Student</option>
                <option value="Lecturer">Posting as Lecturer</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              {CATEGORIES.filter((c) => c.id !== 'all').map(({ id, label, icon: Icon }) => (
                <button
                  type="button"
                  key={id}
                  onClick={() => setCategory(id)}
                  className={
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ' +
                    (category === id
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300')
                  }
                >
                  <Icon size={13} />
                  {label}
                </button>
              ))}
            </div>

            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Post headline..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
            />

            <textarea
              rows={3}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Share details, findings, links, or start a discussion..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
            />

            {imagePreview && (
              <div className="relative inline-block">
                <img
                  src={imagePreview}
                  alt="Upload preview"
                  className="max-h-56 rounded-2xl border border-slate-200 object-cover dark:border-slate-700"
                />
                <button
                  type="button"
                  onClick={() => setImagePreview('')}
                  aria-label="Remove image"
                  className="absolute right-2 top-2 rounded-full bg-slate-900/80 p-1 text-white hover:bg-slate-900"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <ImageIcon size={15} className="text-indigo-600 dark:text-indigo-400" />
                Attach Image / Media
                <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
              </label>

              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-indigo-700"
              >
                <Send size={14} />
                Publish Post
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Filter & Search Bar */}
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map(({ id, label }) => (
            <button
              type="button"
              key={id}
              onClick={() => setActiveCategory(id)}
              className={
                'rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ' +
                (activeCategory === id
                  ? 'bg-slate-900 text-white dark:bg-indigo-600'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700')
              }
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search posts..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Feed */}
      <div className="space-y-6">
        {filteredPosts.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
            <MessageSquare className="mx-auto mb-3 text-slate-400" size={28} />
            <p className="font-bold text-slate-800 dark:text-white">No posts match this filter yet</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Try another category or publish the first post above.</p>
          </div>
        ) : (
          filteredPosts.map((post) => {
            const commentsExpanded = Boolean(openComments[post.id]);
            const commentCount = post.comments.reduce((sum, c) => sum + 1 + c.replies.length, 0);

            return (
              <article
                key={post.id}
                className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                {/* Author Header */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-xs font-black text-white">
                      {initials(post.author)}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {post.author}
                        </span>
                        <RoleBadge role={post.role} />
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {post.department} · {post.createdAt}
                      </p>
                    </div>
                  </div>
                  <span
                    className={
                      'rounded-full border px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ' +
                      (CATEGORY_STYLES[post.category] || CATEGORY_STYLES.news)
                    }
                  >
                    {post.category}
                  </span>
                </div>

                {/* Body */}
                <h3 className="mt-4 text-lg md:text-xl font-black text-slate-900 dark:text-white">
                  {post.title}
                </h3>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {post.content}
                </p>

                {post.image && (
                  <img
                    src={post.image}
                    alt={post.title}
                    loading="lazy"
                    className="mt-4 max-h-96 w-full rounded-2xl border border-slate-100 object-cover dark:border-slate-800"
                  />
                )}

                {/* Action Bar */}
                <div className="mt-5 flex items-center gap-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => toggleLike(post.id)}
                    className={
                      'inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ' +
                      (post.likedByMe
                        ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400'
                        : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800')
                    }
                  >
                    <Heart size={15} className={post.likedByMe ? 'fill-current' : ''} />
                    {post.likes}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-500 transition-colors hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    <MessageSquare size={15} />
                    {commentCount} {commentCount === 1 ? 'Comment' : 'Comments'}
                  </button>
                </div>

                {/* Threaded Comments & Replies */}
                {commentsExpanded && (
                  <div className="mt-4 space-y-4 rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/60">
                    {post.comments.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        No comments yet—start the discussion below.
                      </p>
                    ) : (
                      post.comments.map((comment) => {
                        const isReplying =
                          replyingTo?.postId === post.id && replyingTo?.commentId === comment.id;
                        return (
                          <div key={comment.id} className="space-y-2.5">
                            <div className="flex items-start gap-2.5">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-black text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300">
                                {initials(comment.author)}
                              </div>
                              <div className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                                    {comment.author}
                                  </span>
                                  <RoleBadge role={comment.role} />
                                  <span className="text-[10px] text-slate-400">{comment.createdAt}</span>
                                </div>
                                <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                                  {comment.text}
                                </p>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReplyingTo(isReplying ? null : { postId: post.id, commentId: comment.id });
                                    setReplyDraft('');
                                  }}
                                  className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                                >
                                  <CornerDownRight size={12} />
                                  {isReplying ? 'Cancel' : 'Reply'}
                                </button>
                              </div>
                            </div>

                            {/* Replies */}
                            {comment.replies.length > 0 && (
                              <div className="ml-8 space-y-2 border-l-2 border-indigo-100 pl-3.5 dark:border-indigo-900/60">
                                {comment.replies.map((reply) => (
                                  <div
                                    key={reply.id}
                                    className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2 dark:border-slate-800 dark:bg-slate-900"
                                  >
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                                        {reply.author}
                                      </span>
                                      <RoleBadge role={reply.role} />
                                      <span className="text-[10px] text-slate-400">{reply.createdAt}</span>
                                    </div>
                                    <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                                      {reply.text}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Reply Input */}
                            {isReplying && (
                              <form
                                onSubmit={(e) => addReply(e, post.id, comment.id)}
                                className="ml-8 flex gap-2 pl-3.5"
                              >
                                <input
                                  type="text"
                                  required
                                  value={replyDraft}
                                  onChange={(e) => setReplyDraft(e.target.value)}
                                  placeholder={`Reply to ${comment.author}...`}
                                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                                />
                                <button
                                  type="submit"
                                  className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                                >
                                  Reply
                                </button>
                              </form>
                            )}
                          </div>
                        );
                      })
                    )}

                    {/* New Comment Input */}
                    <form onSubmit={(e) => addComment(e, post.id)} className="flex gap-2 pt-2">
                      <input
                        type="text"
                        required
                        value={commentDrafts[post.id] || ''}
                        onChange={(e) =>
                          setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                        }
                        placeholder="Write a public comment..."
                        className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
                      >
                        <Send size={13} />
                        Comment
                      </button>
                    </form>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </main>
  );
};
