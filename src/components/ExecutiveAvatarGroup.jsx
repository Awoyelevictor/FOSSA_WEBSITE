'use client';

import React, { useEffect, useState } from 'react';
import {
  AvatarGroup,
  AvatarGroupTooltip,
} from './animate-ui/components/animate/avatar-group';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@/components/ui/avatar';
import { executivesData } from '../data';
import { getPublishedExecutives } from '../lib/executives';
import { Linkedin, Twitter, Instagram, MessageCircle, ExternalLink, Users } from 'lucide-react';

function getInitials(name = '') {
  return String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase() || 'FE';
}

export const ExecutiveAvatarGroup = () => {
  const [executives, setExecutives] = useState(executivesData);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getPublishedExecutives()
      .then((items) => {
        if (!active) return;
        if (Array.isArray(items) && items.length > 0) {
          setExecutives(items);
        }
      })
      .catch(() => {
        // Keep fallback executivesData if public content isn't reachable yet
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading && executives.length === 0) {
    return (
      <div className="flex items-center justify-center py-6 text-sm text-slate-500 dark:text-slate-400">
        Loading official executive profiles…
      </div>
    );
  }

  if (executives.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 px-8 py-8 text-center">
        <Users className="mb-3 text-slate-400" size={28} />
        <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
          Official executive profiles will appear here
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Publish executives from Admin Console → Website content (or add entries to <code>src/data.ts</code>).
        </p>
      </div>
    );
  }

  return (
    <AvatarGroup
      className="h-14 sm:h-24 md:h-32 -space-x-2.5 sm:-space-x-5 md:-space-x-7 justify-center flex-nowrap"
      translate="-35%"
      invertOverlap
    >
      {executives.map((exec, index) => {
        const position = exec.position || exec.title || 'FOSSA Executive';
        const bio = exec.bio || exec.vision || '';
        const socials = Array.isArray(exec.socials) ? exec.socials : [];

        return (
          <Avatar
            key={exec.id ?? index}
            className="size-12 sm:size-20 md:size-28 shrink-0 border-2 border-white dark:border-slate-800 shadow-xl cursor-pointer relative"
          >
            <AvatarImage
              src={exec.avatar}
              alt={exec.name}
              className="object-cover"
              referrerPolicy="no-referrer"
            />
            <AvatarFallback className="bg-gradient-to-br from-indigo-500 to-purple-600 text-white font-bold text-xs sm:text-base md:text-lg">
              {getInitials(exec.name)}
            </AvatarFallback>
            <AvatarGroupTooltip className="bg-slate-900 border border-slate-800 text-white rounded-2xl shadow-2xl p-0 overflow-hidden">
              <div className="p-4 w-56 text-center flex flex-col gap-2">
                <p className="font-extrabold text-white text-base tracking-tight">{exec.name}</p>
                <p className="text-xs text-indigo-400 font-bold uppercase tracking-wider">{position}</p>
                {bio && (
                  <p className="text-slate-400 text-xs italic px-1 line-clamp-2">&ldquo;{bio}&rdquo;</p>
                )}
                {socials.length > 0 ? (
                  <div className="flex gap-4 justify-center text-slate-300 mt-2 pt-2 border-t border-slate-800/80">
                    {socials[0] && (
                      <a href={socials[0]} target="_blank" rel="noreferrer" className="hover:text-blue-400 transition-all hover:scale-125 duration-200">
                        <Linkedin size={16} />
                      </a>
                    )}
                    {socials[1] && (
                      <a href={socials[1]} target="_blank" rel="noreferrer" className="hover:text-sky-400 transition-all hover:scale-125 duration-200">
                        <Twitter size={16} />
                      </a>
                    )}
                    {socials[2] && (
                      <a href={socials[2]} target="_blank" rel="noreferrer" className="hover:text-pink-400 transition-all hover:scale-125 duration-200">
                        <Instagram size={16} />
                      </a>
                    )}
                    {socials[3] && (
                      <a href={socials[3]} target="_blank" rel="noreferrer" className="hover:text-green-400 transition-all hover:scale-125 duration-200">
                        <MessageCircle size={16} />
                      </a>
                    )}
                  </div>
                ) : exec.profileUrl ? (
                  <a
                    href={exec.profileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 pt-2 border-t border-slate-800/80 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-indigo-300 hover:text-indigo-200 transition-colors"
                  >
                    <ExternalLink size={13} />
                    View profile
                  </a>
                ) : null}
              </div>
            </AvatarGroupTooltip>
          </Avatar>
        );
      })}
    </AvatarGroup>
  );
};

