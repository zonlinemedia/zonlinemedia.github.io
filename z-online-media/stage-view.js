'use strict';
{ // المسرح: 8 شاشات حوالين اللوجو. الشاشة اللي قدام بتشغّل أول 5 ثواني من الفيديو
const cv=$('stage'),box=cv.parentElement,N=STAGE.length,R=1.52,SIZE=1.2,STEP=Math.PI*2/N,EVERY=2; // EVERY: كل كام ثانية ييجي الفيديو اللي بعده
let view=null;
try{view=saql(cv);document.documentElement.classList.add('live')}catch(e){console.warn(e.message)}
if(view){
 let yaw=0,goal=0,tilt=0,tiltTo=0,front=-1,visible=true,frame=0,last=0,rest=0,drag=null,hop=0,wait=true,dist=6.5,lift=1.2;
 const clip=Object.assign(document.createElement('video'),{muted:true,loop:true,playsInline:true}),blobs={};
 const mod=i=>((i%N)+N)%N,at=()=>mod(Math.round(-goal/STEP));
 const busy=()=>document.body.classList.contains('on')||document.hidden||!visible;
 const kick=()=>{if(!frame&&!busy()){last=performance.now();frame=requestAnimationFrame(tick)}};
 const fit=()=>{const a=cv.clientWidth/Math.max(1,cv.clientHeight);dist=Math.max(6.2,1.05+5.3/Math.min(a,1.3)*1.0);lift=1.0;kick()};
 const get=async i=>blobs[i]??=URL.createObjectURL(await(await fetch(`${CLIPS}${STAGE[i].id}.mp4`)).blob());
 async function load(i){ // الشاشة الأمامية: نحمّل المقطع ونشغّله
  front=i;const v=BY[STAGE[i].id];$('title').innerHTML=latin(v.name);$('play').setAttribute('aria-label','شغّل بالصوت: '+v.name);
  clip.pause();clip.dataset.i='';if(calm)return;
  get(mod(i+1)).catch(()=>{});try{const src=await get(i);if(front!=i)return;clip.src=src;await clip.play();if(front==i){clip.dataset.i=i;kick()}}catch(e){}
 }
 function tick(now){frame=0;if(busy()){clip.pause();return}
  const real=Math.min(.5,(now-last)/1000),dt=Math.min(.12,real);last=now;
  if(!drag){yaw+=(goal-yaw)*(1-Math.exp(-dt*5.500));if(Math.abs(goal-yaw)<.0004)yaw=goal}
  tilt+=(tiltTo-tilt)*(1-Math.exp(-dt*5));hop=Math.max(0,hop-dt*1.600);
  const f=mod(Math.round(-yaw/STEP));if(f!=front){if(front>=0){view.texture(front,pics[front]);hop=calm?0:1}load(f)}
  const playing=clip.dataset.i===String(front)&&!clip.paused&&clip.readyState>1;
  if(playing)try{view.texture(front,clip,true)}catch(e){clip.dataset.i=''}
  if(!calm&&!drag&&!wait){rest+=real;if(rest>=EVERY){rest%=EVERY;goal-=STEP}}
  const groups=[{id:'t_floor'},{id:'t_base'},{id:'t_top'},{id:'t_ring',yaw},{id:'t_dots',yaw},{id:'z',yaw:tilt*.9,not:'z_dot'},{id:'z_dot',yaw:tilt*.9,at:[0,Math.sin(hop*Math.PI)*.34,0]}];
  for(let i=0;i<N;i++){const a=i*STEP+yaw;groups.push({id:'p',at:[R*Math.sin(a),.16,R*Math.cos(a)],yaw:a,size:SIZE,tex:i})}
  view.draw({pitch:.2,yaw:tilt*.25,distance:dist,target:[0,lift,0],groups,reach:2.9,maxDpr:innerWidth<700?2:1.75});
  if(drag||yaw!=goal||hop||playing||Math.abs(tiltTo-tilt)>.002||(!calm&&!wait))frame=requestAnimationFrame(tick);
 }
 const turn=d=>{rest=-3;goal=(Math.round(goal/STEP)+d)*STEP;if(calm)yaw=goal;kick()};
 const play=()=>openAt(STAGE[at()].id,STAGE.map(s=>BY[s.id]));
 $('next').onclick=()=>turn(-1);$('prev').onclick=()=>turn(1);$('play').onclick=play;
 // نفس إسقاط الكاميرا، عشان نعرف الضغطة جت على أنهي شاشة
 const pick=(x,y)=>{const r=cv.getBoundingClientRect(),asp=r.width/r.height;let best=-1,z0=-9;
  for(let i=0;i<N;i++){const a=i*STEP+yaw,X=R*Math.sin(a),Z=R*Math.cos(a),Y=.16+.73-lift,c=Math.cos(.2),s=Math.sin(.2),y1=Y*c-Z*s,z1=Y*s+Z*c,d=dist-z1;
   const px=(2.6*X/asp/d*.5+.5)*r.width,py=(.5-2.6*y1/d*.5)*r.height,h=.7*2.6/d*r.height*.5,w=h*.58*Math.max(.25,Math.abs(Math.cos(a)));
   if(Math.abs(x-r.left-px)<w&&Math.abs(y-r.top-py)<h&&z1>z0){z0=z1;best=i}}return best};
 cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,yaw,moved:false,v:0,px:e.clientX,t:e.timeStamp};cv.setPointerCapture(e.pointerId);kick()});
 cv.addEventListener('pointermove',e=>{
  if(drag){const dx=e.clientX-drag.x;if(Math.abs(dx)>6)drag.moved=true;if(drag.moved){yaw=goal=drag.yaw+dx*3.200/cv.clientWidth;drag.v=(e.clientX-drag.px)/Math.max(1,e.timeStamp-drag.t);drag.px=e.clientX;drag.t=e.timeStamp}}
  else if(e.pointerType=='mouse'){if(!calm)tiltTo=((e.clientX-cv.getBoundingClientRect().left)/cv.clientWidth-.5)*.5;cv.style.cursor=pick(e.clientX,e.clientY)>=0?'pointer':''}kick()});
 const drop=e=>{if(!drag)return;const d=drag;drag=null;rest=-3;
  if(e.type=='pointerup'&&!d.moved){const i=pick(e.clientX,e.clientY);if(i==at()){play();return}if(i>=0){let k=mod(i-at());if(k>N/2)k-=N;turn(-k);return}}
  goal=Math.round((yaw+d.v*.5)/STEP)*STEP;if(calm)yaw=goal;kick()};
 cv.addEventListener('pointerup',drop);cv.addEventListener('pointercancel',drop);cv.addEventListener('pointerleave',()=>{tiltTo=0;kick()});
 cv.addEventListener('keydown',e=>{const k={ArrowLeft:-1,ArrowRight:1}[e.key];if(k){e.preventDefault();turn(k)}else if(e.key=='Enter'||e.key==' '){e.preventDefault();play()}});
 cv.addEventListener('webglcontextlost',e=>{e.preventDefault();document.documentElement.classList.remove('live');visible=false});
 const pics=STAGE.map(s=>Object.assign(new Image(),{src:s.src}));
 Promise.all(pics.map(p=>p.decode())).then(()=>{pics.forEach((p,i)=>view.texture(i,p));wait=false;
  new ResizeObserver(fit).observe(cv);
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)wake();else clip.pause()}).observe(box);
  const wake=()=>{if(busy()){clip.pause();return}if(clip.dataset.i)clip.play().catch(()=>{});kick()};
  addEventListener('viewer',wake);document.addEventListener('visibilitychange',wake);fit()});
}}
