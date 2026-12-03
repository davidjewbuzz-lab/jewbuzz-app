const clips = [
  ['uNe2JYnPclM', 'Interview', 'Lior Raz', 'Voir l’interview'],
  ['hYitWhOR3ts', 'Resto jewbuzz', 'Chez Yska, à Charenton', 'Voir le reportage'],
  ['sLjS-RqCjuM', 'Story Time', 'Eva raconte la Star Academy', 'Voir le témoignage'],
  ['vv1mpwwHql0', 'Micro-trottoir', 'Tu reconnais ces lieux en Israël ?', 'Voir le micro-trottoir'],
  ['opYMnONWzV0', 'Interview', 'Gad Elmaleh', 'Voir l’interview'],
  ['TseNqmMnZTM', 'Inside', 'Dans les coulisses du concert d’Omer Adam', 'Voir le reportage'],
  ['AnZtZ3B1j3w', 'Story Time', 'Norbert, le roi de la darbouka', 'Voir le témoignage'],
  ['IlEinh-JXg4', 'Micro-trottoir', 'Questions pour un rabbin', 'Voir le micro-trottoir']
];

let lastClip = '';
let lastTime = 0;
let muted = true;

export function mountZapping(host, catalogue, icon) {
  const items = clips.filter(([id]) => catalogue.has('yt-' + id));
  if (!items.length) {
    host.textContent = 'Aucun extrait disponible pour le moment.';
    return () => {};
  }

  document.documentElement.classList.add('zapping-open');
  const theme = document.querySelector('meta[name="theme-color"]');
  const oldColor = theme.content;
  theme.content = '#090a0d';
  host.innerHTML = '<header class="zap-heading"><a class="zap-tool zap-home" href="#accueil" aria-label="Retour à l’accueil">'+icon('back')+'</a>'+
    '<h1>Le zapping</h1><a class="zap-browse" href="#explorer/rubriques">Parcourir '+icon('next')+'</a>'+
    '<button type="button" class="zap-tool" data-expand aria-label="Passer en plein écran" hidden>'+icon('expand')+'</button></header>'+
    '<div class="zap-deck"><div class="zap-feed" tabindex="0" role="region" aria-label="Extraits vidéo. Balayer verticalement ou utiliser les flèches.">'+
    items.map(([id,format,title,label]) => {
      const still = './assets/zapping/'+id+'.webp';
      return '<article class="zap-slide" aria-label="'+title+'"><div class="zap-screen">'+
        '<img class="zap-backdrop" alt="" src="'+still+'" loading="lazy"><img class="zap-poster" src="'+still+'" alt="" loading="lazy">'+
        '<div class="zap-switches"><button type="button" class="zap-tool" data-play aria-label="Lire l’extrait">'+icon('play')+'</button>'+
        '<button type="button" class="zap-tool" data-sound aria-label="Activer le son">'+icon('muted')+'</button></div>'+
        '<p class="zap-error" role="status" hidden></p>'+
        '<div class="zap-progress" aria-hidden="true"><i></i></div></div>'+
        '<div class="zap-caption"><p>'+format+'</p><h2>'+title+'</h2><a class="zap-full" href="#video/yt-'+id+'">'+icon('play')+label+'</a></div></article>';
    }).join('')+'</div><div class="zap-nav" role="group" aria-label="Changer d’extrait">'+
    '<button type="button" class="zap-step" data-step="-1" aria-label="Extrait précédent">'+icon('up')+'</button>'+
    '<span class="zap-count" aria-live="polite" aria-atomic="true"></span>'+
    '<button type="button" class="zap-step" data-step="1" aria-label="Extrait suivant">'+icon('down')+'</button></div></div>';

  const feed = host.querySelector('.zap-feed');
  const slides = Array.from(feed.children);
  const count = host.querySelector('.zap-count');
  const [previous, next] = host.querySelectorAll('.zap-step');
  const controller = new AbortController();
  const options = {signal: controller.signal};
  const expand = host.querySelector('[data-expand]');
  expand.hidden = !(document.fullscreenEnabled && host.requestFullscreen) || matchMedia('(display-mode: standalone)').matches;
  document.addEventListener('fullscreenchange', () => {
    const full = document.fullscreenElement === host;
    expand.innerHTML = icon(full ? 'shrink' : 'expand');
    expand.setAttribute('aria-label',full ? 'Quitter le plein écran du navigateur' : 'Passer en plein écran');
  },options);
  let active = -1;
  let video = null;
  let frame = 0;
  let resumeWhenVisible = false;
  let retry = false;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function updateButtons() {
    if (!video) return;
    const slide = slides[active];
    const play = slide.querySelector('[data-play]');
    const sound = slide.querySelector('[data-sound]');
    const stopped = video.paused || video.ended;
    play.setAttribute('aria-label', retry ? 'Réessayer la lecture' : stopped ? 'Lire l’extrait' : 'Mettre en pause');
    play.innerHTML = icon(stopped ? 'play' : 'pause');
    sound.setAttribute('aria-label', muted ? 'Activer le son' : 'Couper le son');
    sound.innerHTML = icon(muted ? 'muted' : 'sound');
  }
  function playClip() {
    if (!video || document.hidden) return;
    const player = video;
    player.play().catch(() => { if (video === player) updateButtons(); });
  }
  function stopClip() {
    if (!video) return;
    const old = video;
    video = null;
    old.pause();
    old.removeAttribute('src');
    old.load();
    old.remove();
  }
  function go(index) {
    if (index < 0 || index >= items.length) return;
    feed.scrollTo({top: slides[index].offsetTop, behavior: 'instant'});
    select(index);
  }
  function select(index, startAt = 0) {
    if (active === index) return;
    const focusInside = feed.contains(document.activeElement);
    stopClip();
    active = index;
    slides.forEach((s,i) => { s.inert = i !== index; });
    if (focusInside) feed.focus({preventScroll:true});
    const slide = slides[index];
    const [id,,title] = items[index];
    lastClip = id;
    lastTime = 0;
    previous.disabled = !index;
    next.disabled = index === items.length-1;
    count.textContent = (index+1)+' / '+items.length;
    const screen = slide.querySelector('.zap-screen');
    const progress = screen.querySelector('.zap-progress i');
    const error = screen.querySelector('.zap-error');
    error.hidden = true;
    retry = false;
    progress.style.transform = 'scaleX(0)';
    const player = document.createElement('video');
    player.playsInline = true;
    player.muted = muted;
    player.preload = 'auto';
    player.poster = './assets/zapping/'+id+'.webp';
    player.setAttribute('aria-label','Extrait vidéo · '+title);
    video = player;
    const current = callback => () => { if (video === player) callback(); };
    player.addEventListener('loadedmetadata',current(() => {
      if (startAt > 0 && startAt < player.duration-.3) player.currentTime = startAt;
    }),{once:true});
    player.addEventListener('playing',current(() => { retry = false; error.hidden = true; updateButtons(); }));
    player.addEventListener('pause',current(updateButtons));
    player.addEventListener('timeupdate',current(() => {
      if (player.duration > 0) progress.style.transform = 'scaleX('+Math.min(1,player.currentTime/player.duration)+')';
    }));
    player.addEventListener('ended',current(() => {
      if (index+1 < items.length) go(index+1);
      else updateButtons();
    }));
    player.addEventListener('error',current(() => {
      retry = true; error.textContent = 'Extrait indisponible. Tu peux ouvrir l’épisode complet.'; error.hidden = false; updateButtons();
    }));
    screen.insertBefore(player,screen.querySelector('.zap-switches'));
    player.src = './assets/zapping/'+id+'.mp4';
    updateButtons();
    if (!reducedMotion.matches) playClip();
  }
  function togglePlay() {
    if (!video) return;
    if (retry) { video.load(); retry = false; }
    if (video.paused || video.ended) {
      if (video.ended) video.currentTime = 0;
      playClip();
    } else video.pause();
  }
  host.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button === expand) {
      try {
        if (document.fullscreenElement === host) await document.exitFullscreen();
        else await host.requestFullscreen();
      } catch { expand.hidden = true; }
    } else if (button.hasAttribute('data-step')) go(active+Number(button.dataset.step));
    else if (button.hasAttribute('data-play')) togglePlay();
    else if (button.hasAttribute('data-sound') && video) {
      muted = !muted; video.muted = muted; updateButtons();
      if (!muted && video.paused) playClip();
    }
  },options);
  let touch = null;
  feed.addEventListener('pointerdown',event => {
    if (event.button !== 0) return;
    if (!event.isPrimary) { touch = null; return; }
    if (event.target.closest('button,a')) return;
    touch = {id:event.pointerId, x:event.clientX, y:event.clientY, onVideo:!!event.target.closest('.zap-screen')};
    if (event.pointerType === 'touch') feed.setPointerCapture(event.pointerId);
  },options);
  feed.addEventListener('pointerup',event => {
    if (event.pointerId !== touch?.id) return;
    const dx = event.clientX-touch.x, dy = event.clientY-touch.y;
    const onVideo = touch.onVideo;
    touch = null;
    if (event.pointerType === 'touch' && Math.abs(dy) >= 42 && Math.abs(dy) > Math.abs(dx)) go(active+(dy < 0 ? 1 : -1));
    else if (onVideo && Math.max(Math.abs(dx),Math.abs(dy)) < 8) togglePlay();
  },options);
  feed.addEventListener('pointercancel',() => { touch = null; },options);
  feed.addEventListener('scroll',() => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      select(Math.max(0,Math.min(items.length-1,Math.round(feed.scrollTop/feed.clientHeight))));
    });
  },{...options,passive:true});
  host.addEventListener('keydown',event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const step = {ArrowUp:-1, PageUp:-1, ArrowDown:1, PageDown:1}[event.key];
    if (step) { event.preventDefault(); go(active+step); }
    else if (event.code === 'Space' && event.target === feed) { event.preventDefault(); togglePlay(); }
  },options);
  function suspend() {
    if (video && !video.paused) { resumeWhenVisible = true; video.pause(); }
  }
  function resume() {
    if (resumeWhenVisible && !document.hidden) { resumeWhenVisible = false; playClip(); }
  }
  document.addEventListener('visibilitychange',() => { if (document.hidden) suspend(); else resume(); },options);
  window.addEventListener('pagehide',suspend,options);
  window.addEventListener('pageshow',resume,options);
  const first = Math.max(0,items.findIndex(([id]) => id === lastClip));
  const saved = lastTime;
  feed.scrollTop = slides[first].offsetTop;
  select(first,saved);
  const resize = new ResizeObserver(() => {
    if (active >= 0) feed.scrollTop = slides[active].offsetTop;
  });
  resize.observe(feed);
  return () => {
    lastTime = video && !video.ended ? video.currentTime : 0;
    if (document.fullscreenElement === host) document.exitFullscreen().catch(() => {});
    document.documentElement.classList.remove('zapping-open');
    theme.content = oldColor;
    controller.abort(); cancelAnimationFrame(frame); resize.disconnect(); stopClip();
  };
}
