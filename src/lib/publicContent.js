const cache = new Map();
const TTL_MS = 30_000;

export async function getPublishedContent(type, { force = false } = {}) {
  const now = Date.now();
  const cached = cache.get(type);
  if (!force && cached && now - cached.at < TTL_MS) {
    return cached.items;
  }
  const response = await fetch(`/api/public/content?type=${encodeURIComponent(type)}`);
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Could not load published content.');
  const items = Array.isArray(result.items) ? result.items : [];
  cache.set(type, { at: now, items });
  return items;
}

export function clearPublishedContentCache(type) {
  if (type) cache.delete(type);
  else cache.clear();
}
