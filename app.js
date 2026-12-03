import { mountZapping } from './zapping.js?v=grilles-1';
import { catalogue, httpsUrl, normalized, refresh, fetchArticle } from './data.js?v=grilles-1';
import { detachPlayer, resumeAt, trackPlayer, unfinished } from './playback.js?v=grilles-1';
import { spotlight, dossiers, relatedArticles, deskTitles, collections, originals, ranking } from './features.js?v=grilles-1';

const main = document.querySelector('#main');
const dialog = document.querySelector('#player');
const tabs = { accueil:'Accueil', explorer:'Explorer', zapping:'Zapping', agenda:'Agenda', news:'News' };
const formats = ['Interviews','Story Time','Reportages','Micro-trottoir','Chrono','Business','Resto','Humour','Pranks'];
const seriesById=new Map(originals.map(episode=>[episode.id,episode]));
const landscapeSeries=new Set(['Le Babaou','Torah inconnue','Business']);
const isLandscape=v=>Boolean(v.yt && (seriesById.has(v.yt) || landscapeSeries.has(v.category) || v.orientation==='landscape'));
const businessKeys=new Set(collections.find(c=>c.id==='derriere-les-marques').keys);
const inFormat=(v,format)=>v.format===format || (format==='Business' && businessKeys.has(v.key));
const icons = {
  zapping:'<rect x="5" y="2.5" width="14" height="19" rx="4"/><path d="m10 8 5 4-5 4z"/>',
  expand:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/>', shrink:'<path d="M3 8h5V3m8 0v5h5M3 16h5v5m8 0v-5h5"/>',
  pause:'<path fill="currentColor" stroke="none" d="M5 4h5v16H5zm9 0h5v16h-5z"/>',
  muted:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l5 6m0-6-5 6"/>', sound:'<path d="M3 9h4l5-4v14l-5-4H3zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  up:'<path d="m6 15 6-7 6 7"/>', down:'<path d="m6 9 6 7 6-7"/>',
  news:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h4v4H7zm7 0h3m-3 4h3M7 16h10"/>', accueil:'<path d="m3 10 9-7 9 7v10H15v-6H9v6H3z"/>', videos:'<rect x="3" y="4" width="18" height="16" rx="4"/><path d="m10 8 6 4-6 4z"/>',
  explorer:'<circle cx="12" cy="12" r="9"/><path d="m16.5 7.5-2.7 6.3-6.3 2.7 2.7-6.3z"/>', agenda:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  plus:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', search:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
  next:'<path d="m9 5 7 7-7 7"/>', back:'<path d="m15 5-7 7 7 7"/>', play:'<path fill="currentColor" stroke="none" d="M6 3.9a1 1 0 0 1 1.5-.85l13 8.1a1 1 0 0 1 0 1.7l-13 8.1A1 1 0 0 1 6 20z"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>', share:'<path d="M12 15V3m-4 4 4-4 4 4M6 12H4v9h16v-9h-2"/>', go:'<path d="M8 5h11v11m0-11L5 19"/>',
  mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-4 0h8"/>', story:'<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  camera:'<rect x="2" y="6" width="13" height="12" rx="2"/><path d="m15 10 6-4v12l-6-4"/>', people:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5"/>',
  clock:'<circle cx="12" cy="14" r="8"/><path d="M12 10v4l3 2M10 2h4m-2 0v4"/>', business:'<rect x="2" y="9" width="20" height="12" rx="2"/><path d="M8 9V5h8v4M2 14h20"/>',
  eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>'
};
const formatIcons = ['mic','story','camera','people','clock','business','videos','people','camera'];
const icon = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[name] || icons.go)+'</svg>';
const railControls='<div class="rail-steps"><button data-slide="-1" aria-label="Défiler vers la gauche">'+icon('back')+'</button><button data-slide="1" aria-label="Défiler vers la droite">'+icon('next')+'</button></div>';
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const external = (url, label, cls='') => '<a class="'+cls+'" href="'+esc(httpsUrl(url))+'" target="_blank" rel="noopener noreferrer">'+label+'</a>';
const route = (...parts) => '#' + parts.map(encodeURIComponent).join('/');
const path = () => {
  try { return (location.hash.slice(1) || 'accueil').split('/').map(decodeURIComponent); }
  catch { return ['accueil']; }
};
const link = (href,label,cls='text-button') => '<a class="'+cls+'" href="'+esc(href)+'">'+label+'</a>';
const intro = title => '<div class="page-intro"><h1>'+esc(title)+'</h1></div>';
const empty = body => '<p class="empty-state">'+esc(body)+'</p>';
const number = Intl.NumberFormat('fr-FR');
const localDate = date => new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(date);
const dateLabel = value => value ? new Date(value.slice(0,10)+'T12:00:00Z').toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'}) : '';
const mediaUrl = v => v.yt ? 'https://www.youtube.com/watch?v='+v.yt : 'https://www.instagram.com/reel/'+v.ig+'/';
let data, videos = [], portraits = [], byKey = new Map(), currentQuery = '', currentBase = '', previousHref = '', lastFocus;
const scrollPositions = new Map();
const watchedInSession = new Set();
let continuousPlay=false;
try { continuousPlay=localStorage.getItem('jewbuzz.video.continuous')==='true'; } catch {}
let deferredInstall, toastTimer, unmountZapping;
const displayLimit = 36;
let shown = displayLimit;

function showFeedback(message) {
  const box=document.querySelector('#feedback');
  box.textContent=message; box.hidden=false;
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>{box.hidden=true;},3000);
}
let posterMirrors = new Map();
function artwork(source) {
  return posterMirrors.get(source) || source;
}
function setData(next) {
  data = next;
  posterMirrors=new Map(Object.entries(data.posterFiles || {}).map(([source,file])=>[source,'./assets/posters/'+file]));
  videos = catalogue(next);
  byKey = new Map(videos.map(v => [v.key,v]));
  portraits = [];
  for (const v of videos) {
    if (!isLandscape(v)) portraits.push(v);
    else if (v.ig) {
      // The Instagram cut has its own player and deep link.
      const reel = { ...v, key:'ig-'+v.ig, yt:null };
      byKey.set(reel.key,reel);
      portraits.push(reel);
    }
  }
}
function img(src,alt='',more='',eager=false) {
  return '<img src="'+esc(src)+'" alt="'+esc(alt)+'" loading="'+(eager?'eager':'lazy')+'" decoding="async" '+more+'>';
}
function poster(v, eager=false) {
  const source = v.cover || (v.yt ? 'https://i.ytimg.com/vi/'+v.yt+'/hqdefault.jpg' : '');
  const rawPhoto = !v.cover || (source.includes('i.ytimg.com/') && v.key!=='yt-Z0dEoMRFxpA');
  const wide = data.widePosters?.includes(source);
  const local = artwork(source);
  return '<a class="poster-card'+(rawPhoto?' photo-title':'')+(wide?' landscape-poster':'')+'" href="'+route('video',v.key)+'" aria-label="'+esc(v.title)+'">'+
    '<span class="cover-fallback">'+esc(v.title)+'</span>'+
    (wide?'<span class="poster-ambient" aria-hidden="true">'+img(local)+'</span>':'')+
    (source ? img(local,'','class="episode-art" data-origin="'+esc(source)+'" '+(v.yt?'data-yt="'+esc(v.yt)+'"':''),eager):'')+
    (rawPhoto?'<span class="poster-title">'+esc(v.title)+'</span>':'')+'</a>';
}
function shelf(title,items,target,options={}) {
  if (!items.length) return '';
  const renderCard=options.youtube?widePoster:poster;
  return '<section class="shelf '+(options.cls || '')+'"><div class="section-head"><h2>'+esc(title)+'</h2>'+link(target,'Tout voir '+icon('next'))+(items.length>6?railControls:'')+'</div>'+
    (options.description?'<p class="section-description">'+esc(options.description)+'</p>':'')+
    '<div class="rail">'+items.slice(0,options.limit || 10).map((v,i)=>renderCard(v,options.cls==='latest' && i<3)).join('')+'</div></section>';
}
const latest = () => portraits.filter(v=>v.date);
const matchesQuery = (item,q) => {
  const hay = normalized([item.title,item.format,...(item.aliases || []),item.place,item.city].filter(Boolean).join(' '));
  return normalized(q).split(' ').every(word=>hay.includes(word));
};
function pictureShelf(title, rows) {
  if (!rows.length) return '';
  return '<section class="shelf"><div class="section-head"><h2>'+esc(title)+'</h2></div><div class="photo-rail">'+rows.map(p=>{
    const card=external(p.url,img(p.cover,p.title),'photo-card');
    if (!p.share) return card;
    return '<div class="memo-tile">'+card+external('https://wa.me/?text='+encodeURIComponent(p.title+' '+p.url),'WhatsApp','memo-share')+'</div>';
  }).join('')+'</div></section>';
}
function socials(rows) {
  return rows.map(p=>({title:p.title,cover:p.image,url:'https://www.instagram.com/'+p.type+'/'+p.id+'/'}));
}
const articleById = id => data.articles.find(a => a.id === Number(id));
const displayTitle = article => deskTitles[article.id] || article.title;
const articlePath = a => route('article',a.id);
function editionSignature() {
  const [page,id]=path();
  if (page==='zapping') return 'zapping';
  if (page==='accueil') return JSON.stringify([latest().slice(0,8).map(v=>[v.key,v.title,v.cover]),featureIndex,videos.length]);
  if (page==='dossier' || page==='collection') return JSON.stringify([id,videos.length,data.articles.length]);
  if (page==='article') return JSON.stringify(articleById(id) || null);
  return '';
}
const timecode = seconds => seconds>0 ? Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0') : '';
function sectionLabel(title, href, action) {
  return '<div class="section-head"><h2>'+esc(title)+'</h2>'+link(href,esc(action)+' '+icon('next'))+'</div>';
}
let featureIndex=0;
function featureCover() {
  const f=spotlight[featureIndex];
  return '<section class="stream-feature tone-'+f.tone+'" aria-label="À l’affiche">'+
    '<div class="feature-stage" style="--feature-image:url('+esc(f.image)+')"><div class="stage-ambient" aria-hidden="true"></div>'+
    '<img class="stage-image hero-photo" src="'+esc(f.image)+'" alt="" fetchpriority="high"><div class="stage-shade"></div>'+
    '<div class="stage-copy"><p class="stage-format">'+esc(f.format)+'</p><h1>'+esc(f.title)+'</h1><p class="stage-synopsis">'+esc(f.description)+'</p>'+
    link(route('video',f.key),icon('play')+'Regarder','watch')+
    '</div></div><div class="feature-picker"><div class="pick-list" role="group" aria-label="Choisir la vidéo à l’affiche">'+spotlight.map((item,i)=>
      '<button class="feature-pick" data-pick="'+i+'" aria-pressed="'+(i===featureIndex)+'" aria-label="Mettre à l’affiche : '+esc(item.title)+'" title="'+esc(item.title)+'"></button>').join('')+'</div></div></section>';
}
function resumeShelf() {
  const entries=unfinished().map(([id,state])=>({v:byKey.get(id),state})).filter(x=>x.v);
  function group(items,title,renderCard) {
    if (!items.length) return '';
    return '<section class="shelf resume-shelf"><div class="section-head"><h2>'+title+'</h2></div><div class="rail">'+items.map(({v,state})=>
      '<div class="resume-tile">'+renderCard(v)+'<span class="progress-track"><span style="width:'+Math.min(100,Math.round(state.at/state.length*100))+'%"></span></span><small>Reprendre à '+timecode(state.at)+'</small></div>').join('')+'</div></section>';
  }
  return group(entries.filter(({v})=>!isLandscape(v)),'Reprendre la lecture',poster)+
    group(entries.filter(({v})=>isLandscape(v)),'Reprendre sur YouTube',widePoster);
}
function widePoster(v, eager=false) {
  const film=seriesById.get(v.yt);
  const title=film?.title || v.title;
  const series=film?.series || v.category;
  const cover=film?'./assets/wide/'+v.yt+'.webp':artwork(v.cover);
  return '<a class="wide-card" href="'+route('video',v.key)+'" aria-label="'+esc(series+' · '+title)+'">'+
    '<div class="wide-art">'+img(cover,'','',eager)+'</div>'+
    '<small>'+esc(series)+'</small><strong>'+esc(title)+'</strong></a>';
}

function rankedCards(full=false) {
  const items=ranking.entries.filter(entry=>byKey.has(entry.key));
  return '<ol class="'+(full?'ranking-grid':'rail ranking-rail')+'">'+items.map(({key,views},i)=>{
    const video=byKey.get(key);
    const rank=i+1;
    const photo=artwork(video.cover);
    const wide=data.widePosters?.includes(video.cover);
    return '<li><a class="ranked-card" href="'+route('video',key)+'" aria-label="'+esc(rank+'. '+video.title)+'">'+
      '<span class="rank-digit" aria-hidden="true">'+rank+'</span><span class="rank-art'+(wide?' rank-wide-art':'')+'">'+
      (wide?img(photo,'','class="rank-ambient"'):'')+img(photo,'')+'</span></a>'+
      (full?'<div class="rank-description"><strong>'+esc(video.title)+'</strong><small>'+number.format(views)+' vues sur Instagram</small></div>':'')+'</li>';
  }).join('')+'</ol>';
}
function topShelf() {
  return '<section class="shelf top-shelf"><div class="section-head"><h2>Top 10 du moment</h2>'+
    link(route('explorer','populaires'),'Tout voir '+icon('next'))+railControls+'</div>'+rankedCards()+'</section>';
}
function youtubeVideos() {
  const featured=originals.map(f=>byKey.get('yt-'+f.id)).filter(Boolean);
  return featured.concat(videos.filter(v=>isLandscape(v) && !seriesById.has(v.yt)));
}
function originalsShelf() {
  return shelf('Les formats YouTube',youtubeVideos(),route('explorer','youtube'),{cls:'originals-shelf',youtube:true,limit:10});
}
function collectionEntries(c) {
  return c.keys.map(key=>byKey.get(key)).filter(v=>v && !isLandscape(v));
}
function sectionCollections(view) {
  const heading=view==='page' ? intro('Les collections') : '<div class="section-head"><h2>Les collections</h2>'+
    (view==='home'?link(route('collections'),'Tout voir '+icon('next'))+railControls:'')+'</div>';
  return '<section class="shelf collections">'+heading+'<div class="collection-list">'+collections.map(c=>{
    const items=collectionEntries(c);
    if (!items.length) return '';
    return '<a class="collection-card" data-tone="'+c.tone+'" href="'+route('collection',c.id)+'">'+
      img(artwork(items[0].cover))+'<div><small>'+items.length+' vidéos</small><span>'+esc(c.title)+'</span></div></a>';
  }).join('')+'</div></section>';
}

function home() {
  const rows=[
    ['Story Time','Story Time'],['Les interviews jewbuzz','Interviews'],['Micro-trottoir','Micro-trottoir'],
    ['Chrono','Chrono'],['Les reportages Inside','Reportages'],['Resto jewbuzz','Resto'],['Business','Business'],['Humour','Humour']
  ];
  return '<div class="stream-home">'+featureCover()+resumeShelf()+
    shelf('Ça vient de sortir',latest().filter(v=>v.key!==spotlight[featureIndex].key),route('explorer','nouveautes'),{cls:'latest',limit:12})+
    topShelf()+originalsShelf()+sectionCollections('home')+
    rows.map(([title,format])=>shelf(title,portraits.filter(v=>inFormat(v,format)),route('explorer',format),{limit:12})).join('')+'</div>';
}
function magazineGrid() {
  return intro('News')+'<div class="journal-grid">'+data.articles.map(a=>link(articlePath(a),
    (a.cover?img(a.cover,''):'')+'<div><span class="byline">'+esc(dateLabel(a.date))+'</span><h2>'+esc(displayTitle(a))+'</h2></div>','journal-card')).join('')+'</div>';
}
function playSuggestion(v, label, note) {
  const film=seriesById.get(v.yt);
  const cover=film?'./assets/wide/'+v.yt+'.webp':v.cover || (v.yt ? 'https://i.ytimg.com/vi/'+v.yt+'/hqdefault.jpg':'');
  return link(route('video',v.key),(cover?img(artwork(cover)):'')+'<span><small>'+esc(film?.series || v.format)+'</small><strong>'+esc(label || film?.title || v.title)+'</strong>'+(note?'<span class="entry-note">'+esc(note)+'</span>':'')+'</span>'+icon('play'),film?'entry-item wide-entry':'entry-item');
}
function dossierPage(d) {
  let items=[];
  for (const entry of d.entries) {
    if (entry.video) {
      const v=byKey.get(entry.video);
      if (v) items.push(playSuggestion(v,entry.label,entry.note));
    } else {
      const a=articleById(entry.article);
      if (a) items.push(link(articlePath(a),'<time class="entry-date" datetime="'+esc(a.date)+'"><b>'+esc(a.date.slice(8,10))+'</b>'+esc(new Date(a.date+'T12:00:00Z').toLocaleDateString('fr-FR',{month:'short'}))+'</time><span><small>Article</small><strong>'+esc(entry.label)+'</strong><span class="entry-note">'+esc(entry.note || '')+'</span></span>'+icon('next'),'entry-item'));
    }
  }
  return link('#news',icon('back')+'News','return-link')+'<article class="dossier-page"><header class="dossier-banner tone-'+d.theme+'">'+img(d.coverKey?artwork(byKey.get(d.coverKey)?.cover):d.photo,d.alt)+'<div><span class="eyeline">'+esc(d.topic)+'</span><h1>'+esc(d.title)+'</h1><p>'+esc(d.deck)+'</p></div></header><h2 class="subhead">'+'Dans ce dossier'+'</h2><div class="entry-list">'+items.join('')+'</div></article>';
}
const articleRequests = new Map();
function readPage(id) {
  const a=articleById(id);
  if (!a) {
    if (!/^\d+$/.test(id)) return empty('Article introuvable.')+link('#news','Retour aux News','return-link');
    if (!articleRequests.has(id)) {
      articleRequests.set(id,'loading');
      fetchArticle(id).then(post=>{
        if (!post) throw new Error();
        if (!articleById(id)) data.articles.push(post);
        articleRequests.set(id,'ready');
      }).catch(()=>articleRequests.set(id,'unavailable')).finally(()=>{
        if (path()[0]==='article' && path()[1]===id) render({keepScroll:true});
      });
    }
    return link('#news',icon('back')+'News','return-link')+(articleRequests.get(id)==='unavailable'?empty('Cet article est indisponible dans l’app.')+external('https://jewbuzz.com/?p='+id,'Lire sur jewbuzz.com','return-link'):'<p role="status">Chargement de l’article…</p>');
  }
  const related=Object.entries(relatedArticles).filter(([,n])=>n===a.id).map(([k])=>byKey.get(k)).filter(Boolean);
  return link('#news',icon('back')+'News','return-link')+'<article class="reader"><header><span class="eyeline">News</span><h1>'+esc(a.title)+'</h1><p class="byline">'+esc(dateLabel(a.date))+'</p></header>'+
    (a.cover?'<figure>'+img(a.cover,'')+'</figure>':'')+'<div class="reader-body">'+(a.blocks||[]).map(([tag,body])=>{
      const el=tag==='h2'||tag==='h3'?'h2':'p';return '<'+el+'>'+esc(body)+'</'+el+'>';
    }).join('')+external(a.url,'Voir la publication originale '+icon('go'),'return-link')+
    (related.length?'<h2>À regarder aussi</h2>'+related.map(v=>playSuggestion(v)).join(''):'')+'</div></article>';
}
function queueFor(v) {
  const film=seriesById.get(v.yt);
  const same=videos.filter(other=>film?seriesById.get(other.yt)?.series===film.series:other.format===v.format);
  const position=same.findIndex(other=>other.key===v.key);
  const ordered=[...same.slice(position+1),...same.slice(0,position)];
  const theme=collections.find(c=>c.keys.includes(v.key));
  const others=theme?collectionEntries(theme):[];
  const all=[...new Map([...ordered,...others,...videos].filter(x=>x.key!==v.key).map(x=>[x.key,x])).values()];
  if (!v.yt || !continuousPlay) return all.slice(0,4);
  const next=all.find(x=>x.yt && !watchedInSession.has(x.key));
  return (next?[next,...all.filter(x=>x.key!==next.key)]:all).slice(0,4);
}
function relatedPanel(v) {
  const toggle=v.yt?'<label class="continuous"><input type="checkbox" data-continuous '+(continuousPlay?'checked':'')+'><span>Lecture en continu</span></label>':'';
  return '<section class="related-panel stream-queue"><div class="queue-heading"><h3>À suivre</h3>'+toggle+'</div><div class="queue-list">'+queueFor(v).map(next=>playSuggestion(next)).join('')+'</div></section>';
}
function grid(list, youtube=false) {
  if (!list.length) return empty('Aucun contenu dans cette sélection pour le moment.');
  const renderCard=youtube?widePoster:poster;
  return '<div class="results-grid'+(youtube?' wide-grid':'')+'">'+list.slice(0,shown).map(v=>renderCard(v)).join('')+'</div>'+
    (list.length>shown?'<button class="more" data-more>Afficher la suite · '+number.format(list.length-shown)+'</button>':'');
}
function videoPage(value='Tout') {
  if (value==='populaires') {
    return intro('Top 10 du moment')+'<p class="grid-count">Vidéos du catalogue classées par vues Instagram. Publications des 90 jours précédant le '+dateLabel(ranking.date)+'.</p>'+rankedCards(true);
  }
  const isRecent=value==='nouveautes',isOriginal=value==='youtube';
  const list=isOriginal?youtubeVideos():isRecent?latest():value==='Tout'?portraits:portraits.filter(v=>inFormat(v,value));
  const heading=intro(isOriginal?'Les formats YouTube':isRecent?'Ça vient de sortir':'Explorer');
  return '<div class="catalog-heading">'+heading+link('#collections','Collections '+icon('next'))+'</div>'+'<div class="filters" aria-label="Formats">'+
    ['Tout','youtube',...formats].map(f=>'<a class="chip" '+(value===f?'aria-current="true"':'')+' href="'+route('explorer',f)+'">'+esc(f==='youtube'?'Formats YouTube':f)+'</a>').join('')+'</div>'+
    '<p class="grid-count">'+number.format(list.length)+' vidéo'+(list.length===1?'':'s')+'</p>'+grid(list,isOriginal);
}
function formatGrid() {
  return '<h2 class="subhead">Les formats</h2><div class="format-grid">'+formats.map((f,i)=>link(route('explorer',f),icon(formatIcons[i])+'<span>'+esc(f)+'</span>','format-button')).join('')+'</div>';
}
function explore() {
  return intro(path()[1]==='recherche'?'Recherche':'Parcourir')+'<div class="search-box">'+icon('search')+'<input id="query" type="search" aria-label="Rechercher dans jewbuzz" placeholder="Une personnalité, un sujet…" autocomplete="off" value="'+esc(currentQuery)+'"><button aria-label="Effacer la recherche" data-clear '+(!currentQuery?'hidden':'')+'>'+icon('close')+'</button></div><div id="search-results"></div><div id="discover" '+(currentQuery?'hidden':'')+'>'+sectionCollections()+formatGrid()+originalsShelf()+pictureShelf('Les mèmes jewbuzz',socials(data.memes).map(p=>({...p,share:true})))+topShelf()+pictureShelf('Ils se sont mariés grâce à jewbuzz Love',data.love)+pictureShelf('jewbuzz Real Estate',socials(data.estate))+'</div>';
}
function row(title,meta,href,open=false) {
  const label='<span><strong>'+esc(title)+'</strong><small>'+esc(meta)+'</small></span>'+icon(open?'go':'next');
  return open?external(href,label,'result-row'):link(href,label,'result-row');
}
function updateSearch() {
  const q = currentQuery.trim(), out = document.querySelector('#search-results');
  if (!out) return;
  document.querySelector('#discover').hidden=!!q;
  document.querySelector('[data-clear]').hidden=!q;
  if (!q) {out.innerHTML='';return;}
  const results=[
    ...videos.filter(v=>matchesQuery({...v,aliases:[...(v.aliases||[]),seriesById.get(v.yt)?.series]},q)).map(v=>row(v.title,v.format,route('video',v.key))),
    ...data.events.filter(v=>matchesQuery(v,q)).map(v=>row(v.title,'Agenda · '+dateLabel(v.date),v.url,true)),
    ...data.articles.filter(v=>matchesQuery({...v,aliases:[displayTitle(v)]},q)).map(v=>row(displayTitle(v),'Article',articlePath(v))),
    ...collections.filter(c=>matchesQuery({...c,aliases:[...(c.aliases || []),c.text]},q)).map(c=>row(c.title,'Collection',route('collection',c.id))),
    ...dossiers.filter(d=>matchesQuery({...d,aliases:[d.deck,d.topic]},q)).map(d=>row(d.title,'News',route('dossier',d.id))),
    ...[...socials(data.memes).map(v=>({...v,format:'Mème'})),...socials(data.estate).map(v=>({...v,format:'Immobilier'}))].filter(v=>matchesQuery(v,q)).map(v=>row(v.title,v.format,v.url,true))
  ];
  out.innerHTML=results.length?'<p class="grid-count" role="status">'+results.length+' résultat'+(results.length>1?'s':'')+'</p><div class="list">'+results.slice(0,shown).join('')+'</div>'+(results.length>shown?'<button class="more" data-more>Afficher la suite</button>':''):empty('Aucun résultat pour « '+q+' ». Essaie un autre nom ou un autre sujet.');
}
function agenda(period='a-venir',city='Toutes les villes') {
  const today=localDate(new Date());
  const isPast=period==='passes';
  const eligible=data.events.filter(ev=>isPast?ev.date.slice(0,10)<today:ev.date.slice(0,10)>=today)
    .sort((a,b)=>isPast?b.date.localeCompare(a.date):a.date.localeCompare(b.date));
  const cities=[...new Set(eligible.map(v=>v.city).filter(Boolean))].sort();
  const activeCity=cities.includes(city)?city:'Toutes les villes';
  const events=eligible.filter(ev=>activeCity==='Toutes les villes'||ev.city===activeCity);
  return intro('Agenda')+'<div class="agenda-controls"><div class="filters">'+['a-venir','passes'].map((p,i)=>'<a class="chip" '+(period===p?'aria-current="true"':'')+' href="'+route('agenda',p)+'">'+['À venir','Passés'][i]+'</a>').join('')+'</div>'+
    (cities.length?'<label class="city-label"><span class="sr-only">Ville</span><select id="agenda-city">'+['Toutes les villes',...cities].map(c=>'<option '+(c===activeCity?'selected':'')+'>'+esc(c)+'</option>').join('')+'</select></label>':'')+'</div>'+
    (events.length?'<div class="list">'+events.map(ev=>{
      const day=new Date(ev.date.slice(0,10)+'T12:00:00Z');
      const guest = /Enrico Macias/i.test(ev.title)?'SZurBmWLTW8':/\bAmir\b/i.test(ev.title)?'8bz7T6Aqkc4':'';
      return '<article class="event-row"><div class="calendar-date"><span>'+esc(day.toLocaleDateString('fr-FR',{month:'short'}))+'</span><strong>'+day.getUTCDate()+'</strong></div><div class="event-info"><h2>'+esc(ev.title)+'</h2><p>'+esc(ev.dateLabel)+' · '+esc(ev.place)+'</p><div class="event-actions">'+external(ev.url,esc(ev.action)+' '+icon('go'),'text-button')+(!isPast?'<button class="text-button" data-ics="'+data.events.indexOf(ev)+'">Ajouter au calendrier</button>':'')+(guest?link(route('video','yt-'+guest),'Voir l’interview '+icon('play')):'')+'</div></div>'+(ev.cover?img(ev.cover,'','class="event-photo"'):'')+'</article>';
    }).join('')+'</div>':empty('Aucun événement annoncé pour cette sélection.'))+external('https://jewbuzz.com/agenda/','Voir l’agenda sur jewbuzz.com '+icon('go'),'return-link');
}
function plus(section) {
  if (section==='concours') return link('#plus',icon('back')+'Plus','return-link')+intro('Les concours')+'<div class="archive-card">'+img('./assets/contest.jpg','Concours iPhone avec Olami Levallois')+'<div><p>Concours terminé · 8 novembre 2026</p><h2>Un iPhone 18 Pro avec Olami Levallois</h2>'+external('https://www.instagram.com/p/DfPA7sZxJnZ/','Voir la publication '+icon('go'),'text-button')+'</div></div>'+external('https://www.instagram.com/jewbuzz/','Les dernières publications sur Instagram '+icon('go'),'return-link');
  const links=[['jewbuzz Love','https://jewbuzz.com/love/'],['jewbuzz Shop','https://jewbuzz.shop/'],['jewbuzz Real Estate','https://jewbuzz.com/immo/'],['jewbuzz Impact','https://jewbuzz.com/impact/'],['jewbuzz Comedy Club','https://jewbuzz.com/evenements/'],['Contact','https://jewbuzz.com/contact/']];
  return intro('Plus')+'<div class="hub-grid">'+links.map(([name,url])=>external(url,'<span>'+esc(name)+'</span>'+icon('go'),'hub-card')).join('')+
    link(route('plus','concours'),'<span>Concours</span>'+icon('next'),'hub-card')+'</div>'+
    '<button data-install class="more">Ajouter l’app à l’écran d’accueil</button><p class="install-help" id="install-help" hidden>Sur iPhone, ouvre le menu Partager de Safari, puis « Sur l’écran d’accueil ». Sur Android, ouvre le menu du navigateur et choisis « Installer l’application » ou « Ajouter à l’écran d’accueil ».</p>';
}
function calendarFile(event) {
  const clean = s => String(s || '').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
  const stamp = d => d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
  const start = event.date.includes('T') ? 'DTSTART:'+stamp(new Date(event.date)) : 'DTSTART;VALUE=DATE:'+event.date.slice(0,10).replace(/-/g,'');
  const body=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//jewbuzz//Agenda//FR','BEGIN:VEVENT','UID:'+encodeURIComponent(event.date+'-'+event.title)+'@jewbuzz.com','DTSTAMP:'+stamp(new Date()),start,'SUMMARY:'+clean(event.title),'LOCATION:'+clean(event.place),'URL:'+event.url,'END:VEVENT','END:VCALENDAR',''].join('\r\n');
  const url=URL.createObjectURL(new Blob([body],{type:'text/calendar;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='jewbuzz-'+event.date.slice(0,10)+'.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function openVideo(v) {
  if (!v) return;
  detachPlayer();
  if (!dialog.open) { lastFocus=document.activeElement;watchedInSession.clear(); }
  watchedInSession.add(v.key);
  const title=v.yt==='uNe2JYnPclM'?'Lior Raz':v.title;
  const at=v.yt?resumeAt(v.key):0;
  const src=v.yt?'https://www.youtube-nocookie.com/embed/'+encodeURIComponent(v.yt)+'?playsinline=1&autoplay=1&enablejsapi=1&origin='+encodeURIComponent(location.origin)+(at?'&start='+at:''):
    'https://www.instagram.com/reel/'+encodeURIComponent(v.ig)+'/embed/';
  const iframe='<iframe title="'+esc(title)+'" src="'+esc(src)+'" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';
  dialog.innerHTML='<div class="dialog-head"><div><p>'+esc(seriesById.get(v.yt)?.series || v.format)+'</p><h2 id="video-title">'+esc(title)+'</h2></div><button class="icon-button" data-dismiss aria-label="Fermer la vidéo">'+icon('close')+'</button></div><div class="player-frame '+(v.yt?'':'instagram-frame')+'">'+iframe+'</div><div class="dialog-actions">'+external(mediaUrl(v),'Ouvrir sur '+(v.yt?'YouTube':'Instagram')+' '+icon('go'),'action secondary')+'<button class="action" data-share>'+icon('share')+'Partager</button></div>'+relatedPanel(v);
  if (v.yt) trackPlayer(dialog.querySelector('iframe'),v.key,()=>{
    if (!continuousPlay || !dialog.open) return;
    const next=queueFor(v)[0];
    if (next?.yt && !watchedInSession.has(next.key)) switchVideo(next);
  },()=>{
    if (dialog.querySelector('.playback-error')) return;
    const status=document.createElement('p');
    status.className='playback-error';status.setAttribute('role','status');
    status.textContent='La lecture intégrée est indisponible pour cette vidéo.';
    dialog.querySelector('.dialog-actions').before(status);
  });
  dialog.setAttribute('aria-labelledby','video-title');
  if (!dialog.open) dialog.showModal();
  document.body.classList.add('modal-open');
  document.title=title+' · jewbuzz';
}
function switchVideo(v) {
  history.replaceState(null,'',route('video',v.key));
  openVideo(v);
  dialog.scrollTop=0;
  dialog.querySelector('[data-dismiss]')?.focus({preventScroll:true});
}
function dismiss() {
  if (previousHref && !previousHref.startsWith('#video/')) history.back();
  else location.replace(route('accueil'));
}
function closeVideo() {
  if (!dialog.open) return;
  detachPlayer();dialog.close(); dialog.innerHTML=''; document.body.classList.remove('modal-open');
  if (lastFocus?.isConnected) lastFocus.focus({preventScroll:true});
}
function navigation(tab) {
  const more=document.querySelector('.header-tools a[href="#plus"]');
  if (tab==='plus') more.setAttribute('aria-current','page'); else more.removeAttribute('aria-current');
  for (const nav of document.querySelectorAll('.desktop-nav,.mobile-nav')) {
    if (!nav.children.length) nav.innerHTML=Object.entries(tabs).map(([id,label])=>link(route(id),icon(id)+'<span>'+label+'</span>','nav-item')).join('');
    for (const a of nav.children) {
      if (a.hash===route(tab)) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    }
  }
}
function render(options={}) {
  let [page,detail,extra]=path();
  if (page==='videos') {
    page='explorer';
    history.replaceState(null,'',route(page,...path().slice(1)));
  }
  if (unmountZapping) { unmountZapping(); unmountZapping=null; }
  if (page==='playlist' || (page==='dossier' && detail!=='orlinski') || (page==='collection' && !collections.some(c=>c.id===detail))) {
    history.replaceState(null,'','#explorer');page='explorer';detail='';
  }
  if (page==='video' && byKey.has(detail)) {
    if (!currentBase) {main.innerHTML=home();navigation('accueil');currentBase='accueil';}
    openVideo(byKey.get(detail));return;
  }
  closeVideo();
  const base=tabs[page]?page:page==='dossier'&&detail==='orlinski'?'news':['collections','collection','dossier'].includes(page)?'explorer':['journal','article'].includes(page)?'news':page==='plus'?'plus':'accueil';
  const keepScroll=options.keepScroll || false;
  const oldY=window.scrollY;
  const queryFocus=document.activeElement?.id==='query';
  const queryCaret=queryFocus?document.activeElement.selectionStart:null;
  navigation(base);
  if (!keepScroll) shown=displayLimit;
  if (page==='collections') main.innerHTML=sectionCollections('page');
  else if (page==='collection') {
    const c=collections.find(c=>c.id===detail);
    main.innerHTML=c?link('#collections',icon('back')+'Collections','return-link')+intro(c.title)+'<p class="collection-intro">'+esc(c.text)+'</p>'+grid(collectionEntries(c)):explore();
  } else if (page==='dossier') {
    const d=dossiers.find(item=>item.id===detail);main.innerHTML=d?dossierPage(d):explore();
  } else if (page==='article') main.innerHTML=readPage(detail || '');
  else if (page==='news' || page==='journal') main.innerHTML=magazineGrid();
  else if (page==='explorer' && !['recherche','rubriques'].includes(detail)) main.innerHTML=videoPage(detail);
  else if (page==='agenda') main.innerHTML=agenda(detail,extra);
  else if (page==='plus') main.innerHTML=plus(detail);
  else if (page==='zapping') {
    main.innerHTML='<section id="zapping"></section>';
    unmountZapping=mountZapping(main.firstElementChild,byKey,icon);
  } else if (page==='explorer') {
    currentQuery=detail==='recherche'?extra || '':'';
    main.innerHTML=explore(); updateSearch();
    if (detail==='recherche' && (!keepScroll || queryFocus)) {
      const field=document.querySelector('#query');field.focus({preventScroll:true});
      if (keepScroll && queryCaret!=null) field.setSelectionRange(queryCaret,queryCaret);
    }
  } else main.innerHTML=home();
  currentBase=base;
  document.title=((page==='accueil' ? tabs.accueil : main.querySelector('h1')?.textContent) || tabs[base])+' · jewbuzz';
  if (!keepScroll) window.scrollTo(0,options.restore || 0);
  else if (window.scrollY!==oldY) window.scrollTo(0,oldY);
}
async function shareVideo() {
  const video=byKey.get(path()[1]); if (!video) return;
  const url=new URL(route('video',video.key),location.href).href;
  try {
    if (navigator.share) await navigator.share({title:video.title,url});
    else if (navigator.clipboard) {await navigator.clipboard.writeText(url);showFeedback('Lien copié');}
    else throw new Error();
  } catch (err) {
    if (err.name==='AbortError') return;
    if (!dialog.querySelector('.share-field')) {
      const field=document.createElement('input');field.className='share-field';field.readOnly=true;field.value=url;field.setAttribute('aria-label','Lien à copier');dialog.append(field);field.select();
    }
  }
}
document.addEventListener('input',e=>{
  if (e.target.id!=='query') return;
  currentQuery=e.target.value;shown=displayLimit;
  history.replaceState(null,'',currentQuery?route('explorer','recherche',currentQuery):route('explorer','recherche'));
  updateSearch();
});
document.addEventListener('change',e=>{
  if (e.target.matches('[data-continuous]')) {
    continuousPlay=e.target.checked;
    try { localStorage.setItem('jewbuzz.video.continuous',String(continuousPlay)); } catch {}
    const video=byKey.get(path()[1]);
    if (video) {
      dialog.querySelector('.stream-queue').outerHTML=relatedPanel(video);
      dialog.querySelector('[data-continuous]')?.focus({preventScroll:true});
    }
  }
  if (e.target.id==='agenda-city') location.hash=route('agenda',path()[1] || 'a-venir',e.target.value);
});
function selectFeature(index,focusControl=false) {
  if (index===featureIndex) return;
  featureIndex=index;
  document.querySelector('.stream-feature').outerHTML=featureCover();
  const recent=document.querySelector('.stream-home .latest');
  if (recent) recent.outerHTML=shelf('Ça vient de sortir',latest().filter(v=>v.key!==spotlight[index].key),route('explorer','nouveautes'),{cls:'latest',limit:12});
  if (focusControl) document.querySelector('[data-pick="'+index+'"]').focus({preventScroll:true});
}
let gesture;
main.addEventListener('pointerdown',event=>{
  if (event.pointerType==='touch' && event.target.closest('.feature-stage') && !event.target.closest('a')) gesture={id:event.pointerId,x:event.clientX,y:event.clientY};
});
main.addEventListener('pointercancel',()=>{gesture=null;});
main.addEventListener('pointerup',event=>{
  if (!gesture || event.pointerId!==gesture.id) return;
  const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
  gesture=null;
  if (Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.5 && main.querySelector('.stream-feature')) {
    selectFeature((featureIndex+(dx<0?1:-1)+spotlight.length)%spotlight.length);
  }
});
document.addEventListener('click',async e=>{
  const picked=e.target.closest('[data-pick]');
  if (picked) { selectFeature(Number(picked.dataset.pick),true);return; }
  const railButton=e.target.closest('[data-slide]');
  if (railButton) {
    const rail=railButton.closest('.shelf').querySelector('.rail,.collection-list');
    rail.scrollBy({left:Number(railButton.dataset.slide)*rail.clientWidth*.85,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});return;
  }
  const suggestion=e.target.closest('#player a[href^="#video/"]');
  if (suggestion && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    const v=byKey.get(suggestion.hash.slice('#video/'.length));
    if (v) switchVideo(v);
    return;
  }
  const action=e.target.closest('button');
  if (!action) return;
  if (action.hasAttribute('data-dismiss')) dismiss();
  else if (action.hasAttribute('data-more')) {
    shown+=displayLimit;
    if (document.querySelector('#search-results')) updateSearch();else render({keepScroll:true});
  } else if (action.hasAttribute('data-clear')) {
    const q=document.querySelector('#query');q.value='';q.dispatchEvent(new Event('input',{bubbles:true}));q.focus();
  } else if (action.hasAttribute('data-ics')) {
    const item=data.events[Number(action.dataset.ics)];if (item) calendarFile(item);
  } else if (action.hasAttribute('data-share')) await shareVideo();
  else if (action.hasAttribute('data-install')) {
    if (deferredInstall) {await deferredInstall.prompt();deferredInstall=null;}
    else document.querySelector('#install-help').hidden=false;
  }
});
document.addEventListener('error',e=>{
  const el=e.target;
  if (el.tagName!=='IMG' || !el.matches('.poster-card .episode-art')) return;
  if (el.dataset.origin && el.src!==new URL(el.dataset.origin,location.href).href) {
    el.src=el.dataset.origin;
    delete el.dataset.origin;
    return;
  }
  if (el.dataset.yt && !el.src.endsWith('/hqdefault.jpg')) {el.src='https://i.ytimg.com/vi/'+el.dataset.yt+'/hqdefault.jpg';el.parentElement.classList.add('fallback-photo');}
  else {el.hidden=true;el.parentElement.classList.add('no-image');}
},true);
dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
dialog.addEventListener('click',e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dismiss();}});
window.addEventListener('hashchange',e=>{
  if (!data) return;
  const old=new URL(e.oldURL).hash || '#accueil';
  previousHref=old;scrollPositions.set(old,window.scrollY);
  if (old.startsWith('#video/') && path()[0]!=='video') {
    const target=location.hash || '#accueil';const restore=scrollPositions.get(target)||0;
    render({restore});
    const card=Array.from(main.querySelectorAll('a[href]')).find(el=>el.hash===old);
    card?.focus({preventScroll:true});
  } else render();
});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;});
async function start() {
  const opening=new URL(location.href);
  if (['ecran-1','zapping-1'].includes(opening.searchParams.get('version'))) {
    opening.searchParams.set('version','grilles-1');
    if (opening.hash==='#explorer') opening.hash='zapping';
    history.replaceState(null,'',opening);
  }
  const res=await fetch('./catalog.json?v=grilles-1');
  if (!res.ok) throw new Error('Catalogue indisponible');
  const seed=await res.json();
  setData(seed);render();
  const updated=await refresh(seed);
  const before=editionSignature();
  for (const a of data.articles) if (!updated.articles.some(b=>b.id===a.id)) updated.articles.push(a);
  setData(updated);
  if (!dialog.open && (!before || before!==editionSignature())) render({keepScroll:true});
}
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
start().catch(()=>{main.innerHTML=empty('Le catalogue n’a pas pu être chargé.')+link(location.pathname,'Réessayer','action')+external('https://jewbuzz.com/','Ouvrir jewbuzz.com','return-link');});
