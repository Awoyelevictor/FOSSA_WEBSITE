import React, { useEffect, useState } from 'react';
import { ExternalLink, Instagram, Linkedin, MessageCircle, Twitter, Users, X } from 'lucide-react';
import { getPublishedExecutives } from '../lib/executives';
import { executivesData } from '../data';

const SOCIAL_META = [
  { label: 'LinkedIn', Icon: Linkedin, hover: 'hover:bg-blue-600 hover:text-white' },
  { label: 'Twitter', Icon: Twitter, hover: 'hover:bg-sky-500 hover:text-white' },
  { label: 'Instagram', Icon: Instagram, hover: 'hover:bg-pink-600 hover:text-white' },
  { label: 'WhatsApp', Icon: MessageCircle, hover: 'hover:bg-emerald-600 hover:text-white' },
];

export const ExecutivesPage = () => {
  const [executives, setExecutives] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(false);

  useEffect(() => {
    let active = true;
    getPublishedExecutives()
      .then((items) => {
        if (!active) return;
        if (Array.isArray(items) && items.length > 0) {
          setExecutives(items);
          setIsDemo(false);
        } else {
          setExecutives(
            executivesData.map((item) => ({
              ...item,
              position: item.position || item.title || 'FOSSA Executive',
              bio: item.bio || item.vision || '',
            }))
          );
          setIsDemo(executivesData.length > 0);
        }
      })
      .catch(() => {
        if (!active) return;
        setExecutives(
          executivesData.map((item) => ({
            ...item,
            position: item.position || item.title || 'FOSSA Executive',
            bio: item.bio || item.vision || '',
          }))
        );
        setIsDemo(executivesData.length > 0);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const hasSocials = (person) =>
    Array.isArray(person?.socials) && person.socials.some((v) => v && String(v).trim() && v !== '#');

  const renderSocialLinks = (person, size = 16, darkBg = false) => {
    if (!hasSocials(person)) return null;
    return SOCIAL_META.map(({ label, Icon, hover }, idx) => {
      const href = person.socials[idx];
      if (!href || href === '#') return null;
      return (
        <a
          key={label}
          href={href}
          target={href.startsWith('http') ? '_blank' : undefined}
          rel={href.startsWith('http') ? 'noreferrer' : undefined}
          aria-label={`${person.name} on ${label}`}
          title={label}
          onClick={(e) => e.stopPropagation()}
          className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
            darkBg
              ? 'bg-white/20 text-white backdrop-blur-sm ' + hover
              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 ' + hover
          }`}
        >
          <Icon size={size} />
        </a>
      );
    });
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12 dark:bg-slate-950 md:px-8 md:py-20">
      <div className="mx-auto max-w-7xl">
        <header className="mb-12 text-center">
          <p className="text-xs font-extrabold uppercase tracking-[.2em] text-indigo-600 dark:text-indigo-400">
            Faculty of Science Students Association
          </p>
          <h1 className="mt-3 text-4xl font-black tracking-tight text-slate-900 dark:text-white md:text-6xl">
            Meet the FOSSA Executives
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
            Hover over or click any executive profile to view their bio and optional social links.
          </p>
        </header>

        {isDemo && (
          <p className="mb-8 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-center text-sm text-indigo-900 dark:border-indigo-800/50 dark:bg-indigo-950/40 dark:text-indigo-200">
            <strong>Demo preview:</strong> Showing sample executive profiles. Admins can publish and manage the official roster from Admin Console → Site Content.
          </p>
        )}

        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                <div className="skel-block skel-circle mx-auto h-36 w-36" />
                <div className="skel-block mx-auto mt-5 h-5 w-40" />
                <div className="skel-block mx-auto mt-2 h-4 w-28" />
                <div className="skel-block mt-4 h-3.5 w-full" />
              </div>
            ))}
          </div>
        ) : executives.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {executives.map((person) => {
              const socialAvailable = hasSocials(person);
              return (
                <article
                  key={person.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelected(person)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelected(person);
                    }
                  }}
                  className="group relative flex cursor-pointer flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-indigo-400 hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/60"
                >
                  <div className="relative mx-auto">
                    <img
                      src={person.avatar}
                      alt={person.name}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = '/logo.png';
                      }}
                      className="h-36 w-36 rounded-full border-4 border-slate-100 bg-slate-50 object-cover transition-transform duration-300 group-hover:scale-105 dark:border-slate-800 dark:bg-slate-950"
                    />
                  </div>
                  <div className="mt-5 text-center">
                    <h2 className="text-xl font-black text-slate-900 dark:text-white">{person.name}</h2>
                    <p className="mt-1 text-sm font-bold text-indigo-600 dark:text-indigo-400">
                      {person.position}
                    </p>
                  </div>
                  {person.bio && (
                    <p className="mt-4 line-clamp-3 flex-1 whitespace-pre-line text-center text-sm leading-6 text-slate-600 dark:text-slate-300">
                      {person.bio}
                    </p>
                  )}

                  {/* Social links reveal smoothly on hover (and always reachable on click) */}
                  <div
                    className={`mt-5 flex min-h-[44px] items-center justify-center gap-2.5 border-t border-slate-100 pt-4 transition-all duration-300 dark:border-slate-800 ${
                      socialAvailable
                        ? 'opacity-100 sm:translate-y-2 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100 sm:group-focus-within:translate-y-0 sm:group-focus-within:opacity-100'
                        : 'opacity-70'
                    }`}
                  >
                    {socialAvailable ? (
                      renderSocialLinks(person, 16)
                    ) : (
                      <span className="text-xs font-medium text-slate-400">
                        Click to view profile
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900">
            <Users className="mx-auto mb-4 text-slate-400" size={36} />
            <h2 className="text-lg font-black text-slate-800 dark:text-white">
              Official profiles have not been published yet
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500 dark:text-slate-400">
              FOSSA administrators can publish executive profiles from Admin Console → Site Content. Use a category such as “Executive — President”, the person&apos;s name as the title, a short biography, an optional image, and optional social links.
            </p>
          </div>
        )}
      </div>

      {/* Interactive Executive Detail Modal on Click */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selected.name}
          onClick={() => setSelected(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:p-8"
          >
            <button
              type="button"
              onClick={() => setSelected(null)}
              aria-label="Close executive profile"
              className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X size={18} />
            </button>

            <div className="text-center">
              <img
                src={selected.avatar}
                alt={selected.name}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = '/logo.png';
                }}
                className="mx-auto h-32 w-32 rounded-full border-4 border-indigo-100 bg-slate-50 object-cover dark:border-indigo-900/60 dark:bg-slate-950"
              />
              <h2 className="mt-4 text-2xl font-black text-slate-900 dark:text-white">
                {selected.name}
              </h2>
              <p className="mt-1 text-sm font-bold text-indigo-600 dark:text-indigo-400">
                {selected.position}
              </p>
            </div>

            {selected.bio && (
              <p className="mt-5 whitespace-pre-line text-center text-sm leading-6 text-slate-600 dark:text-slate-300">
                {selected.bio}
              </p>
            )}

            <div className="mt-6 border-t border-slate-100 pt-5 text-center dark:border-slate-800">
              <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                Social Links
              </p>
              {hasSocials(selected) ? (
                <div className="flex items-center justify-center gap-3">
                  {renderSocialLinks(selected, 18)}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No social links added for this executive yet.
                </p>
              )}
            </div>

            {selected.profileUrl && (
              <a
                href={selected.profileUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
              >
                <ExternalLink size={15} /> Open Profile
              </a>
            )}
          </div>
        </div>
      )}
    </main>
  );
};
