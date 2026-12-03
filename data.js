const official = 'https://jewbuzz.com/wp-json/';
const episodeFormats = { inside: 'Reportages', outside: 'Micro-trottoir', chrono: 'Chrono', resto: 'Resto', prank: 'Pranks' };
const formatNames = { Inside: 'Reportages', Outside: 'Micro-trottoir', 'Le Babaou': 'Humour', 'Torah inconnue': 'Humour' };
const datePattern = /^\d{4}-\d{2}-\d{2}/;

export function httpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch { return ''; }
}
export function normalized(value) {
  return String(value || '').toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim();
}
function fragment(markup) {
  const template = document.createElement('template');
  template.innerHTML = markup || '';
  return template.content;
}
function text(element, selector) {
  return element.querySelector(selector)?.textContent.trim() || '';
}
function parseFormats(page) {
  const fragmentRoot = fragment(page.content?.rendered);
  return Object.entries(episodeFormats).flatMap(([key, format]) =>
    Array.from(fragmentRoot.querySelectorAll('#episodes-' + key + ' a[href]')).flatMap(link => {
      const cover = link.querySelector('img');
      const href = httpsUrl(link.getAttribute('href'));
      if (!cover || !href) return [];
      const url = new URL(href);
      const reel = /^(?:www\.)?instagram\.com$/.test(url.hostname) && url.pathname.match(/^\/(?:p|reels?)\/([\w-]+)\/?$/);
      const youtube = /^(?:www\.)?youtube\.com$/.test(url.hostname) && url.searchParams.get('v');
      if (!reel && !youtube) return [];
      return [{ id: reel ? reel[1] : youtube, type: reel ? 'ig' : 'yt', format, title: cover.alt, cover: httpsUrl(cover.getAttribute('src')) }];
    })
  );
}
function parseGallery(page) {
  const covers = {};
  for (const tile of fragment(page.content?.rendered).querySelectorAll('a.shot[href]')) {
    const href = httpsUrl(tile.getAttribute('href'));
    const image = httpsUrl(tile.querySelector('img')?.getAttribute('src'));
    if (!href || !image) continue;
    const url = new URL(href);
    const reel = /^(?:www\.)?instagram\.com$/.test(url.hostname) && url.pathname.match(/^\/(?:p|reels?)\/([\w-]+)\/?$/);
    const yt = /^(?:www\.)?youtube\.com$/.test(url.hostname) && url.searchParams.get('v');
    if (reel) covers['ig-' + reel[1]] = image;
    else if (yt) covers['yt-' + yt] = image;
  }
  return covers;
}
function parseAgenda(page) {
  const root = fragment(page.content?.rendered);
  if (!root.querySelector('.jb-agenda, .ja-card')) return null;
  return Array.from(root.querySelectorAll('article.ja-card')).map(card => {
    const link = card.querySelector('a.ja-link');
    return { title: text(card,'h3'), city: card.dataset.city, date: card.querySelector('time')?.dateTime || card.dataset.date, dateLabel: text(card,'time'), cover:httpsUrl(card.querySelector('img')?.getAttribute('src')), place: text(card,'.ja-place'), url: httpsUrl(link?.getAttribute('href')) || 'https://jewbuzz.com/agenda/', action: link?.textContent.trim() || 'Voir l’événement' };
  }).filter(item => item.title && datePattern.test(item.date));
}
async function request(path) {
  const response = await fetch(path, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error('Source indisponible');
  return response.json();
}
const postFields = '_embed=wp:featuredmedia&_fields=id,title,date,link,content,_links,_embedded';
function articleFromPost(post, existing) {
  const url = httpsUrl(post.link);
  if (!post.id || !url || new URL(url).pathname.startsWith('/en/')) return null;
  const root = fragment(post.content?.rendered);
  root.querySelectorAll('script,style,iframe,.instagram-media,nav,form').forEach(el => el.remove());
  const blocks = Array.from(root.querySelectorAll('p,h2,h3,li')).filter(el => !el.parentElement?.closest('li')).map(el =>
    [el.localName, el.textContent.replace(/\s+/g,' ').trim()]
  ).filter(([,body]) => body && !/^(?:Voir sur Instagram|Voir cette publication sur Instagram|https?:\/\/\S+)$/i.test(body));
  const media = post._embedded?.['wp:featuredmedia']?.[0];
  const sizes = media?.media_details?.sizes;
  const photo = httpsUrl(sizes?.large?.source_url || sizes?.medium_large?.source_url || media?.source_url);
  return { id:post.id, title:fragment(post.title?.rendered).textContent, url, date:post.date.slice(0,10),
    cover:existing?.cover?.startsWith('./assets/') ? existing.cover : photo || existing?.cover || '',
    blocks:blocks.length ? blocks : existing?.blocks || [] };
}
export async function fetchArticle(id) {
  if (!/^\d+$/.test(String(id))) return null;
  return articleFromPost(await request(official+'wp/v2/posts/'+id+'?'+postFields));
}
export async function refresh(seed) {
  const data = { ...seed };
  const jobs = [
    ['videos', 'jewbuzz-play/v1/catalog', payload => {
      if (!Array.isArray(payload.videos)) return null;
      const archive = new Map(seed.videos.map(item => [item.id, item]));
      for (const v of payload.videos) {
        if (!/^[\w-]{11}$/.test(v.id) || !v.title) continue;
        const old = archive.get(v.id);
        archive.set(v.id, { ...old, id:v.id, title:v.title, category:v.category, date:v.publishedAt?.slice(0,10) || old?.date || '', duration:Number(v.duration) || old?.duration || 0, cover:old?.artworkOverride || httpsUrl(v.siteThumbnail) || httpsUrl(v.poster) || old?.cover || '' });
      }
      return [...archive.values()];
    }],
    ['formats','wp/v2/pages/793?_fields=content',parseFormats],
    ['galleryArt','wp/v2/pages/617?_fields=content',parseGallery],
    ['events','wp/v2/pages/3037?_fields=content',parseAgenda],
    ['articles','wp/v2/posts?per_page=24&'+postFields, items => {
      const known = new Map(seed.articles.map(a => [a.id,a]));
      for (const post of items) {
        const article = articleFromPost(post, known.get(post.id));
        if (article) known.set(article.id,article);
      }
      return [...known.values()].sort((a,b) => b.date.localeCompare(a.date));
    }]
  ];
  await Promise.all(jobs.map(async ([key,path,parse]) => {
    try {
      const rows = parse(await request(official + path));
      if (key === 'galleryArt') data.galleryArt = { ...seed.galleryArt, ...rows };
      else if (Array.isArray(rows) && (rows.length || key === 'events')) data[key] = rows;
    } catch { /* The bundled official catalogue stays available. */ }
  }));
  return data;
}
export function catalogue(data) {
  const byKey = new Map();
  const youtubeKey = id => 'yt-' + id;
  const gallery = { ...data.galleryArt };
  for (const post of data.formats) {
    if (post.cover) gallery[post.type+'-'+post.id] = post.cover;
  }
  for (const v of data.videos) {
    const format = data.overrides[v.id] || v.category;
    byKey.set(youtubeKey(v.id), { ...v, key:youtubeKey(v.id), yt:v.id, cover:v.portraitCover || gallery[v.artKey] || gallery[youtubeKey(v.id)] || v.artworkOverride || v.cover, format:formatNames[format] || format || 'Vidéo', aliases:[] });
  }
  for (const post of data.formats) {
    const yt = post.type === 'yt' ? post.id : data.pairs[post.id];
    const key = yt ? youtubeKey(yt) : 'ig-' + post.id;
    const existing = byKey.get(key);
    byKey.set(key, { ...existing, key, yt, ig:post.type === 'ig' ? post.id : existing?.ig, title:post.title || existing?.title, format:post.format, cover:post.cover || existing?.cover, aliases:[...(existing?.aliases || []), existing?.title].filter(Boolean) });
  }
  for (const reel of data.reels) {
    const yt = data.pairs[reel.id];
    const key = yt ? youtubeKey(yt) : 'ig-' + reel.id;
    const item = byKey.get(key);
    const format = data.reelFormats[reel.id];
    byKey.set(key, { ...item, key, yt, ig:reel.id, title:item?.title || reel.title, aliases:[...(item?.aliases || []),reel.title], cover:gallery['ig-'+reel.id] || item?.cover || reel.image, date:item?.date || reel.date, format:item?.format || formatNames[format] || format, views:reel.views });
  }
  return [...byKey.values()].sort((a,b) => (b.date || '').localeCompare(a.date || ''));
}
