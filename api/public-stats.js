import { createClient } from '@supabase/supabase-js';

const send = (res, status, body) => res.status(status).json(body);

// Default FOSSA department count used only if the new catalogue table migration hasn't been run yet.
const FALLBACK_DEPARTMENTS_COUNT = 9;

export default async function publicStatsHandler(req, res) {
  if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed.' });
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return send(res, 503, { error: 'Stats are not configured on the server.' });
  }

  try {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const [deptRes, studentRes, eventsRes, resourcesRes] = await Promise.all([
      db.from('fossa_academic_departments').select('id', { count: 'exact', head: true }).eq('active', true),
      db.from('fossa_user_roles').select('user_id', { count: 'exact', head: true }).eq('role', 'student'),
      db.from('fossa_content_items').select('id', { count: 'exact', head: true }).eq('content_type', 'events').eq('published', true),
      db.from('fossa_content_items').select('id', { count: 'exact', head: true }).eq('content_type', 'resources').eq('published', true),
    ]);

    const departments = !deptRes.error && typeof deptRes.count === 'number' && deptRes.count > 0
      ? deptRes.count
      : FALLBACK_DEPARTMENTS_COUNT;
    const students = !studentRes.error && typeof studentRes.count === 'number' ? studentRes.count : 0;
    const events = !eventsRes.error && typeof eventsRes.count === 'number' ? eventsRes.count : 0;
    const resources = !resourcesRes.error && typeof resourcesRes.count === 'number' ? resourcesRes.count : 0;

    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    return send(res, 200, { departments, students, events, resources });
  } catch (error) {
    console.error('FOSSA public stats read failed:', error?.message || error);
    return send(res, 500, { error: 'Could not load live stats.' });
  }
}
