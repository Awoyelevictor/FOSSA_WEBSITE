import { getPublishedContent } from './publicContent';

function formatWhatsApp(value) {
  const v = String(value || '').trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  const digits = v.replace(/\D/g, '');
  if (!digits) return '';
  const normalized = digits.startsWith('0') ? '234' + digits.slice(1) : digits;
  return `https://wa.me/${normalized}`;
}

export async function getPublishedExecutives() {
  const items = await getPublishedContent('site-content');
  return items
    .filter(item => /executive/i.test(String(item.category || '')))
    .map(item => {
      const category = String(item.category || '').trim();
      const title = category
        .replace(/^fossa\s+/i, '')
        .replace(/^executives?\s*[:—–-]?\s*/i, '')
        .trim();
      const existingSocials = Array.isArray(item.socials) ? item.socials : [];
      const linkedin = String(item.linkedin || existingSocials[0] || '').trim();
      const twitter = String(item.twitter || existingSocials[1] || '').trim();
      const instagram = String(item.instagram || existingSocials[2] || '').trim();
      const whatsapp = formatWhatsApp(item.whatsapp || existingSocials[3] || '');
      return {
        ...item,
        name: item.title || 'FOSSA Executive',
        position: title || 'FOSSA Executive',
        avatar: item.image || '/logo.png',
        bio: item.description || '',
        profileUrl: item.url || '',
        socials: [linkedin, twitter, instagram, whatsapp],
      };
    });
}
