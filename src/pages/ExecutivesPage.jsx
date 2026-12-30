import React, { useEffect, useState } from 'react';
import { ExternalLink, Instagram, Linkedin, MessageCircle, Twitter, Users } from 'lucide-react';
import { getPublishedExecutives } from '../lib/executives';
import { executivesData } from '../data';

const SOCIAL_META = [
  { label: 'LinkedIn', Icon: Linkedin, hover: 'hover:text-blue-600 dark:hover:text-blue-400' },
  { label: 'Twitter', Icon: Twitter, hover: 'hover:text-sky-500 dark:hover:text-sky-400' },
  { label: 'Instagram', Icon: Instagram, hover: 'hover:text-pink-600 dark:hover:text-pink-400' },
  { label: 'WhatsApp', Icon: MessageCircle, hover: 'hover:text-emerald-600 dark:hover:text-emerald-400' },
];

export const ExecutivesPage = () => {
  const [executives, setExecutives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(false);

  useEffect(() => {
    let active = true;
    getPublishedExecutives()
      .then(items => {
        if (!active) return;
        if (Array.isArray(items) && items.length > 0) {
          setExecutives(items);
          setIsDemo(false);
        } else {
          setExecutives(executivesData.map(item => ({
            ...item,
            position: item.position || item.title || 'FOSSA Executive',
            bio: item.bio || item.vision || '',
          })));
          setIsDemo(executivesData.length > 0);
        }
      })
      .catch(() => {
        if (!active) return;
        setExecutives(executivesData.map(item => ({
          ...item,
          position: item.position || item.title || 'FOSSA Executive',
          bio: item.bio || item.vision || '',
        })));
        setIsDemo(executivesData.length > 0);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return <main className="min-h-screen bg-slate-50 px-4 py-12 dark:bg-slate-950 md:px-8 md:py-20">
    <div className="mx-auto max-w-7xl">
      <header className="mb-12 text-center">
        <p className="text-xs font-extrabold uppercase tracking-[.2em] text-indigo-600 dark:text-indigo-400">Faculty of Science Students Association</p>
        <h1 className="mt-3 text-4xl font-black tracking-tight text-slate-900 dark:text-white md:text-6xl">Meet the FOSSA Executives</h1>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">Official executive profiles published by FOSSA administration.</p>
      </header>
      {isDemo && (
        <p className="mb-8 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-center text-sm text-indigo-900 dark:border-indigo-800/50 dark:bg-indigo-950/40 dark:text-indigo-200">
          <strong>Demo preview:</strong> Showing sample executive profiles. Once Supabase is connected, admins can publish and manage the official roster from Admin Console → Website content.
        </p>
      )}
      {loading ? <p className="py-16 text-center text-sm text-slate-500">Loading official executive profiles…</p> :
        executives.length ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {executives.map(person => <article key={person.id} className="flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <img src={person.avatar} alt={person.name} loading="lazy" onError={e => { e.currentTarget.onerror = null; e.currentTarget.src = '/logo.png'; }} className="mx-auto h-36 w-36 rounded-full border-4 border-slate-100 bg-slate-50 object-cover dark:border-slate-800 dark:bg-slate-950"/>
            <div className="mt-5 text-center">
              <h2 className="text-xl font-black text-slate-900 dark:text-white">{person.name}</h2>
              <p className="mt-1 text-sm font-bold text-indigo-600 dark:text-indigo-400">{person.position}</p>
            </div>
            {person.bio && <p className="mt-4 flex-1 whitespace-pre-line text-sm leading-6 text-slate-600 dark:text-slate-300">{person.bio}</p>}
            {Array.isArray(person.socials) && person.socials.some(Boolean) && (
              <div className="mt-5 flex items-center justify-center gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                {SOCIAL_META.map(({ label, Icon, hover }, idx) => {
                  const href = person.socials[idx];
                  if (!href) return null;
                  return (
                    <a
                      key={label}
                      href={href}
                      target={href.startsWith('http') ? '_blank' : undefined}
                      rel={href.startsWith('http') ? 'noreferrer' : undefined}
                      aria-label={`${person.name} on ${label}`}
                      className={`flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-colors dark:bg-slate-800 dark:text-slate-400 ${hover}`}
                    >
                      <Icon size={16} />
                    </a>
                  );
                })}
              </div>
            )}
            {person.profileUrl && <a href={person.profileUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:text-slate-200"><ExternalLink size={15}/>View profile</a>}
          </article>)}
        </div> : <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900">
          <Users className="mx-auto mb-4 text-slate-400" size={36}/>
          <h2 className="text-lg font-black text-slate-800 dark:text-white">Official profiles have not been published yet</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500 dark:text-slate-400">FOSSA administrators can publish executive profiles from Admin Console → Website content. Use a category such as “Executive — President”, the person's name as the title, a short biography, and an optional image or profile link.</p>
        </div>}
    </div>
  </main>;
};
