'use strict';
const $=i=>document.getElementById(i),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const ALL=CATS.flatMap(([t,k,l,c])=>l.map(([id,name,line,yt])=>({id,name,line,yt,cat:c}))),BY=Object.fromEntries(ALL.map(v=>[v.id,v]));
const PLAY='<svg viewBox="0 0 24 24"><path class="f" d="M7 4.500v15l12.500-7.500z"/></svg>';
const latin=s=>s.replace(/[A-Za-z0-9][\w'%-]*( [\w'-]+)*/g,'<bdi>$&</bdi>');
const wa=t=>`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(t)}`;
let openAt=()=>{};
{
/* المعرض: كل الأقسام ورا بعض */
const FIRST=6,LISTS=Object.fromEntries(CATS.map(c=>[c[1],c[2].map(v=>BY[v[0]])]));
const card=(v,i)=>`<button class="card" data-id="${v.id}" aria-label="شغّل فيديو ${v.name}"${i<FIRST?'':' hidden'}><span class="pic"><img src="${V}${v.id}.jpg" alt="" loading="lazy" width="720" height="1280"><i>${PLAY}</i></span><b>${latin(v.name)}</b><span class="line">${latin(v.line)}</span></button>`;
$('tabs').innerHTML=CATS.map(([t,k,l])=>`<a href="#${k}">${t}<small>${l.length}</small></a>`).join('');
$('grid').innerHTML=CATS.map(([t,k,l,c,note])=>{const n=LISTS[k].length;
  return `<section class="cat" id="${k}" aria-labelledby="h-${k}"><div class="head"><div><h3 id="h-${k}">${t}</h3><p>${latin(note)}</p></div>${n>FIRST?`<button class="more" id="more-${k}" aria-expanded="false">شوف الـ${n} كلهم</button>`:''}</div><div class="row">${LISTS[k].map(card).join('')}${n<FIRST?`<a class="you" target="_blank" rel="noopener" href="${wa('أهلًا Z Online Media، عايز فيديو شرح')}"><b>عندك فكرة محتاجة شرح؟</b><span>ابعتهالنا على واتساب ونحوّلها لفيديو.</span></a>`:''}</div></section>`}).join('');
$('grid').onclick=e=>{const c=e.target.closest('.card'),m=e.target.closest('.more');
  if(c)openAt(c.dataset.id,LISTS[c.closest('.cat').id]);
  if(m){const s=m.closest('.cat'),open=m.getAttribute('aria-expanded')=='false';m.setAttribute('aria-expanded',open);
    [...s.querySelectorAll('.card')].forEach((x,i)=>x.hidden=!open&&i>=FIRST);m.textContent=open?'اعرض أقل':`شوف الـ${LISTS[s.id].length} كلهم`;if(!open)m.scrollIntoView({block:'center',behavior:'instant'})}};
if(matchMedia('(hover:hover)').matches&&!calm){ // معاينة صامتة لما الماوس يقف على الكارت
  let hot=null;const off=()=>{hot?.querySelector('video')?.remove();hot=null};
  $('grid').addEventListener('pointerover',e=>{const c=e.target.closest('.card');if(c==hot)return;off();if(!c)return;hot=c;if(BY[c.dataset.id].yt)return;
    const v=Object.assign(document.createElement('video'),{muted:true,loop:true,playsInline:true,src:`${CLIPS}${c.dataset.id}.mp4`});v.style.opacity=0;v.onplaying=()=>v.style.opacity=1;c.querySelector('.pic').append(v);v.play().catch(()=>{})});
  $('grid').addEventListener('pointerleave',off);
}
/* أول جملة */
$('hooks').innerHTML=HOOKS.map(i=>`<button data-id="${i}">${latin(BY[i].line)}</button>`).join('');
const pv=$('peek').firstElementChild;let at=null,seen=false;
const peek=i=>{if(at==i)return;at=i;for(const b of $('hooks').children)b.classList.toggle('on',b.dataset.id==i);pv.poster=`${V}${i}.jpg`;pv.src=`${CLIPS}${i}.mp4`;if(seen&&!calm)pv.play().catch(()=>{})};
const wide=matchMedia('(min-width:861px)');if(wide.matches)peek(HOOKS[0]);
for(const ev of ['pointerover','focusin'])$('hooks').addEventListener(ev,e=>{const b=e.target.closest('button');if(b&&wide.matches)peek(b.dataset.id)});
$('hooks').onclick=e=>{const b=e.target.closest('button');if(b)openAt(b.dataset.id,HOOKS.map(i=>BY[i]))};
$('peek').onclick=()=>openAt(at,HOOKS.map(i=>BY[i]));
new IntersectionObserver(([e])=>{seen=e.isIntersecting&&wide.matches;seen&&!calm&&at?pv.play().catch(()=>{}):pv.pause()}).observe($('peek'));

/* المشغّل: كل الفيديوهات تحت بعض زي الريلز */
const view=$('view'),reel=$('reel');let vids=[],set=[],cur=-1,mute=false,from=null;
const icon=()=>{$('mute').querySelector('.s0').style.display=mute?'':'none';$('mute').querySelector('.s1').style.display=mute?'none':'';$('mute').setAttribute('aria-label',mute?'شغّل الصوت':'كتم الصوت')};
const hash=h=>{try{history.replaceState(null,'',h)}catch(e){}};
async function start(i){cur=i;const s=set[i];reel.querySelectorAll('.frame').forEach(f=>f.replaceChildren());$('mute').hidden=!!s.yt;
  vids.forEach((v,k)=>{if(k!=i){v.pause();if(v.currentTime)v.currentTime=0}v.preload=Math.abs(k-i)<2?'auto':'none'});
  $('vcat').innerHTML=latin(s.cat);$('vname').innerHTML=latin(s.name);$('vline').innerHTML=latin(s.line);$('vask').href=wa(`أهلًا Z Online Media، عايز فيديو زي: ${s.name}`);
  $('up').style.visibility=i?'':'hidden';$('down').style.visibility=i<set.length-1?'':'hidden';hash('#'+s.id);
  if(s.yt){$('tap').hidden=true;const f=Object.assign(document.createElement('iframe'),{src:`https://www.youtube-nocookie.com/embed/${s.yt}?autoplay=1&playsinline=1&rel=0`,title:s.name,allow:'autoplay; encrypted-media; picture-in-picture; fullscreen',allowFullscreen:true,referrerPolicy:'strict-origin-when-cross-origin'});reel.children[i].querySelector('.frame').append(f);return}
  const v=vids[i];v.muted=mute;
  try{await v.play()}catch(e){if(e.name=='NotAllowedError'&&cur==i){mute=v.muted=true;$('tap').hidden=false;icon();v.play().catch(()=>{})}}}
openAt=(id,l=ALL)=>{if(!l.some(v=>v.id==id))l=ALL;set=l;from=document.activeElement;
  reel.innerHTML=set.map(v=>v.yt?`<section class="yt"><video hidden></video><div class="frame"></div></section>`:`<section><video src="${V}${v.id}.mp4" poster="${V}${v.id}.jpg" preload="none" playsinline loop aria-label="${v.name}"></video><div class="bar"><div></div></div></section>`).join('');
  vids=[...reel.querySelectorAll('video')];
  vids.forEach(v=>{if(v.hidden)return;const b=v.nextElementSibling.firstChild;v.onclick=()=>{if(!$('tap').hidden)sound();else v.paused?v.play():v.pause()};v.ontimeupdate=()=>b.style.width=v.currentTime/v.duration*100+'%'});
  view.hidden=false;document.body.classList.add('on');dispatchEvent(new Event('viewer'));
  const i=set.findIndex(v=>v.id==id);reel.scrollTop=i*reel.clientHeight;start(i);$('x').focus({preventScroll:true})};
function shut(){vids.forEach(v=>v.pause());cur=-1;view.hidden=true;reel.innerHTML='';vids=[];document.body.classList.remove('on');$('tap').hidden=true;hash('#');dispatchEvent(new Event('viewer'));from?.focus?.({preventScroll:true})}
const go=d=>{const i=Math.min(set.length-1,Math.max(0,cur+d));reel.scrollTo({top:i*reel.clientHeight,behavior:calm?'auto':'smooth'})};
const sound=()=>{mute=!mute;if(cur>=0)vids[cur].muted=mute;$('tap').hidden=true;icon()};
reel.addEventListener('scroll',()=>{if(cur<0)return;const p=reel.scrollTop/reel.clientHeight,i=Math.round(p);if(i!=cur&&Math.abs(p-i)<.3&&set[i])start(i)},{passive:true});
addEventListener('resize',()=>{if(cur>=0)reel.scrollTop=cur*reel.clientHeight});
$('x').onclick=shut;$('mute').onclick=$('tap').onclick=sound;$('up').onclick=()=>go(-1);$('down').onclick=()=>go(1);
addEventListener('keydown',e=>{if(cur<0)return;
  if(e.key=='Escape')shut();else if(e.key=='ArrowDown'){e.preventDefault();go(1)}else if(e.key=='ArrowUp'){e.preventDefault();go(-1)}
  else if(e.key=='Tab'){const f=[...view.querySelectorAll('button,a')].filter(b=>b.offsetParent&&b.style.visibility!='hidden'),i=f.indexOf(document.activeElement);e.preventDefault();f[(i+(e.shiftKey?-1:1)+f.length)%f.length].focus()}});
const route=()=>{const i=location.hash.slice(1);if(BY[i]&&set[cur]?.id!=i)openAt(i)};addEventListener('hashchange',route);

/* الطلب */
const msg=()=>{const w=$('what').value.trim();$('send').href=wa(`أهلًا Z Online Media، عايز ${document.querySelector('[name=kind]:checked').value}${w?': '+w:''}`)};
$('form').oninput=msg;$('form').onsubmit=e=>{e.preventDefault();$('send').click()};msg();
$('num').textContent=WHATSAPP.replace(/^20/,'0');
icon();route();
}
