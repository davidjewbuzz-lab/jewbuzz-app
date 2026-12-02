const key = 'jewbuzz.video.resume.v1';
let memory = {};
let api;
let active;
try {
  const saved = JSON.parse(localStorage.getItem(key) || '{}');
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) memory = saved;
} catch { /* Playback is also available without local storage. */ }

function save() {
  try { localStorage.setItem(key,JSON.stringify(memory)); } catch {}
}
export function unfinished() {
  return Object.entries(memory).filter(([id,p])=>/^yt-[\w-]{11}$/.test(id) && Number.isFinite(p?.at) && p.at>=5 && p.length>p.at)
    .sort((a,b)=>b[1].updated-a[1].updated).slice(0,12);
}
export function resumeAt(id) {
  return unfinished().find(([video])=>video===id)?.[1]?.at || 0;
}
function youtubeAPI() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (api) return api;
  api=new Promise((resolve,reject)=>{
    const existing=window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady=()=>{existing?.();resolve(window.YT);};
    const tag=document.createElement('script');
    tag.src='https://www.youtube.com/iframe_api';
    tag.onerror=()=>{api=null;tag.remove();reject(new Error('Lecteur indisponible'));};
    document.head.append(tag);
  });
  return api;
}
function remember(session) {
  if (!session?.played || session.finished) return;
  const at=Math.floor(session.player?.getCurrentTime?.() || 0);
  const length=Math.floor(session.player?.getDuration?.() || 0);
  if (!length || at<5) return;
  if (at>=length-3) delete memory[session.id];
  else memory[session.id]={at,length,updated:Date.now()};
  memory=Object.fromEntries(unfinished());
  save();
}
export function detachPlayer() {
  if (!active) return;
  const session=active;
  active=null;
  clearInterval(session.interval);
  remember(session);
  session.player?.destroy?.();
}
export async function trackPlayer(frame,id,onEnded,onError) {
  const session={id,frame,played:false,finished:false};
  active=session;
  try {
    const yt=await youtubeAPI();
    if (active!==session || !frame.isConnected) return;
    function stateChanged(event) {
      if (active!==session) return;
      session.player=event.target;
      clearInterval(session.interval);
      if (event.data===yt.PlayerState.PLAYING) {
        session.played=true;
        session.finished=false;
        session.interval=setInterval(()=>remember(session),4000);
      } else if (event.data===yt.PlayerState.ENDED) {
        session.finished=true;
        delete memory[id];
        save();
        onEnded();
      } else if (event.data===yt.PlayerState.PAUSED) remember(session);
    }
    session.player=new yt.Player(frame,{events:{
      onReady(event) {
        const state=event.target.getPlayerState();
        if (state===yt.PlayerState.PLAYING) stateChanged({target:event.target,data:state});
      },
      onStateChange:stateChanged,
      onError() { if (active===session) onError(); }
    }});
  } catch { /* Native iframe controls remain available. */ }
}
window.addEventListener('pagehide',()=>remember(active));
document.addEventListener('visibilitychange',()=>{if(document.hidden) remember(active);});
