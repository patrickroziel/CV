// Frozen reader bridge. Keep the original React tree, CSS and native links.
// No content-visibility, detached images, placeholders or scroll polling.
export function mobileFeed(){
  const hubs=/^\/(?:fr\/)?(?:notes|scope|lights|work)$/;
  // Do not cancel native link activation. Catch before React and Next.
  window.addEventListener("click",event=>{
    const a=event.target.closest?.("a[href]");
    if(!a||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey||
       a.origin!==location.origin||a.target||a.hasAttribute("download"))return;
    if(hubs.test(a.pathname)&&location.pathname!==a.pathname)event.stopImmediatePropagation();
  },true);
  if(!/\/(notes|scope)$/.test(location.pathname)||!window.IntersectionObserver)return;
  const start=()=>{
    const root=document.querySelector(".notes-feed-layout,.scope-feed-layout");
    if(!root)return;
    const mobile=matchMedia("(max-width: 1024px) and (hover: none)");
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const cards=new Set();
    const tracks=new Map();
    const io=new IntersectionObserver(rows=>{
      for(const row of rows)if(cards.has(row.target))
        row.target.toggleAttribute("data-distant",!row.isIntersecting);
    },{rootMargin:"800px 0px"});
    // Keep the speed, loop, focus, buttons and pause behaviour. Animate a
    // clipped layout offset instead of promoting a 20,000px-wide texture.
    const addTrack=t=>{
      if(tracks.has(t)||!t.animate||reduced.matches)return;
      const duration=parseFloat(t.style.animationDuration)*1000;
      if(!(duration>0))return;
      const viewport=t.parentElement;
      const run=()=>{
        const width=t.offsetWidth;
        if(!width)return;
        const old=tracks.get(t)?.animation;
        const time=old?.currentTime||0;
        old?.cancel();
        const animation=t.animate([{left:"0px"},{left:-width/2+"px"}],{duration,iterations:Infinity});
        animation.currentTime=time;
        tracks.get(t).animation=animation;
        pause();
      };
      const pause=()=>{
        const a=tracks.get(t)?.animation;
        if(!a)return;
        if(document.hidden||t.closest(".air-tag-ticker")?.matches(":hover,:focus-within"))a.pause();
        else if(a.playState==="paused")a.play();
      };
      const bar=t.closest(".air-tag-ticker");
      const events=["focusin","focusout","mouseenter","mouseleave"];
      const onEvent=()=>queueMicrotask(pause);
      const resize=new ResizeObserver(run);
      tracks.set(t,{stop(){
        resize.disconnect();
        events.forEach(e=>bar.removeEventListener(e,onEvent));
        document.removeEventListener("visibilitychange",pause);
        tracks.get(t).animation?.cancel();
        t.removeAttribute("data-clipped");
        viewport.removeAttribute("data-ticker-window");
      }});
      t.setAttribute("data-clipped","");
      viewport.setAttribute("data-ticker-window","");
      events.forEach(e=>bar.addEventListener(e,onEvent));
      document.addEventListener("visibilitychange",pause);
      resize.observe(t);
    };
    const sync=()=>{
      for(const n of cards)if(!mobile.matches||!root.contains(n)){
        io.unobserve(n);cards.delete(n);n.removeAttribute("data-distant");
      }
      for(const [t,h] of tracks)if(!mobile.matches||reduced.matches||!root.contains(t)){
        h.stop();tracks.delete(t);
      }
      if(!mobile.matches)return;
      for(const n of root.querySelectorAll("article"))if(!cards.has(n)){
        cards.add(n);io.observe(n);
      }
      root.querySelectorAll(".air-tag-ticker .air-tag-track").forEach(addTrack);
    };
    const changes=new MutationObserver(rows=>{
      if(rows.some(m=>[...m.addedNodes,...m.removedNodes].some(n=>n.nodeType===1&&
        (n.matches("article,.air-tag-track")||n.querySelector("article,.air-tag-track")))))sync();
    });
    changes.observe(root,{childList:true,subtree:true});
    mobile.addEventListener("change",sync);
    reduced.addEventListener("change",sync);
    sync();
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});
  else start();
}
export const style=`<style>
@media(max-width:1024px) and (hover:none){
 html body main article[data-distant],html body main article[data-distant] *{
   -webkit-backdrop-filter:none!important;backdrop-filter:none!important;
   transition:none!important;animation-play-state:paused!important;will-change:auto!important
 }
 html body main article:not([data-distant]) .glass-card{transition-property:border-color,box-shadow,background-color!important}
 .air-tag-track[data-clipped]{animation:none!important;position:relative;transform:none!important}
 .air-tag-ticker [data-ticker-window]{overflow:clip;contain:paint}
}
</style>`;
