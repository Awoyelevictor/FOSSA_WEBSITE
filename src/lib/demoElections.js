const DAY = 86_400_000;
const HOUR = 3_600_000;

export function buildDemoElections(now = Date.now()) {
  const iso = (ms) => new Date(ms).toISOString();

  return [
    {
      id: 'demo-2026-general',
      isDemo: true,
      title: 'FOSSA 2026/2027 General Executive Election',
      description:
        'Demo election preview showing live voting, countdown timers, candidate manifestos, and real-time scoreboards across key faculty offices.',
      status: 'published',
      show_live_scores: true,
      registration_starts_at: iso(now - 14 * DAY),
      registration_ends_at: iso(now - 5 * DAY),
      voting_starts_at: iso(now - 6 * HOUR),
      voting_ends_at: iso(now + 2 * DAY + 5 * HOUR),
      published_at: iso(now - 15 * DAY),
      results_published_at: null,
      created_at: iso(now - 16 * DAY),
      viewerEligible: true,
      viewerVotedPostIds: [],
      posts: [
        {
          id: 'demo-post-president',
          title: 'President',
          description: 'Leads the Faculty of Science Students Association and represents all science students.',
          totalVotes: 248,
          candidates: [
            {
              id: 'demo-cand-amina',
              display_name: 'Amina Bello',
              manifesto:
                'Championing academic excellence, upgraded lab access, and stronger collaboration across every science department.',
              photo_url:
                'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?q=80&w=400&h=400&auto=format&fit=crop',
              votes: 142,
            },
            {
              id: 'demo-cand-samuel',
              display_name: 'Samuel Adeyemi',
              manifesto:
                'Focused on transparent faculty dues, mentorship circles, and expanded past-question archives for every level.',
              photo_url:
                'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=400&h=400&auto=format&fit=crop',
              votes: 106,
            },
          ],
        },
        {
          id: 'demo-post-vp',
          title: 'Vice President',
          description: 'Supports student welfare, academic programs, and faculty-wide initiatives.',
          totalVotes: 231,
          candidates: [
            {
              id: 'demo-cand-daniel',
              display_name: 'Daniel Okafor',
              manifesto:
                'Building inclusive student welfare programs, inter-departmental competitions, and practical leadership workshops.',
              photo_url:
                'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?q=80&w=400&h=400&auto=format&fit=crop',
              votes: 129,
            },
            {
              id: 'demo-cand-chidinma',
              display_name: 'Chidinma Eze',
              manifesto:
                'Elevating student voice, campus visibility, and collaborative tech & science events throughout the session.',
              photo_url:
                'https://images.unsplash.com/photo-1580489944761-15a19d654956?q=80&w=400&h=400&auto=format&fit=crop',
              votes: 102,
            },
          ],
        },
        {
          id: 'demo-post-gensec',
          title: 'General Secretary',
          description: 'Maintains official records, meeting minutes, and faculty-wide communication.',
          totalVotes: 214,
          candidates: [
            {
              id: 'demo-cand-zainab',
              display_name: 'Zainab Musa',
              manifesto:
                'Transparent communication, well-organized documentation, and fast responses to student requests.',
              photo_url:
                'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=400&h=400&auto=format&fit=crop',
              votes: 138,
            },
            {
              id: 'demo-cand-ibrahim',
              display_name: 'Ibrahim Yusuf',
              manifesto:
                'Digital notices, timely timetable updates, and clearer coordination between class reps and the executive council.',
              photo_url:
                'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=400&h=400&auto=format&fit=crop',
              votes: 76,
            },
          ],
        },
      ],
    },
    {
      id: 'demo-2025-results',
      isDemo: true,
      title: 'FOSSA 2025/2026 Executive Election (Final Results)',
      description:
        'Demo preview of a completed election showing validated final counts and official winner badges.',
      status: 'results_published',
      show_live_scores: true,
      registration_starts_at: iso(now - 90 * DAY),
      registration_ends_at: iso(now - 75 * DAY),
      voting_starts_at: iso(now - 62 * DAY),
      voting_ends_at: iso(now - 60 * DAY),
      published_at: iso(now - 91 * DAY),
      results_published_at: iso(now - 60 * DAY + HOUR),
      created_at: iso(now - 92 * DAY),
      viewerEligible: false,
      viewerVotedPostIds: [],
      posts: [
        {
          id: 'demo-past-president',
          title: 'President',
          description: 'Final validated tally for the office of the President.',
          totalVotes: 312,
          candidates: [
            {
              id: 'demo-past-cand-1',
              display_name: 'Toluwani Ogunleye',
              manifesto: 'Strengthened peer tutoring and launched the annual Science & Innovation Fair.',
              photo_url:
                'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?q=80&w=400&h=400&auto=format&fit=crop',
              votes: 189,
            },
            {
              id: 'demo-past-cand-2',
              display_name: 'Kelechi Nwosu',
              manifesto: 'Improved seminar participation and cross-department lab schedules.',
              photo_url:
                'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?q=80&w=400&h=400&auto=format&fit=crop',
              votes: 123,
            },
          ],
        },
        {
          id: 'demo-past-finsec',
          title: 'Financial Secretary',
          description: 'Final validated tally for the office of the Financial Secretary.',
          totalVotes: 295,
          candidates: [
            {
              id: 'demo-past-cand-3',
              display_name: 'Hauwa Abdullahi',
              manifesto: 'Published quarterly financial summaries and streamlined event budgeting.',
              photo_url:
                'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=400&h=400&auto=format&fit=crop',
              votes: 174,
            },
            {
              id: 'demo-past-cand-4',
              display_name: 'David Oladipo',
              manifesto: 'Digital receipt tracking and student welfare micro-grants.',
              photo_url:
                'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=400&h=400&auto=format&fit=crop',
              votes: 121,
            },
          ],
        },
      ],
    },
  ];
}

export function findDemoElection(id, now = Date.now()) {
  return buildDemoElections(now).find((item) => item.id === id) || null;
}
