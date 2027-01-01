import { createClient } from '@supabase/supabase-js';

const send = (res, status, body) => res.status(status).json(body);
const isMissingTable = (err) => Boolean(err && (err.code === '42P01' || err.code === 'PGRST205'));
const VALID_CATEGORIES = new Set(['Innovation', 'News', 'Media', 'Discussion', 'Event']);

export default async function communityHandler(req, res) {
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (!['GET', 'POST', 'PATCH', 'DELETE'].includes(req.method)) return send(res, 405, { error: 'Method not allowed.' });

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return send(res, 503, { error: 'Community service is not configured on the server.' });

  try {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const parts = new URL(req.url, 'http://localhost').pathname.replace(/^\/api\/community\/?/, '').split('/').filter(Boolean);
    const [section, id] = parts;

    if (req.method === 'GET' && !section) {
      const { data: posts, error } = await db
        .from('fossa_community_posts')
        .select('*')
        .order('pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) {
        if (isMissingTable(error)) return send(res, 200, { posts: [], migrationPending: true });
        throw error;
      }
      // Attach live canonical event details whenever a post links to an event
      const eventIds = [...new Set((posts || []).map((p) => p.event_id).filter(Boolean))];
      let eventMap = new Map();
      if (eventIds.length) {
        const { data: events } = await db
          .from('fossa_content_items')
          .select('id,payload,published')
          .in('id', eventIds)
          .eq('content_type', 'events');
        eventMap = new Map((events || []).map((e) => [e.id, { id: e.id, published: e.published, ...(e.payload || {}) }]));
      }
      return send(res, 200, {
        posts: (posts || []).map((p) => ({
          ...p,
          event: p.event_id ? eventMap.get(p.event_id) || null : null,
        })),
      });
    }

    // Mutations require authentication
    const token = (req.headers.authorization || '').startsWith('Bearer ') ? req.headers.authorization.slice(7) : '';
    if (!token) return send(res, 401, { error: 'Sign in to continue.' });
    const { data: auth, error: authErr } = await db.auth.getUser(token);
    if (authErr || !auth?.user) return send(res, 401, { error: 'Session invalid or expired.' });
    const user = auth.user;
    const { data: roleRow } = await db.from('fossa_user_roles').select('role,display_name').eq('user_id', user.id).maybeSingle();
    const isAdmin = ['admin', 'super_admin'].includes(roleRow?.role);

    // Share a canonical published event into the Community (prevents duplicate posts)
    if (section === 'share-event' && req.method === 'POST') {
      if (!isAdmin && roleRow?.role !== 'editor') {
        return send(res, 403, { error: 'Only administrators or authorized event editors can share official events to the Community.' });
      }
      const eventId = String(req.body?.eventId || '').trim();
      const pinInCommunity = Boolean(req.body?.pinned) && isAdmin;
      if (!eventId) return send(res, 400, { error: 'Event ID is required.' });
      const { data: ev, error: evErr } = await db
        .from('fossa_content_items')
        .select('id,payload,published')
        .eq('id', eventId)
        .eq('content_type', 'events')
        .maybeSingle();
      if (evErr) throw evErr;
      if (!ev || !ev.published) return send(res, 404, { error: 'Only published events can be shared to the Community.' });

      const payload = ev.payload || {};
      const { data: existing } = await db.from('fossa_community_posts').select('id').eq('event_id', eventId).maybeSingle();
      if (existing) {
        // Update/re-share existing canonical post instead of creating a duplicate
        const updates = {
          title: payload.title || 'FOSSA Event',
          body: payload.description || '',
          image_url: payload.image || null,
          ...(isAdmin ? { pinned: pinInCommunity, pinned_at: pinInCommunity ? new Date().toISOString() : null, pinned_by: pinInCommunity ? user.id : null } : {}),
        };
        const { data: updated, error: uErr } = await db.from('fossa_community_posts').update(updates).eq('id', existing.id).select('*').single();
        if (uErr) throw uErr;
        return send(res, 200, { post: updated, updated: true });
      }

      const { data: created, error: insErr } = await db.from('fossa_community_posts').insert({
        author_id: user.id,
        author_name: roleRow?.display_name || user.user_metadata?.display_name || user.email || 'FOSSA',
        author_role: roleRow?.role || 'admin',
        category: 'Event',
        title: payload.title || 'FOSSA Event',
        body: payload.description || '',
        image_url: payload.image || null,
        event_id: eventId,
        pinned: pinInCommunity,
        pinned_at: pinInCommunity ? new Date().toISOString() : null,
        pinned_by: pinInCommunity ? user.id : null,
      }).select('*').single();
      if (insErr) throw insErr;
      return send(res, 201, { post: created, updated: false });
    }

    if (section === 'pin' && id && req.method === 'PATCH') {
      if (!isAdmin) return send(res, 403, { error: 'Only administrators can pin or unpin community posts.' });
      const pinned = Boolean(req.body?.pinned);
      const { data, error } = await db.from('fossa_community_posts').update({
        pinned,
        pinned_at: pinned ? new Date().toISOString() : null,
        pinned_by: pinned ? user.id : null,
      }).eq('id', id).select('*').single();
      if (error) throw error;
      return send(res, 200, { post: data });
    }

    if (req.method === 'POST' && !section) {
      const title = String(req.body?.title || '').trim();
      const body = String(req.body?.body || '').trim();
      const category = VALID_CATEGORIES.has(req.body?.category) && req.body.category !== 'Event' ? req.body.category : 'Discussion';
      const imageUrl = String(req.body?.imageUrl || '').trim() || null;
      if (title.length < 2 || title.length > 180) return send(res, 400, { error: 'Title must be between 2 and 180 characters.' });
      const { data, error } = await db.from('fossa_community_posts').insert({
        author_id: user.id,
        author_name: roleRow?.display_name || user.user_metadata?.display_name || user.email || 'Member',
        author_role: roleRow?.role || 'student',
        category,
        title,
        body,
        image_url: imageUrl,
      }).select('*').single();
      if (error) throw error;
      return send(res, 201, { post: data });
    }

    if (req.method === 'DELETE' && section) {
      if (!isAdmin) return send(res, 403, { error: 'Only administrators can remove community posts.' });
      const { error } = await db.from('fossa_community_posts').delete().eq('id', section);
      if (error) throw error;
      return send(res, 200, { success: true });
    }

    return send(res, 404, { error: 'Community endpoint not found.' });
  } catch (err) {
    console.error('FOSSA community API error:', err?.message || err);
    return send(res, 500, { error: 'Could not complete community request.' });
  }
}
